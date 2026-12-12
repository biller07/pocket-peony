// Optional Chrome acceptance. Synthetic browser downloads are the only file inputs.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {examples,sample}=require('./restore-test.cjs')
const read=require('./read-card.cjs')
const replay=require('./card-test.cjs')
const scratch=fs.mkdtempSync(path.join(__dirname,'.browser-'))
process.env.TEMP=process.env.TMP=process.env.TMPDIR=scratch
const errors=[],runs=[]
let browser,stage='launch',reads=0
async function visit(tour,w,h,en=false){
  const c=await browser.newContext({viewport:{width:w,height:h},acceptDownloads:true,reducedMotion:'reduce',
    locale:en?'en-US':'zh-CN',offline:true,serviceWorkers:'block'})
  await c.route(/^https?:/,r=>{errors.push('network');return r.abort()})
  const p=await c.newPage()
  p.setDefaultTimeout(5500)
  p.on('pageerror',e=>errors.push(e.name))
  await p.addInitScript(()=>{
    const read=File.prototype.arrayBuffer
    window.reads=0
    File.prototype.arrayBuffer=function(){
      window.reads++
      const job=()=>read.call(this)
      if(window.delayRead){
        window.delayRead=false
        return new Promise(resolve=>window.release=()=>resolve(job()))
      }
      return job()
    }
  })
  await p.goto(pathToFileURL(path.join(__dirname,tour?'guide/index.html':'index.html')).href)
  if(en)await p.click('#language')
  assert.equal(await p.evaluate(()=>window.reads),0)
  return p
}
async function wait(p){
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
}
async function state(p){
  await wait(p)
  return p.evaluate(async()=>{
    const c=document.querySelector('main canvas')
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height)
    const hash=await crypto.subtle.digest('SHA-256',data.data)
    const find=s=>document.querySelector(s)
    return {hash:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''),
      width:c.width,lang:document.documentElement.lang,progress:find('progress')?.value,
      feedback:find('#feedback')?.textContent,answered:find('#fact')?.getAttribute('aria-pressed'),
      evidence:find('details')?.open,controls:[...document.querySelectorAll('main input[type=range],main button[aria-pressed]')].map(n=>[n.id,n.value,n.getAttribute('aria-pressed')])}
  })
}
async function save(p){
  await p.locator('#saveCard').focus()
  const [dl]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')])
  const png=fs.readFileSync(await dl.path())
  assert.equal(await dl.failure(),null)
  return png
}
async function select(p,bytes){
  await p.locator('#saveCard').focus()
  await p.keyboard.press('Tab')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'chooseCard')
  const [pick]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Space')])
  assert.equal(pick.isMultiple(),false)
  await pick.setFiles(bytes?[{buffer:bytes,mimeType:'image/png',name:'original.png'}]:[])
}
async function preview(p,bytes,expected){
  await select(p,bytes)
  await p.locator('#applyCard:enabled').waitFor()
  const result=await p.evaluate(()=>{
    const d=document.querySelector('dialog'),c=d.querySelector('canvas')
    const area=document.documentElement
    const fit=el=>{
      const b=el.getBoundingClientRect()
      return b.width>=44&&b.height>=44&&b.top>=0&&b.bottom<=innerHeight&&
        el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
    }
    return {focus:document.activeElement.id,dimensions:d.scrollWidth<=d.clientWidth+1&&area.scrollWidth===innerWidth,
      buttons:[...d.querySelectorAll('button')].every(fit),
      pixels:c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x!==0),
      confirm:document.querySelector('#applyCard').textContent}
  })
  assert.equal(result.focus,'cancelCard')
  assert(result.dimensions&&result.buttons&&result.pixels,JSON.stringify(result))
  assert.deepEqual(await state(p),expected,'preview changed original scene')
  return result
}
async function encounter(id,tour,en,w,h,source){
  stage=id+' setup'
  const p=await visit(tour,w,h,en)
  if(tour){
    for(const b of ['next','open','next','white','next','fact'])await p.click('#'+b)
  }else{
    await p.click('[data-mode="2"]')
    await p.locator('#bloom').press('Home')
  }
  const initial=await state(p)
  const name=read(source).source
  const fit=await p.locator('#chooseCard').evaluate(n=>{
    const b=n.getBoundingClientRect()
    return b.width>=44&&b.height>=44&&b.left>=0&&b.right<=innerWidth
  })
  assert(fit)
  stage=id+' cancel'
  const info=await preview(p,source,initial)
  assert.equal(info.confirm,en?'Apply view':'应用视角')
  await p.keyboard.press(tour?'Escape':'Enter')
  await p.locator('dialog').waitFor({state:'detached'})
  assert.equal(await p.evaluate(()=>document.activeElement.id),'chooseCard')
  assert.deepEqual(await state(p),initial)
  stage=id+' apply'
  await preview(p,source,initial)
  await p.keyboard.press('Tab')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'applyCard')
  await p.keyboard.press('Enter')
  const now=await state(p)
  assert.notEqual(now.hash,initial.hash)
  assert(await p.evaluate(()=>document.activeElement===document.querySelector('main canvas')))
  for(const k of ['lang','progress','feedback','answered','evidence'])assert.equal(now[k],initial[k],k)
  const view=read(source)
  const differences=await p.evaluate(p=>{
    const c=document.querySelector('main canvas'),ctx=c.getContext('2d'),s=c.width
    const image=ctx.createImageData(s,s)
    Porcelain.renderer(Porcelain.model(p.bloom,p.separation,p.layers))(image,p.yaw,p.elevation,p.rgb,s*p.scale,p.shift)
    const actual=ctx.getImageData(0,0,s,s)
    return image.data.reduce((sum,v,i)=>sum+(v!==actual.data[i]),0)
  },view)
  assert.equal(differences,0)
  stage=id+' re-export'
  const png=await save(p)
  assert.deepEqual(read(png),view,'recipe changed on re-export')
  const {pixels,different}=replay(png)
  assert.equal(different,0)
  // Bundled cards may use different fonts or PNG compression from this browser.
  if(source!==sample)assert(png.equals(source),'PNG changed after restore')
  const count=await p.evaluate(()=>window.reads)
  assert.equal(count,2)
  reads+=count
  runs.push({id,w,h,source:name,target:tour?'tour':'gallery',lang:now.lang,progress:now.progress,
    answered:now.answered,initial:initial.hash,applied:now.hash,screenDifferent:differences,pixels,different,
    samePNG:png.equals(source),reads:count})
  console.log(id,w,h,name,'to',tour?'tour':'gallery',pixels,'pixels OK, identical PNG',png.equals(source))
  if(id==='quiz-en'){
    await select(p,examples().stripped)
    await p.waitForFunction(()=>!document.querySelector('dialog')&&document.getElementById('cardStatus').textContent.includes('missing'))
    assert.deepEqual(await state(p),now,'bad input changed an already restored view')
  }
  await p.locator('main canvas').press('ArrowLeft')
  await wait(p)
  assert.notEqual((await state(p)).hash,now.hash)
  const turned=read(await save(p))
  assert.equal(turned.yaw,view.yaw+(tour?.14:.15))
  assert.equal(turned.separation,view.separation)
  assert.equal(turned.elevation,view.elevation,'horizontal rotation changed the elevation')
  if(tour){
    await p.click('#back')
    assert.equal((await state(p)).progress,3)
    await p.click('#next')
    assert.equal((await state(p)).answered,'true')
    await p.click('#next')
    assert.equal((await state(p)).progress,1)
  }else{
    await p.locator('#bloom').press('ArrowLeft')
    await wait(p)
    assert.equal(read(await save(p)).source,'gallery')
    await p.click('#reset')
    assert.equal((await state(p)).controls.find(a=>a[0]==='bloom')[1],'90')
  }
  await p.context().close()
}
async function failures(){
  const results=[]
  for(const en of [true,false]){
    const p=await visit(true,320,568,en)
    for(const b of ['next','open','next','white','next','fact'])await p.click('#'+b)
    const before=await state(p)
    const waitForQuiet=()=>p.waitForFunction(()=>!document.querySelector('dialog')&&document.getElementById('cardStatus').textContent)
    for(const [key,png] of Object.entries(examples())){
      await select(p,png)
      await waitForQuiet()
      assert.deepEqual(await state(p),before)
      const message=await p.locator('#cardStatus').innerText()
      assert.match(message,en?/missing|Could not read|Invalid settings/:/未找到|损坏|参数/)
      assert.equal(await p.evaluate(()=>document.activeElement.id),'chooseCard')
      assert.equal(await p.locator('#applyCard').count(),0)
      results.push({en,key,message})
    }
    // Playwright supplies an empty FileList for the cancelled picker.
    await select(p,null)
    await wait(p)
    assert.deepEqual(await state(p),before)
    assert.equal(await p.evaluate(()=>window.reads),5)
    await p.evaluate(()=>{window.delayRead=true})
    await select(p,examples().corrupt)
    await p.waitForFunction(()=>!!window.release)
    assert(await p.locator('#applyCard').isDisabled())
    await p.keyboard.press('Escape')
    await waitForQuiet()
    await preview(p,sample,before)
    await p.evaluate(()=>window.release())
    await wait(p)
    assert.equal(await p.locator('dialog').count(),1)
    await p.locator('#cancelCard').click()
    assert.deepEqual(await state(p),before)
    assert.equal(await p.evaluate(()=>window.reads),7)
    for(const [name,mimeType,buffer] of [
      ['large.png','image/png',Buffer.alloc(10*1024*1024+1)],
      ['wrong.png','image/jpeg',sample],['wrong.jpg','image/png',sample]
    ]){
      await p.locator('#cardFile').setInputFiles({name,mimeType,buffer})
      await waitForQuiet()
      assert.equal(await p.evaluate(()=>window.reads),7)
      assert.deepEqual(await state(p),before)
    }
    console.log(en?'en':'zh','5 corrupt or incomplete files, empty selection, late cancelled read, retry and 3 pre-read guards OK')
    await p.context().close()
  }
  return results
}

