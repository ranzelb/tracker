function localDate(date = new Date()){
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return [date.getFullYear(), month, day].join('-')
}
const tod=()=>localDate()
const addD=(d,n)=>{const dt=new Date(d+'T12:00:00');dt.setDate(dt.getDate()+n);return localDate(dt)}

const moneyCents=value=>Math.round(Number(value||0)*100)
function budgetReserve(b){
  return b.connected && b.status==='active' ? Math.max(0,moneyCents(b.amt)-moneyCents(b.spent))/100 : 0
}
function accountFigures(a,state=typeof S==='undefined'?{}:S){
  let total=moneyCents(a.openingBalance)
  for(const t of a.transactions||[]){
    if(t.src==='budget_allocation'||t.src==='budget_return')continue
    total+=(t.type==='income'?1:-1)*moneyCents(t.amt)
  }
  for(const t of state.transfers||[]){
    if(t.from_account===a.id)total-=moneyCents(t.amount)
    if(t.to_account===a.id)total+=moneyCents(t.amount)
  }
  for(const e of Object.values(state.expenses||{}).flat()){
    if(e.fundingAccountId && e.fundingAccountId===a.id)total-=moneyCents(e.amt)
  }
  let reserved=0
  for(const b of Object.values(state.budgets||{}).flat()){
    if(!b.connected||b.acctId!==a.id)continue
    reserved+=moneyCents(budgetReserve(b))
  }
  return {balance:total/100,reserved:reserved/100,available:(total-reserved)/100}
}
function acctBalance(a){return accountFigures(a).available}
