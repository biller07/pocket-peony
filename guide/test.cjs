// Offline controller and real renderer checks with a minimal DOM adapter.
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8')
const html=read('index.html')
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
assert.equal(ids.length,new Set(ids).size)
const ui=Object.fromEntries(ids.map(id=>[id,{setAttribute(k,v){this[k]=v}}]))
let painted,passes=0
ui.flower.clientWidth=300
ui.flower.getContext=()=>({
 createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
 putImageData:im=>{painted=Buffer.from(im.data);passes++}
})
ui.flower.setPointerCapture=()=>{}
const document={documentElement:{},getElementById:id=>ui[id]}
const queue=[]
const context={document,requestAnimationFrame:f=>queue.push(f),addEventListener(){},scrollTo(){}}
context.window=context
vm.createContext(context)
for(const f of ['../flower.js','guide.js'])vm.runInContext(read(f),context,{filename:f})
const flush=()=>{while(queue.length)queue.shift()()}
const click=id=>{ui[id].onclick();flush()}
flush()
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
ui.flower.onkeydown({key:'ArrowDown',preventDefault(){}})
flush()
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
console.log('Offline tour OK, '+passes+' rendered frames, 4 stops, both languages')
