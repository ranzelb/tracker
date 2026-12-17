// Offline integration test. Provide Playwright and a locally installed Edge.
const {test} = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const {chromium} = require('playwright')

test('load failure preserves the snapshot, Retry recovers, failed payments can be retried', async () => {
  const browser = await chromium.launch({channel:'msedge'})
  try {
    const page = await browser.newPage()
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.hostname !== 'localhost') return route.abort()
      const name = url.pathname.slice(1) || 'index.html'
      return route.fulfill({path:path.join(__dirname,'..',name)})
    })
    await page.goto('http://localhost/')
    await page.locator('#authOverlay').waitFor({state:'visible'})
    await page.evaluate(async () => {
      hideAuthOverlayLocalMode()
      SB_READY=true
      AU_SB_ID='test-user'
      S.budgets.u1=[{id:'previous',title:'Previously loaded'}]
      window.fixture={failRead:true,failWrite:true,requests:[],payments:[]}
      const installment={id:'plan',user_id:AU_SB_ID,item_name:'Laptop',payment_amount:50,total_payments:2,payments_made:0,status:'active'}
      _sb={
        from(table) {
          const result=()=>{
            if(table==='expenses' && fixture.failRead) return {data:null,error:new Error('Offline')}
            const data={installments:[installment],installment_payments:fixture.payments,
              profiles:{display_name:'Test'},date_budget_categories:[{id:'category'}]}[table] || []
            return {data,error:null}
          }
          let query
          query=new Proxy({}, {get:(_,key)=>key==='then'
            ? (resolve,reject)=>Promise.resolve(result()).then(resolve,reject)
            : ()=>query})
          return query
        },
        async rpc(name,args) {
          fixture.requests.push(args.p_request)
          if(fixture.failWrite) return {error:new Error('Network error')}
          installment.payments_made=1
          fixture.payments=[{id:'saved-payment',installment_id:'plan',user_id:AU_SB_ID,amount:50,payment_date:args.p_date}]
          return {error:null}
        }
      }
      await loadAllDataFromSB()
    })
    assert.equal(await page.locator('#data-error').isVisible(),true)
    assert.equal(await page.evaluate(()=>S.budgets.u1[0].id),'previous')
    await page.evaluate(()=>{fixture.failRead=false})
    await page.getByRole('button',{name:'Retry',exact:true}).click()
    await page.locator('#data-error').waitFor({state:'hidden'})
    await page.evaluate(()=>openPayInst(null,'u1','plan'))
    await page.locator('#pi-record').click()
    assert.equal(await page.locator('#pi-error').isVisible(),true)
    assert.equal(await page.evaluate(()=>S.insts.u1[0].paid),0)
    await page.evaluate(()=>{fixture.failWrite=false})
    await page.locator('#pi-record').click()
    await page.locator('#m-payInst').waitFor({state:'hidden'})
    const result=await page.evaluate(()=>({ids:fixture.requests,paid:S.insts.u1[0].paid,payment:S.instPays[0].id}))
    assert.equal(result.ids.length,2)
    assert.equal(result.ids[0],result.ids[1])
    assert.equal(result.paid,1)
    assert.equal(result.payment,'saved-payment')
  } finally { await browser.close() }
})
