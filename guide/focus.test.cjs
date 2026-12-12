// Run with Node alone. The controllers and RGBA renderer are real. Focus and
// click dispatch are a narrow model of this guide's markup, not a browser.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createHash } = require('node:crypto')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8')
const source = ''
const original = read('index.html')
assert.match(original, /src="focus.js" defer/)
assert.match(read(source + 'guide.css'), /:focus-visible\s*\{outline:/)

const articles = [...original.matchAll(/<article id="(\w+)"[^>]*>\s*<h2>(.*?)<\/h2>([\s\S]*?)<\/article>/g)]
const firstControls = articles.map(m => m[3].match(/<(?:button|input) id="(\w+)"/)[1])
assert.deepEqual(firstControls, ['side', 'spread', 'pink', 'fiction'])

function mount(candidate) {
  const document = { documentElement: {}, activeElement: null }
  let headingFocuses = 0
  const ui = {}
  for (const [, id] of original.matchAll(/\sid="([^"]+)"/g)) {
    const after = []
    ui[id] = {
      setAttribute(k, v) { this[k] = v },
      addEventListener(type, fn) { assert.equal(type, 'click'); after.push(fn) },
      click() {
        assert(!this.disabled)
        this.onclick()
        for (const fn of after) fn()
      }
    }
  }
  const titles = articles.map(([, id, markup]) => ({
    id, markup,
    focus() {
      assert.equal(this.tabIndex, -1, 'Title should not add a Tab stop')
      assert.equal(ui[id].hidden, false, 'Focus after revealing the article')
      document.activeElement = this
      headingFocuses++
    }
  }))
  document.getElementById = id => ui[id]
  document.querySelector = selector => {
    assert.equal(selector, '#steps > article:not([hidden]) > h2')
    const visible = titles.filter(t => !ui[t.id].hidden)
    assert.equal(visible.length, 1)
    return visible[0]
  }
  const queue = [], frames = []
  ui.flower.clientWidth = 300
  ui.flower.getContext = () => ({
    createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData({ data }) { frames.push(Buffer.from(data)) }
  })
  const context = { document, requestAnimationFrame: fn => queue.push(fn), addEventListener() {}, scrollTo() {} }
  context.window = context
  vm.createContext(context)
  const scripts = [source + '../flower.js', source + 'guide.js']
  if (candidate) scripts.push('focus.js')
  for (const file of scripts) vm.runInContext(read(file), context, { filename: path.basename(file) })
  function act(id, value) {
    if (id) {
      // User focuses the control before pressing its key.
      document.activeElement = ui[id]
      if (id === 'flower') ui.flower.onkeydown({ key: 'ArrowDown', preventDefault() {} })
      else if (value !== undefined) ui[id].oninput({ target: { value } })
      else ui[id].click()
    }
    while (queue.length) queue.shift()()
    assert.equal(frames.length, 1, 'One paint per scripted action including first load')
    return frames.pop()
  }
  return { ui, titles, document, act, count: () => headingFocuses }
}

function compare(lang) {
  const baseline = mount(false), candidate = mount(true)
  const digest = createHash('sha256')
  let frames = 0, changes = 0, stable = 0
  function run(id = null, step = null, value) {
    const before = candidate.count()
    const pixels = baseline.act(id, value)
    assert(pixels.equals(candidate.act(id, value)), 'Changed RGBA at ' + id)
    if (!frames) assert(pixels.some(v => v > 0))
    digest.update(pixels)
    frames++
    if (step === null) {
      assert.equal(candidate.count(), before)
      assert.equal(candidate.document.activeElement, id ? candidate.ui[id] : null)
      if (id) stable++
      return
    }
    changes++
    const title = candidate.titles[step]
    assert.equal(candidate.document.documentElement.lang, lang)
    assert(title.markup.includes('lang="' + lang.split('-')[0] + '"'))
    assert.equal(candidate.ui.progress.value, step + 1)
    assert.equal(candidate.count(), before + 1)
    assert.equal(candidate.document.activeElement, title)
    assert.notEqual(baseline.document.activeElement, baseline.titles[step])
  }
  run()
  if (lang === 'en') run('language')
  run('flower')
  run('side')
  run('elevation', null, 21)
  run('next', 1)
  run('open')
  run('spread', null, 85)
  run('language')
  run('language')
  assert.equal(candidate.ui.percent.textContent, '85%')
  run('next', 2)
  run('green')
  run('next', 3)
  run('fiction')
  run('fact')
  assert.match(candidate.ui.feedback.textContent, lang === 'en' ? /Correct/ : /答对/)
  run('back', 2)
  run('back', 1)
  run('back', 0)
  assert(candidate.ui.back.disabled)
  run('reset') // same step
  run('next', 1)
  run('next', 2)
  run('next', 3)
  run('next', 0) // Start again
  run('next', 1)
  run('reset', 0) // header Restart
  assert.equal(baseline.count(), 0)
  assert.equal(candidate.count(), changes)
  console.log(JSON.stringify({ lang, changes, originalTitleFocus: baseline.count(),
    previewTitleFocus: candidate.count(), unchangedFocus: stable, initialFocusMoved: false,
    originalFrames: frames, previewFrames: frames, identicalRGBA: frames,
    rgbaSHA256: digest.digest('hex') }))
}
compare('zh-CN')
compare('en')
