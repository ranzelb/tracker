const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require('playwright')

test('sidebar logo, reservations, transfers and monthly payments at desktop and phone widths',async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    for(const width of [1280,390]){
      const page=await browser.newPage({viewport:{width,height:845}})
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.hostname!=='localhost')return route.abort()
        return route.fulfill({path:path.join(__dirname,'..',url.pathname.slice(1)||'index.html')})
      })
      await page.goto('http://localhost/')
      await page.locator('#authLocalNote').waitFor({state:'visible'})
      await page.evaluate(()=>{
        hideAuthOverlayLocalMode()
        S.accounts=[{id:'cash',name:'Cash',uid:'u1',openingBalance:1000,transactions:[]},
          {id:'bank',name:'Bank',uid:'u1',openingBalance:0,transactions:[]}]
        S.budgets.u1=[{id:'food',uid:'u1',title:'Food',status:'active',amt:400,spent:100,connected:true,acctId:'cash'}]
        S.expenses.u1=[{id:'lunch',desc:'Lunch',amt:100,date:tod(),bid:'food',fundingAccountId:'cash'}]
        renderOV()
      })
      if(width<980)await page.locator('#more-links').click()
      const logo=page.locator('.paw-brand img')
      assert.ok(await logo.isVisible())
      assert.ok(await logo.evaluate(async image=>{await image.decode();return image.naturalWidth>0}))
      assert.ok(await page.locator('#petalsCanvas .petal').count()>0)
      await page.locator('#main-links [data-page="myaccounts"]').click()
      assert.match(await page.locator('#myaccounts-content').innerText(),/600.00 available.*300.00 reserved/)
      await page.locator('#section-tabs').getByRole('button',{name:'Transactions'}).click()
      await page.getByRole('button',{name:'Transfer',exact:true}).click()
      await page.locator('#ledger-amount').fill('625')
      await page.locator('#ledger-submit').click()
      assert.match(await page.locator('#ledger-error').innerText(),/Insufficient/)
      await page.locator('#ledger-amount').fill('125.25')
      await page.locator('#ledger-submit').click()
      assert.equal(await page.locator('#ledger-history').getByText('Account transfer').count(),1)
      await page.getByRole('button',{name:'Add recurring payment'}).click()
      await page.locator('#ledger-from').selectOption('bank')
      await page.locator('#ledger-description').fill('Phone bill')
      await page.locator('#ledger-amount').fill('25.25')
      await page.locator('#ledger-date').fill('2024-01-31')
      await page.locator('#ledger-submit').click()
      await page.getByRole('button',{name:'Record payment'}).click()
      assert.match(await page.locator('#ledger-rules').innerText(),/Feb 29, 2024/)
      await page.getByRole('button',{name:'Pause'}).click()
      assert.equal(await page.getByRole('button',{name:'Record payment'}).count(),0)
      await page.locator('#ledger-filter').selectOption('Transfer')
      assert.equal(await page.locator('#ledger-history .ledger-row').count(),1)
      assert.deepEqual(await page.evaluate(()=>S.accounts.map(a=>accountFigures(a).balance)),[774.75,100])
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
      assert.deepEqual(errors,[])
      await page.close()
    }
  }finally{await browser.close()}
})
