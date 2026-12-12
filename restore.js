// A single selected file, a separate model preview and an explicit commit.
// No storage, image URLs, filesystem enumeration or automatic reads.
;(function(root){
  'use strict'
  const byId=id=>document.getElementById(id)
  const say=(zh,en)=>document.documentElement.lang==='en'?en:zh
  function errorMessage(code){
    const messages={
      missing:['未找到观赏卡参数。请选未经转发或编辑的原始 PNG。','Settings missing. Choose the original PNG before sharing or editing.'],
      settings:['参数不符合原版格式。请选择原始观赏卡。','Invalid settings. Choose an original art card.'],
      size:['请选择不超过 10 MiB 的非空 PNG。','Choose a nonempty PNG up to 10 MiB.'],
      type:['请选 1200 × 1600 的原始观赏卡 PNG。','Choose an original 1200 × 1600 art card PNG.'],
      browser:['此浏览器不支持本地校验。请使用新版浏览器。','Local validation requires a newer browser.']
    }
    return say(...(Object.hasOwn(messages,code)?messages[code]:
      ['无法读取或文件已损坏。原场景未变。','Could not read this PNG. Your view has not changed.']))
  }
  function preview(dialog,p){
    const canvas=dialog.querySelector('canvas')
    const ctx=canvas.getContext('2d')
    const image=ctx.createImageData(440,440)
    const mesh=Porcelain.model(p.bloom,p.separation,p.layers)
    Porcelain.renderer(mesh)(image,p.yaw,p.elevation,p.rgb,440*p.scale,p.shift)
    ctx.putImageData(image,0,0)
    const colour=({'254':say('胭脂粉','Blush'),'156':say('青瓷绿','Celadon'),'255':say('月白','Ivory')})[p.rgb[0]]
    const deg=n=>(n*180/Math.PI).toFixed(1)+'°'
    const az=deg((p.yaw%(2*Math.PI)+2*Math.PI)%(2*Math.PI)),el=deg(p.elevation)
    const percent=n=>Math.round(n*100)+'%'
    const origin=p.source==='tour'?say('导览','Tour'):say('展台','Gallery')
    byId('cardHeading').textContent=say('预览观赏卡','Preview art card')
    byId('viewName').textContent=colour+'  ·  '+origin
    byId('viewShape').textContent=say('花开 '+percent(p.bloom)+' · '+p.layers+' 层 · 分层 '+percent(p.separation),
      'Bloom '+percent(p.bloom)+' · '+p.layers+' layers · Spacing '+percent(p.separation))
    byId('viewAngles').textContent=say('方位 '+az+' · 仰角 '+el,'Azimuth '+az+' · Elevation '+el)
    byId('viewNote').textContent=byId('flower')?
      say('只恢复画面，保留本站与作答。换站或调间距后使用导览设置。','Your step and answer stay. Changing step or spacing resumes tour settings.'):
      say('应用后暂停旋转。改动花开、层数或模式后使用展台设置。','Applying pauses rotation. Bloom, layer or mode changes resume gallery settings.')
    byId('previewContent').hidden=false
    byId('applyCard').disabled=false
  }
  function mount(commit){
    const choose=byId('chooseCard'),input=byId('cardFile'),status=byId('cardStatus')
    let current=null
    function cancel(){
      if(current)current.close()
      status.textContent=say('已取消，原场景未变。','Cancelled. Your view has not changed.')
      choose.focus()
    }
    choose.onclick=()=>{input.value='';input.click()}
    input.oncancel=cancel
    input.onchange=async()=>{
      const file=input.files?.length===1?input.files[0]:null
      input.value=''
      if(!file){cancel();return}
      if(current)current.close()
      const d=document.createElement('dialog')
      if(!d.showModal){status.textContent=errorMessage('browser');return}
      const controller=new AbortController()
      let recipe=null
      function close(){
        controller.abort()
        recipe=null
        if(d.open)d.close()
        d.remove()
        current=null
      }
      current={close}
      status.textContent=''
      d.className='cardReview'
      d.setAttribute('aria-labelledby','cardHeading')
      d.setAttribute('aria-describedby','viewName viewShape viewAngles viewNote')
      // Static markup. Imported values only reach canvas and textContent.
      d.innerHTML='<h2 id="cardHeading" role="status"></h2>'+
        '<div id="previewContent" hidden><div class="viewPaper"><canvas width="440" height="440" aria-hidden="true"></canvas></div>'+
        '<div class="viewCopy" aria-live="polite" aria-atomic="true"><strong id="viewName"></strong><div id="viewShape"></div><div id="viewAngles"></div>'+
        '<div id="viewNote"></div></div></div>'+
        '<div class="reviewActions"><button type="button" id="cancelCard" autofocus></button>'+
        '<button type="button" id="applyCard" aria-describedby="viewName viewShape viewAngles viewNote" disabled></button></div>'
      document.body.appendChild(d)
      byId('cardHeading').textContent=say('正在本机核验…','Checking locally…')
      byId('cancelCard').textContent=say('取消','Cancel')
      byId('applyCard').textContent=say('应用视角','Apply view')
      byId('cancelCard').onclick=cancel
      d.oncancel=e=>{e.preventDefault();cancel()}
      byId('applyCard').onclick=()=>{
        if(!recipe||!d.open||controller.signal.aborted)return
        const p=recipe
        close()
        commit(p)
        status.textContent=say('已读回观赏卡。','Card view applied.')
        const target=document.querySelector('canvas')
        target.focus({preventScroll:true})
        target.scrollIntoView({block:'center',behavior:'instant'})
      }
      d.showModal()
      try{
        const p=await PeonyRecipe.read(file,controller.signal)
        if(controller.signal.aborted||!d.open)return
        preview(d,p)
        recipe=p
      }catch(err){
        if(controller.signal.aborted)return
        close()
        status.textContent=errorMessage(err.message)
        choose.focus()
      }
    }
  }
  root.PeonyRestore={mount}
})(window)
