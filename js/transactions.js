function ledgerEntries(){
  const names=new Map(S.accounts.map(a=>[a.id,a.name]))
  const rows=[]
  for(const a of S.accounts){
    for(const t of a.transactions||[]){
      if(['budget_allocation','budget_return'].includes(t.src))continue
      const allocation=t.src && t.src!=='manual'
      rows.push({...t,accountId:a.id,detail:a.name,kind:allocation?'Allocation':t.type==='income'?'Income':'Expense'})
    }
  }
  for(const t of S.wallet.u1){
    rows.push({...t,kind:t.type==='income'?'Income':'Expense',detail:'Wallet'})
  }
  for(const wallet of S.walletSubs){
    for(const t of wallet.transactions||[]){
      rows.push({...t,kind:t.type==='income'?'Income':'Expense',detail:wallet.name})
    }
  }
  for(const e of [...S.expenses.u1,...S.expenses.u2.filter(e=>names.has(e.fundingAccountId))]){
    rows.push({...e,accountId:e.fundingAccountId,kind:'Expense',type:'expense',
      detail:[names.get(e.fundingAccountId),getBudget(e.bid)?.title||'Budget expense'].filter(Boolean).join(' · ')})
  }
  for(const t of S.transfers){
    rows.push({id:t.id,fromAccount:t.from_account,toAccount:t.to_account,kind:'Transfer',desc:'Account transfer',detail:names.get(t.from_account)+' → '+names.get(t.to_account),
      amt:Number(t.amount),date:t.posted_on})
  }
  for(const p of S.instPays){
    if(p.uid==='u1'&&!p.autoExp&&!p.expenseId)rows.push({id:p.id,kind:'Installment',desc:S.insts.u1.find(i=>i.id===p.iid)?.name||'Installment payment',
      detail:'Recorded payment',amt:p.amt,date:p.date})
  }
  return rows.sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)))
}

