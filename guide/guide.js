'use strict'
const byId=id=>document.getElementById(id)
const canvas=byId('flower'), context=canvas.getContext('2d')
const steps=['angle','layers','glaze','quiz']
const tones=['pink','green','white']
const colours=[[254,185,178],[156,218,204],[255,246,223]]
const answerKeys=['fiction','fact']
let en=false,step=0,angle=62,spread=0,yaw=.64,colour=0,answer=-1
let visitedSide=false,visitedTop=false,unfolded=false,changedColour=false
let pending=false, meshSpread=-1, render, image, drag=null, restored=null
const either=(zh,english)=>en?english:zh
const put=(id,text)=>{ byId(id).textContent=text }
function pressed(id,value) { byId(id).setAttribute('aria-pressed',String(value)) }
function tourView(){
  if(restored)return {...restored,yaw,rgb:colours[colour].slice()}
  const separation=step===1?spread/100:0
  return {source:'tour',bloom:.9,layers:6,separation,yaw,elevation:angle*Math.PI/180,
    rgb:colours[colour].slice(),scale:.148-.062*separation,shift:.82+.21*separation}
}
byId('saveCard').onclick=()=>PeonyCard.save(tourView())
function paint(){
  pending=false
  const p=tourView(), {separation}=p
  if(meshSpread!==separation) {
    render=Porcelain.renderer(Porcelain.model(p.bloom,separation,p.layers))
    meshSpread=separation
  }
  const size=drag?400:Math.max(450,Math.min(1040,Math.round(canvas.clientWidth*1.55)))
  if(size!==image?.width){
    canvas.width=canvas.height=size
    image=context.createImageData(size,size)
  }
  render(image,p.yaw,p.elevation,p.rgb,size*p.scale,p.shift)
  context.putImageData(image,0,0)
}
function describe(){
  if(step===0){
    if(visitedTop&&visitedSide) return either('内圈的花瓣向上弯起，侧看时会挡住金色的花蕊。','The inner petals curve upwards and hide the gold stamens from the side.')
    return visitedSide ? either('再从上方找回金色的花蕊。','Now look from above to find the gold again.') : either('试试把视角降到 15° 以下。','Try lowering the viewing angle below 15°.')
  }
  if(step===1) return unfolded ? either('模型最下方是宽展的外圈。六层共有五十片花瓣，越往里越窄。','The broad outer petals sit at the bottom. The model has fifty petals in six layers, narrowing towards the centre.') : either('试试把分层距离拉到 80% 以上。','Increase the spacing to at least 80%.')
  if(step===2) return changedColour ? either('颜色是数字模拟。真实釉料烧成后的效果还需看实物。','The colours are simulated. A fired glaze must be assessed on the object itself.') : either('换一种釉色，观察瓣缘。','Choose another colour to compare the edges.')
  if(answer===0) return either('六层、五十瓣是程序设定。再选一次，找找手工制作的线索。','Six layers and fifty petals are design choices. Try again and look for a handcraft technique.')
  if(answer===1) return either('答对了。《手艺人，守艺人》记述了这些手工技艺。下方可查看出处。','Correct. The artisan profile describes these techniques. See the sources below.')
  return either('选一句。下方可查阅资料和模型说明。','Pick one statement. Check the sources below for clues.')
}
function refresh(){
  document.documentElement.lang=en?'en':'zh-CN'
  put('language',either('English','中文'))
  byId('language').lang=en?'zh-CN':'en-US'
  canvas.setAttribute('aria-label',either('可转动的牡丹瓷模型','Rotatable porcelain peony'))
  steps.forEach((id,i)=>{byId(id).hidden=i!==step})
  put('number','0'+(step+1)+' / 04')
  byId('progress').value=step+1
  byId('back').disabled=step===0
  put('next',[either('拆开花瓣','Separate layers'),either('比较釉色','Compare glazes'),either('试答一题','Take the quiz'),either('复位重看','Start again')][step])
  byId('elevation').value=Math.round(angle)
  byId('spread').value=spread
  put('degrees',Math.round(angle)+'°')
  put('percent',spread+'%')
  pressed('side',angle===4)
  pressed('top',angle===90)
  tones.forEach((id,i)=>pressed(id,colour===i))
  answerKeys.forEach((id,i)=>pressed(id,answer===i))
  const message=describe()
  if(byId('feedback').textContent!==message) put('feedback',message)
  if(!pending){pending=true;requestAnimationFrame(paint)}
}
function changeAngle(n){
  // Horizontal movement must preserve an imported angle verbatim. The
  // gallery can go slightly below the tour slider's four-degree minimum.
  if(restored&&n===angle){refresh();return}
  angle=Math.max(4,Math.min(90,n))
  if(restored)restored.elevation=angle*Math.PI/180
  if(step===0){visitedSide ||= angle<=15;visitedTop ||= angle>=80}
  refresh()
}
function changeSpread(n){
  if(restored){restored=null;meshSpread=-1}
  spread=n
  angle=8
  unfolded ||= spread>=80
  refresh()
}
function move(n){
  if(restored){restored=null;meshSpread=-1}
  step=n
  angle=[62,8,52,65][step]
  byId('evidence').open=step===3
  refresh()
}
function reset(){
  spread=colour=0
  yaw=.64
  answer=-1
  changedColour=unfolded=visitedSide=visitedTop=false
  move(0)
  window.scrollTo(0,0)
}
byId('language').onclick=()=>{en=!en;put('cardStatus','');refresh()}
byId('reset').onclick=reset
byId('side').onclick=()=>changeAngle(4)
byId('top').onclick=()=>changeAngle(90)
byId('elevation').oninput=e=>changeAngle(+e.target.value)
byId('spread').oninput=e=>changeSpread(+e.target.value)
byId('open').onclick=()=>changeSpread(100)
byId('close').onclick=()=>changeSpread(0)
byId('back').onclick=()=>{if(step>0)move(step-1)}
byId('next').onclick=()=>step===3?reset():move(step+1)
tones.forEach((id,i)=>{byId(id).onclick=()=>{changedColour ||= colour!==i;colour=i;refresh()}})
answerKeys.forEach((id,i)=>{byId(id).onclick=()=>{answer=i;refresh()}})
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag=e
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(drag?.pointerId!==e.pointerId)return
  yaw+=(drag.clientX-e.clientX)*.013
  changeAngle(angle+(e.clientY-drag.clientY)*.53)
  drag=e
}
canvas.onlostpointercapture=()=>{drag=null;refresh()}
canvas.onkeydown=e=>{
  // Leave system shortcuts, assistive commands and text composition alone.
  if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
  const offsets={ArrowLeft:[.14,0],ArrowRight:[-.14,0],ArrowUp:[0,6],ArrowDown:[0,-6]}
  if(!Object.hasOwn(offsets,e.key))return
  e.preventDefault()
  yaw+=offsets[e.key][0]
  changeAngle(angle+offsets[e.key][1])
}
window.addEventListener('resize',refresh)
window.PeonyRestore?.mount(p=>{
  restored=p
  meshSpread=-1
  colour=colours.findIndex(c=>c.join(',')===p.rgb.join(','))
  yaw=p.yaw
  angle=p.elevation*180/Math.PI
  spread=Math.round(p.separation*100)
  refresh()
})
refresh()
