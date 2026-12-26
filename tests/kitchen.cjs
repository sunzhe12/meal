const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const {pathToFileURL}=require('node:url')

async function check(){
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[]
  try {
    const ctx=await browser.newContext({offline:true,viewport:{width:980,height:820}})
    const p=await ctx.newPage()
    p.setDefaultTimeout(3500)
    p.on('pageerror',e=>errors.push(String(e).slice(0,180)))
    ctx.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url().slice(0,160))})
    await p.goto(pathToFileURL(path.resolve('research/kitchen.html')).href)
    const total=async()=>Number(await p.innerText('#total'))
    const shot=name=>p.screenshot({path:'.test-results/kitchen/'+name+'.png',fullPage:true})
    fs.mkdirSync('.test-results/kitchen',{recursive:true})
    assert.equal(await p.locator('tbody tr').count(),30)
    assert.equal(await p.locator('option').count(),8)
    assert.equal(await total(),337.7)
    await shot('desktop')
    await p.fill('[data-fdc="171411"]','20')
    assert.equal(await total(),381.9)
    await p.click('#reset')
    await p.click('[data-pct^="33"]')
    assert.equal(await total(),290.1)
    await p.fill('#rice','0')
    assert.equal(await total(),95.1)
    await p.fill('#share','101')
    assert.equal(await p.isVisible('#numbers'),false)
    await p.fill('#share','0')
    assert.equal(await total(),0)
    await p.fill('#share','100')
    assert.equal(await total(),285.4)
    await p.fill('[data-fdc="171411"]','')
    assert.equal(await p.isVisible('#warning'),true)
    await p.reload()
    await p.setViewportSize({width:390,height:844})
    await shot('phone')
    await p.click('summary')
    for(const width of [320,360,390,700,701,768,980,1280]){
      await p.setViewportSize({width,height:844})
      for(let i=0;i<8;i++){
        await p.selectOption('#dish',{index:i})
        assert.ok(await total()>195)
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
      }
    }
    assert.deepEqual(errors,[])
    console.log('PASS: offline calculator, 30 ingredients, 64 recipe layouts, portions, oil changes, missing and invalid values')
  } finally { await browser.close() }
}
check().catch(e=>{console.error(String(e).slice(0,420));process.exitCode=1})
