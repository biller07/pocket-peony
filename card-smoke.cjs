// Uses only the local gallery, tour and temporary downloads.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const readCard=require('./read-card.cjs')
const replay=require('./card-test.cjs')

async function check(browser,width,tour){
  const ctx=await browser.newContext({
    viewport:{width,height:width<500?650:900},
    offline:true,acceptDownloads:true,reducedMotion:'reduce'
  })
  const p=await ctx.newPage()
  const errors=[],downloads=[]
  p.on('download',d=>downloads.push(d))
  p.on('pageerror',e=>errors.push(e.name))
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('external request')})
  p.setDefaultTimeout(6000)
  try{
    await p.goto(pathToFileURL(path.join(__dirname,tour?'guide/index.html':'index.html')).href)
    const key=(sel,k)=>p.locator(sel).press(k)
    const expected=tour?'tour':'gallery'
    if(tour){
      for(const selector of ['#language','#next','#open','#next','#green'])await p.click(selector)
      await key('canvas','ArrowLeft')
      await key('canvas','ArrowDown')
    }else{
      await p.click('[data-mode="1"]')
      await key('#layers','ArrowLeft')
      await p.click('[aria-label="月白"]')
    }
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
    const before=await p.evaluate(()=>document.querySelector('canvas').toDataURL())
    await p.locator(tour?'#next':'[aria-label="月白"]').focus()
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(()=>document.activeElement.id),'saveCard')
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const box=await p.locator('#saveCard').boundingBox()
    assert(box.width>=44&&box.height>=44)
    if(width===320){
      // A failed encoder must not start a download or disable future attempts.
      await p.evaluate(()=>{
        const proto=HTMLCanvasElement.prototype,encode=proto.toBlob
        proto.toBlob=function(callback){proto.toBlob=encode;callback(null)}
      })
      await p.keyboard.press('Enter')
      await p.waitForFunction(()=>/重试|try again/.test(document.getElementById('cardStatus').textContent))
      assert.equal(downloads.length,0)
      assert.equal(await p.getAttribute('#saveCard','aria-disabled'),null)
    }
    const [download]=await Promise.all([
      p.waitForEvent('download'),p.keyboard.press(tour?'Enter':'Space')
    ])
    const png=fs.readFileSync(await download.path())
    const view=readCard(png)
    assert.equal(view.source,expected)
    assert.equal(view.layers,tour?6:5)
    assert.equal(view.separation,tour?0:1)
    assert.deepEqual(view.rgb,tour?[156,218,204]:[255,246,223])
    if(tour)assert.deepEqual(view,readCard(fs.readFileSync(path.join(__dirname,'card-celadon.png'))))
    const result=replay(png)
    assert(result.pixels>0)
    assert.equal(result.different,0)
    assert.equal(downloads.length,1)
    assert.equal(download.suggestedFilename(),tour?'pocket-peony-celadon.png':'pocket-peony-ivory.png')
    const after=await p.evaluate(()=>document.querySelector('canvas').toDataURL())
    assert(before===after,'Export changed the displayed model')
    assert.equal(await p.evaluate(()=>document.activeElement.id),'saveCard')
    assert.deepEqual(errors,[])
    console.log(expected,width,view.layers,'layers',result,'keyboard, download and unchanged display OK')
  }finally{await ctx.close()}
}
async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--disable-background-networking','--disable-sync','--disable-component-update'
  ]})
  try{
    for(const width of [320,390,1280])for(const tour of [false,true])await check(browser,width,tour)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