async function main(){
  browser=await require('playwright').chromium.launch({channel:'chrome',headless:true,timeout:12000,
    env:{PATH:process.env.PATH,HOME:scratch,TMPDIR:scratch,TEMP:scratch,TMP:scratch},
    args:['--disable-background-networking','--disable-sync','--disable-extensions','--disable-component-update',
      '--no-default-browser-check','--no-first-run','--disable-breakpad','--disable-crash-reporter',
      '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND']})
  stage='export'
  const g=await visit(false,1280,840)
  assert.equal(await g.locator('input[type=file]').count(),1)
  await g.click('[data-mode="1"]')
  await g.locator('#layers').press('ArrowLeft')
  await g.locator('#bloom').press('ArrowLeft')
  await g.click('[aria-label="青瓷绿"]')
  await g.locator('canvas').press('ArrowRight')
  const gallery=await save(g)
  await g.locator('canvas').press('ArrowDown')
  const low=await save(g)
  assert.equal(read(low).elevation,.065)
  await g.context().close()
  const t=await visit(true,390,844,true)
  await t.click('#next');await t.click('#open')
  await t.locator('#spread').press('PageDown')
  await t.locator('canvas').press('ArrowLeft')
  const tour=await save(t)
  await t.context().close()
  await encounter('quiz-en',true,true,320,480,gallery)
  await encounter('gallery-cn',false,false,320,568,tour)
  await encounter('quiz-cn',true,false,390,844,tour)
  await encounter('short',true,true,667,375,sample)
  await encounter('desktop',false,false,1280,840,gallery)
  await encounter('tour-en',true,true,1280,840,sample)
  await encounter('low-angle',true,false,390,844,low)
  assert.equal(runs.length,7)
  assert.equal(reads,14)
  stage='negative'
  assert.equal((await failures()).length,10)
  console.log(browser.version(),runs.length,'round trips,',runs.reduce((n,r)=>n+r.pixels,0),'opaque model pixels verified')
  assert.deepEqual(errors,[])
}
main().catch(e=>{
  console.error(stage,e.name,e.message.split('\n')[0].replace(/\/\S+/g,'[local]').slice(0,150))
  process.exitCode=stage==='launch'?77:1
}).finally(async()=>{
  if(browser)await browser.close()
  fs.rmSync(scratch,{recursive:true,force:true})
})
