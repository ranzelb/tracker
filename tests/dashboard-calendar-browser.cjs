const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require('playwright')

test('calendar filters daily and monthly activity and follows local midnight only in Today view',async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage({viewport:{width:320,height:800},timezoneId:'Asia/Manila'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.clock.install({time:new Date('2026-12-31T23:59:00+08:00')})
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.hostname!=='localhost')return route.abort()
      return route.fulfill({path:path.join(__dirname,'..',url.pathname.slice(1)||'index.html')})
    })
    await page.goto('http://localhost/')
    await page.locator('#authLocalNote').waitFor({state:'visible'})
    await page.evaluate(()=>{
      hideAuthOverlayLocalMode()
      S.accounts=[{id:'cash',uid:'u1',name:'Cash',transactions:[],openingBalance:1000}]
      S.expenses.u1=[
        {id:'1',uid:'u1',amt:25,desc:'Leap day',date:'2024-02-29',fundingAccountId:'cash'},
        {id:'2',uid:'u1',amt:40,desc:'Previous day',date:'2024-02-28',fundingAccountId:'cash'}
      ]
      renderOV()
    })
    const toggle=page.locator('#calendar-toggle')
    const label=page.locator('#calendar-label')
    assert.match(await label.innerText(),/Dec 31, 2026/)
    await toggle.click()
    const box=await page.locator('#dashboard-calendar').boundingBox()
    assert.ok(box.x>=0&&box.x+box.width<=320)
    assert.ok(await page.locator('#calendar-next').isDisabled())
    await page.locator('#calendar-month').fill('2024-02')
    await page.locator('#calendar-days').getByRole('button',{name:'Feb 29, 2024'}).click()
    assert.match(await page.locator('#ovRecent').innerText(),/Leap day/)
    assert.doesNotMatch(await page.locator('#ovRecent').innerText(),/Previous day/)
    assert.match(await page.locator('#cash-totals').innerText(),/25\.00/)
    assert.match(await page.locator('#ovDV').innerText(),/25\.00/)
    await page.clock.fastForward(61000)
    assert.match(await label.innerText(),/Feb 29, 2024/)
    await toggle.click()
    await page.locator('#calendar-whole').click()
    assert.match(await label.innerText(),/February 2024/)
    assert.match(await page.locator('#ovDV').innerText(),/65\.00/)
    await toggle.click()
    await page.locator('#calendar-today').click()
    assert.match(await label.innerText(),/Jan 1, 2027/)
    await page.clock.fastForward(86400000)
    assert.match(await label.innerText(),/Jan 2, 2027/)
    await toggle.click()
    assert.ok(await page.locator('#calendar-days').getByRole('button',{name:'Jan 3, 2027'}).isDisabled())
    await page.keyboard.press('Escape')
    assert.ok(await toggle.evaluate(el=>el===document.activeElement))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})
