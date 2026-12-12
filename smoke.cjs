// Optional end-to-end test. Playwright and a Chrome installation are needed only here.
const { chromium }=require('playwright')
const { pathToFileURL }=require('node:url')
const assert=require('node:assert/strict')
async function checkKeys(page) {
  const checks=await page.locator('canvas').evaluate(el=>{
    const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
    const flags=['altKey','ctrlKey','metaKey','shiftKey','isComposing']
    return keys.flatMap(key=>flags.map(flag=>el.dispatchEvent(
      new KeyboardEvent('keydown',{key,[flag]:true,bubbles:true,cancelable:true})
    )))
  })
  assert(checks.every(Boolean),'A modified or composing arrow was captured')
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
  try {
    for(const [width,height] of [[1360,820],[390,844]]) {
      const page=await browser.newPage({viewport:{width,height},offline:true})
      const errors=[]
      page.on('pageerror',e=>errors.push(String(e)))
      await page.goto(pathToFileURL(__dirname+'/index.html').href)
      await page.waitForFunction(()=>document.querySelector('#layerLabel').textContent.includes('50'),null,{timeout:4500})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.PREVIEW)await page.screenshot({path:__dirname+'/preview'+width+'.png',fullPage:true})
      await checkKeys(page)
      const pic=()=>page.locator('canvas').evaluate(el=>el.toDataURL().slice(0,-4).length)
      const original=await pic()
      await page.locator('canvas').press('ArrowLeft')
      await page.waitForTimeout(160)
      assert.notEqual(await pic(),original)
      await page.getByText('分层',{exact:true}).click()
      await page.locator('#layers').press('ArrowLeft')
      await page.waitForFunction(()=>document.querySelector('#layerLabel').textContent.includes('44'),null,{timeout:4500})
      await page.locator('#bloom').press('Home')
      await page.getByLabel('青瓷绿').click()
      await page.getByText('俯看',{exact:true}).click()
      await page.locator('#rotate').click()
      assert.equal(await page.locator('#rotate').getAttribute('aria-pressed'),'true')
      await page.locator('#reset').click()
      await page.waitForTimeout(180)
      assert.equal(await pic(),original)
      assert.deepEqual(errors,[])
      console.log('offline browser OK',width,height)
      await page.close()
    }
    for(const width of [1360,390,320]){
      const page=await browser.newPage({viewport:{width,height:840},offline:true,reducedMotion:'reduce'})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(pathToFileURL(__dirname+'/guide/index.html').href)
      await checkKeys(page)
      for(const locale of ['zh-CN','en']){
        if(locale==='en')await page.locator('#language').click()
        assert.equal(await page.locator('html').getAttribute('lang'),locale)
        for(let step=0;step<4;step++){
          if(step){
            await page.locator('#next').click()
            assert(await page.locator('#steps article:not([hidden]) h2').evaluate(el=>el===document.activeElement))
          }
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        }
        await page.locator('#reset').click()
      }
      assert.deepEqual(errors,[])
      console.log('Bilingual tour, four stops, shortcuts and focus OK',width)
      await page.close()
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