async function loadLedgerRows(table,owner){
  return sbReadAll(()=>_sb.from(table).select('*').eq('user_id',owner))
}
const ledgerEl=id=>document.getElementById('ledger-'+id)
function renderTransactions(){
  const selected=ledgerEl('filter').value
  const rows=ledgerEntries().filter(r=>!selected||r.kind===selected)
  ledgerEl('history').innerHTML=rows.map(r=>`<div class="ledger-row"><div><strong>${esc(r.desc)}</strong>
    <small>${esc(r.kind)} · ${esc(r.detail)} · ${fmtD(r.date)}</small></div>
    <b>${r.type==='expense'?'−':r.type==='income'?'+':''}${P(r.amt)}</b></div>`).join('')||'<p>No matching transactions.</p>'
  ledgerEl('rules').innerHTML=[...S.recurring].sort((a,b)=>a.next_due.localeCompare(b.next_due)).map(r=>{
    const account=S.accounts.find(a=>a.id===r.account_id)
    return `<div class="ledger-row"><div><strong>${esc(r.description)}</strong><small>${esc(account?.name)} · ${esc(r.kind)} · ${P(r.amount)} · ${esc(r.frequency)}</small>
      <small>${r.active?'Due '+fmtD(r.next_due):'Paused'}</small></div><div class="ledger-actions">
      ${r.active&&r.next_due<=tod()?`<button class="btn btn-p btn-xs" onclick="changeSchedule(this,'${r.id}','${r.next_due}')">Record payment</button>`:''}
      <button class="btn btn-o btn-xs" onclick="changeSchedule(this,'${r.id}',null)">${r.active?'Pause':'Resume'}</button></div></div>`
  }).join('')||'<p>No recurring payments yet.</p>'
}
let ledgerMode,ledgerRequest,ledgerBusy=false
function openLedgerForm(mode){
  if(ledgerBusy)return
  const transfer=mode==='transfer'
  if(S.accounts.length<(transfer?2:1)){
    ledgerEl('status').textContent=transfer?'Add two accounts before recording a transfer.':'Add an account before scheduling a payment.'
    return
  }
  ledgerEl('form').reset()
  ledgerMode=mode;ledgerRequest=crypto.randomUUID()
  ledgerEl('status').textContent='';ledgerEl('error').textContent=''
  for(const field of ['from','to']){
    const select=ledgerEl(field)
    select.replaceChildren(...S.accounts.map(a=>new Option(a.name, a.id)))
  }
  ledgerEl('to').selectedIndex=transfer?1:0
  ledgerEl('title').textContent=transfer?'Transfer between accounts':'New recurring payment'
  ledgerEl('from-label').textContent=transfer?'From account':'Account'
  ledgerEl('to-wrap').hidden=!transfer
  ledgerEl('repeat-fields').hidden=transfer
  ledgerEl('description').required=!transfer
  ledgerEl('date-label').textContent=transfer?'Transfer date':'First due date'
  ledgerEl('date').max=transfer?tod():''
  ledgerEl('date').value=tod()
  ledgerEl('submit').textContent=transfer?'Record transfer':'Save schedule'
  ledgerEl('dialog').showModal()
}
async function saveLedgerForm(event){
  event.preventDefault()
  if(ledgerBusy)return
  const value=id=>ledgerEl(id).value
  const id=ledgerRequest,from=value('from'),to=value('to'),amount=Number(value('amount')),date=value('date')
  const transfer=ledgerMode==='transfer'
  const owner=AU_SB_ID
  ledgerBusy=true;ledgerEl('submit').disabled=true
  try{
    if(!Number.isFinite(amount)||amount<=0||!date)throw Error('Enter a positive amount and date.')
    if(transfer){
      if(from===to)throw Error('Select two different accounts.')
      if(SB_READY&&owner){
        const {error}=await _sb.rpc('record_account_transfer',{p_id:id,p_from:from,p_to:to,p_amount:amount,p_date:date})
        if(error)throw error
      }else{
        if(amount>acctBalance(S.accounts.find(a=>a.id===from)))throw Error('Insufficient available funds.')
        S.transfers.push({id,from_account:from,to_account:to,amount,posted_on:date})
      }
    }else{
      const rule={id,user_id:owner,account_id:from,description:value('description').trim(),kind:value('kind'),
        frequency:value('frequency'),amount,starts_on:date,next_due:date,active:true}
      if(!rule.description)throw Error('Enter a description.')
      if(SB_READY&&owner){
        const {error}=await _sb.from('recurring_payments').insert(rule)
        if(error){
          if(error.code!=='23505')throw error
          const {data,error:readError}=await _sb.from('recurring_payments').select('*').eq('id',id).single()
          if(readError||!data||['account_id','description','kind','frequency','starts_on','amount'].some(k=>String(data[k])!==String(rule[k])))throw error
        }
      }else S.recurring.push(rule)
    }
    if(owner!==AU_SB_ID)return
    ledgerEl('dialog').close()
    if(SB_READY&&owner)await loadAllDataFromSB()
    else renderPage(CUR)
    ledgerEl('status').textContent=transfer?'Transfer recorded.':'Recurring payment scheduled.'
  }catch(err){ledgerEl('error').textContent=err.message||'Could not save. Please retry.'}
  finally{ledgerBusy=false;ledgerEl('submit').disabled=false}
}
function nextPaymentDate(rule){
  if(rule.frequency==='weekly')return addD(rule.next_due,7)
  const next=new Date(rule.next_due+'T12:00:00')
  next.setDate(1);next.setMonth(next.getMonth()+2);next.setDate(0)
  next.setDate(Math.min(next.getDate(),Number(rule.starts_on.slice(-2))))
  return localDate(next)
}
async function changeSchedule(button,id,due){
  const r=S.recurring.find(x=>x.id===id)
  if(!r||button.disabled)return
  button.disabled=true
  try{
    if(SB_READY&&AU_SB_ID){
      const {error}=due?await _sb.rpc('post_recurring_payment',{p_id:id,p_due:due}):
        await _sb.from('recurring_payments').update({active:!r.active}).eq('id',id).select('id').single()
      if(error)throw error
      await loadAllDataFromSB()
    }else if(due){
      if(due!==r.next_due||!r.active||due>tod())return
      const a=S.accounts.find(a=>a.id===r.account_id)
      if(r.kind==='expense'&&acctBalance(a)<r.amount)throw Error('Insufficient available funds.')
      a.transactions.push({id:crypto.randomUUID(),desc:r.description,date:due,type:r.kind,amt:r.amount,recurringId:id})
      r.next_due=nextPaymentDate(r)
    }else r.active=!r.active
    renderPage(CUR)
    ledgerEl('status').textContent=due?'Payment recorded.':'Schedule updated.'
  }catch(err){ledgerEl('status').textContent=err.message||'Could not update. Please retry.'}
  finally{button.disabled=false}
}
