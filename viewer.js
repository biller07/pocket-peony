'use strict'
const $=s=>document.querySelector(s)
const canvas=$('canvas'), ctx=canvas.getContext('2d')
const bloom=$('#bloom'), layers=$('#layers'), rotate=$('#rotate')
const modes=[...document.querySelectorAll('[data-mode]')], paints=[...document.querySelectorAll('[data-rgb]')]
const notes=[$('#description').textContent,'把相邻的花瓣层沿花轴拉开。减少层数，从最宽的一圈开始，逐层看花瓣怎样错开。','从花心向外看。相邻两层转过不同的角度，内圈的花瓣更窄，外圈的花瓣更宽。']
let yaw=.64, pitch=1.045, mode=0, paint=0, spinning=false, drag=null
let mesh, render, pending=false, last=0, pixels, restored=null
function schedule() {
  if(!pending) requestAnimationFrame(frame)
  pending=true
}
function frame(now) {
  pending=false
  if (spinning) {
    yaw+=Math.min(100,now-last)*.00046
    schedule()
  }
  last=now
  const p=galleryView()
  prepareMesh(p)
  const size=(spinning||drag)?460:Math.min(1240,Math.max(500,Math.round(canvas.clientWidth*1.72)))
  if (canvas.width!==size) {
    canvas.width=canvas.height=size
    pixels=ctx.createImageData(size,size)
  }
  render(pixels,p.yaw,p.elevation,p.rgb,size*p.scale,p.shift)
  ctx.putImageData(pixels,0,0)
}
// Slider events can arrive between frames. Refresh the same buffers for
// drawing and export, without moving the camera or advancing auto-rotation.
function prepareMesh(p){
  if(mesh)return
  mesh=Porcelain.model(p.bloom,p.separation,p.layers)
  render=Porcelain.renderer(mesh)
  $('#layerLabel').value=layers.value+' 层 · '+mesh.petalCount+' 瓣'
  $('#bloomLabel').value=bloom.value+'%'
  $('#objStatus').textContent=p.layers+' 层花瓣 + 花心 · '+faceCount()
}
function faceCount(){
  return (mesh.tris.length/3).toLocaleString('en-US')+' 个三角面'
}
function galleryView(){
  if(restored)return {...restored,yaw,elevation:pitch,rgb:paints[paint].dataset.rgb.split(',').map(Number)}
  const shift=mode===1 ? 1.03 : .78+.43*(1-bloom.value/100)
  const factor=mode===1 ? Math.min(.145,.85/(+layers.value*(1.38+1.02*(1-bloom.value/100)**1.25)+1.4)) : .143+.072*(1-bloom.value/100)
  return {source:'gallery',bloom:+bloom.value/100,layers:+layers.value,separation:+(mode===1),
    yaw,elevation:pitch,rgb:paints[paint].dataset.rgb.split(',').map(Number),scale:factor,shift}
}
$('#saveCard').onclick=()=>PeonyCard.save(galleryView())
$('#saveObj').onclick=()=>{
  const p=galleryView()
  try{
    prepareMesh(p)
    PeonyOBJ.save(mesh,p)
    $('#objStatus').textContent='已生成 OBJ · '+(p.layers+1)+' 组 · '+faceCount()
  }catch{
    $('#objStatus').textContent='生成模型失败，请重试。'
  }
}
function spin(active) {
  spinning=active
  rotate.setAttribute('aria-pressed',active)
  rotate.querySelector('span').textContent=active?'暂停旋转':'自动旋转'
  schedule()
}
function select(options,n) {
  options.forEach((b,i)=>b.setAttribute('aria-pressed',n===i))
}
function setMode(n) {
  restored=null
  mode=n
  pitch=[1.045,.13,Math.PI/2][n]
  select(modes,n)
  $('#description').textContent=notes[n]
  mesh=null
  schedule()
}
function setPaint(n) {
  paint=n
  select(paints,n)
  $('#hue').textContent=paints[n].getAttribute('aria-label')
  schedule()
}
function reset() {
  yaw=.64
  bloom.value=90
  layers.value=6
  spin(false)
  setMode(0)
  setPaint(0)
}
function turn(dx,dy) {
  spin(false)
  yaw+=dx
  pitch=Math.max(restored?.source==='tour'?4*Math.PI/180:.065,Math.min(Math.PI/2,pitch+dy))
}
modes.forEach((b,i)=>b.onclick=()=>setMode(i))
paints.forEach((b,i)=>b.onclick=()=>setPaint(i))
for(const range of [bloom,layers]) range.oninput=()=>{
  restored=null
  $('#description').textContent=notes[mode]
  mesh=null;schedule()
}
rotate.onclick=()=>spin(!spinning)
$('#reset').onclick=reset
canvas.onpointerdown=e=>{
  if (!e.isPrimary || e.button!==0) return
  canvas.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY,e.pointerId]
  spin(false)
}
canvas.onpointermove=e=>{
  if (drag?.[2]!==e.pointerId) return
  turn((drag[0]-e.clientX)*.012,(e.clientY-drag[1])*.009)
  drag=[e.clientX,e.clientY,e.pointerId]
}
canvas.onlostpointercapture=e=>{
  if(drag?.[2]===e.pointerId) { drag=null; schedule() }
}
canvas.onkeydown=e=>{
  if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
  const move={ArrowLeft:[.15,0],ArrowRight:[-.15,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}
  if(move[e.key]) turn(...move[e.key])
  else if(e.key===' ') spin(!spinning)
  else if(e.key==='Home') reset()
  else return
  e.preventDefault()
}
window.addEventListener('resize',schedule)
document.addEventListener('visibilitychange',()=>{if(document.hidden)spin(false)})
PeonyRestore.mount(p=>{
  spin(false)
  bloom.value=Math.round(p.bloom*100)
  layers.value=p.layers
  setMode(p.separation>0?1:p.elevation===Math.PI/2?2:0)
  setPaint(paints.findIndex(b=>b.dataset.rgb===p.rgb.join(',')))
  yaw=p.yaw;pitch=p.elevation
  restored=p
  if(p.source==='tour')$('#description').textContent='导览原视角 · 分层 '+Math.round(p.separation*100)+'%。可转动和换釉。调节花开、层数或观赏方式时改用展台的标准间距。'
})
reset()
