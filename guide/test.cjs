// Offline controller and real renderer checks with a minimal DOM adapter.
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8')
const html=read('index.html')
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
assert.equal(ids.length,new Set(ids).size)
const ui=Object.fromEntries(ids.map(id=>[id,{
 setAttribute(k,v){this[k]=v},
 addEventListener(type,fn){assert.equal(type,'click');this.afterClick=fn}
}]))
let painted,passes=0
ui.flower.clientWidth=300
ui.flower.getContext=()=>({
 createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
 putImageData:im=>{painted=Buffer.from(im.data);passes++}
})
ui.flower.setPointerCapture=()=>{}
const titles=[...html.matchAll(/<article id="(\w+)"[^>]*>\s*<h2>/g)].map(([,id])=>({
 id,focus(){assert.equal(this.tabIndex,-1);assert(!ui[id].hidden);document.activeElement=this}
}))
assert.equal(titles.length,4)
const document={documentElement:{},activeElement:null,getElementById:id=>ui[id],
 querySelector(selector){
  assert.equal(selector,'#steps > article:not([hidden]) > h2')
  return titles.find(t=>!ui[t.id].hidden)
 }}
const queue=[]
const context={document,requestAnimationFrame:f=>queue.push(f),addEventListener(){},scrollTo(){}}
context.window=context
vm.createContext(context)
const scripts=[...html.matchAll(/<script src="([^"]+)" defer>/g)].map(m=>m[1])
assert.deepEqual(scripts,['../flower.js','../card.js','../recipe.js','../restore.js','guide.js','focus.js'])
for(const f of scripts)vm.runInContext(read(f),context,{filename:f})
const flush=()=>{
 assert(queue.length<=1,'At most one pending render')
 if(queue.length)queue.shift()()
 assert.equal(queue.length,0,'No animation loop after a user action')
}
const click=id=>{
 const step=ui.progress.value
 document.activeElement=ui[id]
 ui[id].onclick()
 ui[id].afterClick?.()
 flush()
 assert.equal(document.activeElement,step===ui.progress.value?ui[id]:titles[ui.progress.value-1])
}
flush()
assert.equal(document.activeElement,null)
const start=painted
assert(start.some(n=>n>0))
click('side')
assert.equal(ui.degrees.textContent,'4°')
assert.notDeepEqual(painted,start)
click('language')
assert.equal(ui.degrees.textContent,'4°')
assert.equal(document.documentElement.lang,'en')
click('top')
assert.match(ui.feedback.textContent,/curve upwards/)
click('next')
const together=painted
click('open')
assert.notDeepEqual(painted,together)
assert.equal(ui.percent.textContent,'100%')
click('close')
assert.deepEqual(painted,together)
ui.spread.oninput({target:{value:86}})
flush()
assert.equal(ui.percent.textContent,'86%')
click('next')
const original=painted
click('green')
assert.notDeepEqual(painted,original)
click('pink')
assert.deepEqual(painted,original)
click('white')
click('next')
assert(ui.evidence.open)
click('fiction')
assert.match(ui.feedback.textContent,/Try again/)
click('fact')
assert.match(ui.feedback.textContent,/Correct/)
click('language')
assert.match(ui.feedback.textContent,/答对/)
click('back')
assert.equal(ui.white['aria-pressed'],'true')
click('reset')
assert.deepEqual(painted,start)
assert.equal(ui.number.textContent,'01 / 04')
// All four directions remain available to the browser, IME or assistive tools.
const directions=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
const flags=['ctrlKey','altKey','metaKey','shiftKey','defaultPrevented','isComposing']
for(const flag of flags)for(const key of directions){
 ui.flower.onkeydown({key,[flag]:true,preventDefault(){assert.fail(flag+' '+key)}})
 assert.equal(queue.length,0)
 assert.equal(ui.degrees.textContent,'62°')
}
ui.flower.onkeydown({key:'Tab',preventDefault(){assert.fail('Tab trapped')}})
assert.equal(queue.length,0)
function arrow(key){
 let prevented=false
 ui.flower.onkeydown({key,preventDefault(){prevented=true}})
 assert(prevented)
 assert.equal(queue.length,1)
 flush()
}
arrow('ArrowLeft')
assert.notDeepEqual(painted,start)
arrow('ArrowRight')
assert.deepEqual(painted,start)
arrow('ArrowUp')
assert.equal(ui.degrees.textContent,'68°')
arrow('ArrowDown')
assert.deepEqual(painted,start)
arrow('ArrowDown')
assert.equal(ui.degrees.textContent,'56°')
ui.flower.onpointerdown({button:0,isPrimary:true,pointerId:3,clientX:50,clientY:50})
ui.flower.onpointermove({pointerId:3,clientX:150,clientY:10})
flush()
assert.equal(ui.degrees.textContent,'35°')
ui.flower.onlostpointercapture()
flush()
click('reset')
assert.deepEqual(painted,start)
assert.equal([...html.matchAll(/href="https:\/\//g)].length,2)
assert(!/<(?:script|img|iframe|link) [^>]*(?:src|href)="https?:/.test(html))
const css=read('guide.css')
assert.match(css,/@media\(max-width:800px\)[\s\S]*?nav,\.pair,\.swatches\{flex-wrap:wrap\}/)
assert.doesNotMatch(css,/\b(?:animation|transition)(?:-\w+)?\s*:|scroll-behavior\s*:\s*smooth/)
console.log('Offline tour OK, '+passes+' rendered frames, 4 stops, both languages')
console.log('4 plain arrows handled, '+flags.length*directions.length+' flagged arrows and Tab passed through without redraw')
