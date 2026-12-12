// Pocket Peony · independent print surface. No screen or page capture.
;(function(root){
  'use strict'
  const size=1000, x=100, y=95
  const names={
    '254,185,178':['胭脂粉','Blush','blush'],
    '156,218,204':['青瓷绿','Celadon','celadon'],
    '255,246,223':['月白','Ivory','ivory']
  }
  const serif='"Songti SC","STSong","Noto Serif CJK SC",serif'
  const sans='"PingFang SC","Microsoft YaHei",sans-serif'
  const tau=2*Math.PI
  const degrees=a=>(a*360/tau).toFixed(1)+'°'
  const pct=n=>Math.round(n*100)+'%'
  function canvas(w,h){
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    return el
  }
  function compose(p){
    const paper=canvas(1200,1600), g=paper.getContext('2d')
    const ink='#153f3d',gold='#e6c58e',cream='#fbf5e7'
    const [cn,en]=names[p.rgb]
    function text(s,left,base,font,color=ink,align='left'){
      g.fillStyle=color; g.font=font; g.textAlign=align
      g.fillText(s,left,base)
    }
    function line(x1,y1,x2,y2,color,width=1){
      g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2)
      g.strokeStyle=color;g.lineWidth=width;g.stroke()
    }
    g.fillStyle=cream;g.fillRect(0,0,1200,1600)
    const field=g.createRadialGradient(545,486,40,600,578,770)
    field.addColorStop(0,'#37635c');field.addColorStop(.7,'#143c3c');field.addColorStop(1,'#092929')
    g.fillStyle=field;g.fillRect(0,0,1200,1108)
    g.save();g.translate(600,595)
    for(const radius of [471,480]){
      g.strokeStyle=radius===471?'#e4c68e88':'#e4c68e42'
      g.beginPath();g.arc(0,0,radius,0,tau);g.stroke()
    }
    for(let i=0;i<72;i++){
      if(i%18===0){
        g.save();g.translate(0,-476);g.rotate(Math.PI/4)
        g.fillStyle=gold;g.fillRect(-5,-5,10,10);g.restore()
      }else line(0,-475,0,i%3===0?-486:-479,'#e9cc9959',1.5)
      g.rotate(tau/72)
    }
    g.restore()
    // Geometric rosette, drawn entirely on the card.
    g.save();g.translate(90,74);g.strokeStyle=gold;g.lineWidth=2
    for(let i=0;i<8;i++){
      g.beginPath();g.moveTo(0,-3);g.bezierCurveTo(-12,-13,0,-20,0,-25)
      g.bezierCurveTo(0,-20,12,-13,0,-3);g.stroke();g.rotate(tau/8)
    }
    g.restore()
    text('洛阳 · 牡丹瓷',135,87,'37px '+serif,cream)
    text('LUOYANG    /    PORCELAIN PEONY',1132,83,'25px Georgia,serif',gold,'right')

    const flower=canvas(size,size), ctx=flower.getContext('2d')
    const image=ctx.createImageData(size,size)
    const mesh=Porcelain.model(p.bloom,p.separation,p.layers)
    Porcelain.renderer(mesh)(image,p.yaw,p.elevation,p.rgb,size*p.scale,p.shift)
    ctx.putImageData(image,0,0)
    g.save();g.shadowColor='#020f10aa';g.shadowBlur=32;g.shadowOffsetY=22
    g.drawImage(flower,x,y);g.restore()

    line(0,1108,1200,1108,gold,6)
    text(cn,72,1234,'84px '+serif)
    text(en,cn.length*84+105,1232,'italic 47px Georgia,serif','#6d543d')
    g.fillStyle='#9e4535';g.fillRect(1052,1151,74,99)
    g.strokeStyle=cream;g.lineWidth=1.5;g.strokeRect(1059,1158,60,85)
    text('观',1089,1195,'bold 34px '+serif,cream,'center')
    text('花',1089,1235,'bold 34px '+serif,cream,'center')
    const lines=p.separation>0
      ? ['沿着花轴，看相邻的花瓣怎样错开。','Trace how the petals alternate from layer to layer.']
      : ['顺着瓣缘的一线微光，看花瓣舒展。','Follow the soft gleam along the unfolding petals.']
    text(lines[0],76,1300,'34px '+serif)
    text(lines[1],76,1346,'italic 32px Georgia,serif','#4b655f')
    line(76,1387,1124,1387,'#b9b6a2',1.5)
    const values=[pct(p.bloom),String(p.layers),pct(p.separation),degrees((p.yaw%tau+tau)%tau),degrees(p.elevation)]
    const labels=['花开  Bloom','层数  Layers','分层  Spacing','方位  Azimuth','仰角  Elevation']
    labels.forEach((label,i)=>{
      const left=76+i*214
      text(label,left,1441,'24px '+sans,'#49645c')
      text(values[i],left,1497,'43px Georgia,serif')
    })
    line(76,1530,1124,1530,'#b9b6a2',1.5)
    text('原创艺术示意   /   Original digital artwork',76,1575,'24px '+sans,'#69543d')
    text('POCKET PEONY',1124,1575,'23px Georgia,serif','#69543d','right')
    return paper
  }

  // One standard PNG tEXt chunk after IHDR. The allowlisted view values
  // use ASCII only. Do not include URLs, filenames, timing or visitor data.
  async function encode(paper,p){
    const png=await new Promise(resolve=>paper.toBlob(resolve,'image/png'))
    if(!png)throw new Error('PNG encoding failed')
    const data=new TextEncoder().encode('PocketPeony\0'+JSON.stringify({
      version:1,source:p.source,bloom:p.bloom,layers:p.layers,separation:p.separation,
      yaw:p.yaw,elevation:p.elevation,rgb:p.rgb,scale:p.scale,shift:p.shift,box:[x,y,size]
    }))
    const bytes=new Uint8Array(12+data.length),view=new DataView(bytes.buffer)
    view.setUint32(0,data.length)
    bytes.set([116,69,88,116],4);bytes.set(data,8)
    let crc=0xffffffff
    for(const b of bytes.subarray(4,-4)){
      crc^=b
      for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    view.setUint32(bytes.length-4,~crc)
    return new Blob([png.slice(0,33),bytes,png.slice(33)],{type:'image/png'})
  }
  async function save(p){
    const button=document.getElementById('saveCard')
    const status=document.getElementById('cardStatus')
    if(button.getAttribute('aria-disabled')==='true')return
    const say=(zh,en)=>{status.textContent=document.documentElement.lang==='en'?en:zh}
    button.setAttribute('aria-disabled','true')
    say('正在生成观赏卡…','Preparing the card…')
    try{
      const png=await encode(compose(p),p)
      const link=document.createElement('a')
      const url=URL.createObjectURL(png)
      link.href=url;link.download='pocket-peony-'+names[p.rgb][2]+'.png'
      document.body.appendChild(link)
      try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
      say('已生成 PNG · 1200 × 1600','PNG ready · 1200 × 1600')
    }catch{
      say('生成失败，请重试。','Could not save. Please try again.')
    }finally{button.removeAttribute('aria-disabled')}
  }
  root.PeonyCard={save}
})(window)
