const compactPesos = value => new Intl.NumberFormat('en-PH',{
  style:'currency',currency:'PHP',notation:'compact',maximumFractionDigits:1
}).format(value)
const dashboardColors=['#ec719c','#a38ae1','#f6ad65','#4eb6a0','#73a5e6','#e98d81','#c791c7','#968795']
let hideBalance=false
let cashChartMode='line'

function toggleBalance(){
  hideBalance=!hideBalance
  showBalance()
}

function showBalance(){
  const accounts=S.accounts.filter(account=>account.uid==='u1')
  const total=accounts.reduce((sum,account)=>sum+accountFigures(account).balance,0)
  const toggle=document.getElementById('balance-toggle')
  toggle.setAttribute('aria-label',hideBalance?'Show balance':'Hide balance')
  toggle.innerHTML=pawIcon(hideBalance?'hidden':'eye')
  document.getElementById('ov-balance').textContent=hideBalance?'••••••':accounts.length?P(total):'—'
  document.querySelector('#ov-accounts span').textContent=accounts.length?'View accounts':'Open accounts'
}

function quickAction(type){
  const dialog=document.getElementById('quick-dialog')
  const list=document.getElementById('quick-list')
  const title=document.getElementById('quick-title')
  list.replaceChildren()
  function choice(icon,label,run){
    const button=document.createElement('button')
    button.innerHTML=pawIcon(icon)+'<span>'+esc(label)+'</span>'+pawIcon('next')
    button.onclick=()=>{dialog.close();run()}
    list.append(button)
  }
  if(type==='menu'){
    title.textContent='Quick add'
    choice('expense','Budget expense',()=>quickAction('expense'))
    choice('income','Account income',()=>quickAction('income'))
    choice('save','Savings entry',()=>quickAction('saving'))
  } else if(type==='expense'){
    const budgets=getActiveBudgets(AU)
    if(!budgets.length){openModal('m-newBudget','mine');return}
    const open=budget=>openAddExp(null,'mine',budget.id)
    if(budgets.length===1){open(budgets[0]);return}
    title.textContent='Choose a budget'
    budgets.forEach(b=>choice('budget',b.title,()=>open(b)))
  } else if(type==='income'){
    const accounts=S.accounts.filter(account=>account.uid==='u1')
    if(!accounts.length){gp('myaccounts');openAddAccount();return}
    const open=account=>openAddAcctTxn(account.id,'income')
    if(accounts.length===1){open(accounts[0]);return}
    title.textContent='Choose your account'
    accounts.forEach(account=>choice('accounts',account.name,()=>open(account)))
  } else {
    gp('mysavings')
    const categories=S.savingsCats[AU]||[]
    if(!categories.length){openAddSavCat('mine');return}
    title.textContent='Choose a savings category'
    categories.forEach(cat=>choice('save',cat.name,()=>openAddSavEntry('mine',cat.id)))
  }
  dialog.showModal()
}

function dashboardPeriod(){
  const today=tod()
  const month=document.getElementById('dash-month').value||today.slice(0,7)
  const [year,number]=month.split('-').map(Number)
  const days=month===today.slice(0,7)?Number(today.slice(-2)):new Date(year,number,0).getDate()
  return {month,days,includes:row=>row.date?.startsWith(month+'-')&&row.date<=today}
}

function summaryRow(icon,title,subtitle,amount,page){
  return `<button class="summary-item" onclick="gp('${page}')">
    <span class="summary-symbol tone-${icon}">${pawIcon(icon)}</span>
    <span class="summary-title">${title}<small>${subtitle}</small></span>
    <strong>${P(amount)}</strong>${pawIcon('next')}</button>`
}

function renderOV(){
  const period=dashboardPeriod()
  const expenses=allExps().filter(period.includes)
  const budgets=getActiveBudgets(AU)
  const spending=expenses.reduce((sum,e)=>sum+e.amt,0)
  const planned=budgets.reduce((sum,b)=>sum+b.amt,0)
  const saved=S.goals.reduce((sum,g)=>sum+goalTotal(g),0)
  const change=S.goals.flatMap(g=>g.contributions).filter(period.includes).reduce((sum,c)=>sum+c.amt,0)
  const month=monthName(period.month+'-01')
  showBalance()
  document.getElementById('ov-stats').innerHTML=[
    summaryRow('budget','My active budgets',budgets.length+' active '+(budgets.length===1?'plan':'plans'),planned,'mine'),
    summaryRow('expense','Budget expenses','Both partners · '+month,spending,'reports'),
    summaryRow('heart','Shared savings',S.goals.length+(S.goals.length===1?' goal · ':' goals · ')+(change>0?'+':'')+P(change)+' in '+month.split(' ')[0],saved,'shared')
  ].join('')
  drawCashFlow(period)
  drawCategories(expenses,spending)
  showProgress(budgets,saved)
  const recent=expenses.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5)
  document.getElementById('ovRecent').innerHTML=recent.map(e=>{
    const category=getCat(e.catId)
    return `<div class="expense-item"><span class="expense-icon">${esc(category.icon)}</span>
      <div><b>${esc(e.desc)}</b><small>${esc(USERS[e.uid]?.name)} · ${fmtD(e.date)}</small></div>
      <strong>−${P(e.amt)}</strong></div>`
  }).join('')||'<p class="quiet">No budget expenses for this month.</p>'
}

function showProgress(budgets,saved){
  const rows=budgets.map(b=>({name:b.title,spent:b.spent,limit:b.amt,page:'mine'}))
  if(S.goals.length) rows.push({name:'Shared savings goals',spent:saved,limit:S.goals.reduce((s,g)=>s+g.target,0),page:'shared'})
  document.getElementById('ovBudList').innerHTML=rows.map(row=>{
    const ratio=row.limit>0?Math.round(100*row.spent/row.limit):0
    return `<button class="dash-progress" onclick="gp('${row.page}')">
      <span><b>${esc(row.name)}</b><span>${row.limit?ratio+'%':'No limit'}</span></span>
      <progress value="${Math.min(100,ratio)}" max="100" aria-label="${row.page==='shared'?'Saved':'Spent'}"></progress>
      <small>${P(row.spent)}${row.limit?' of '+P(row.limit):''}</small></button>`
  }).join('')||'<button class="empty-action" onclick="openModal(\'m-newBudget\',\'mine\')">+ Create your first budget</button>'
}

function drawCategories(expenses,total){
  const categories=new Map()
  for(const e of expenses){
    const name=e.custCat||getCat(e.catId).name
    categories.set(name,(categories.get(name)||0)+e.amt)
  }
  const slices=[...categories].sort((a,b)=>b[1]-a[1])
  if(slices.length>6){
    const tail=slices.splice(5)
    slices.push(['Other categories',tail.reduce((sum,[,amt])=>sum+amt,0)])
  }
  const cc=CC()
  const wrapper=document.querySelector('.donut-wrap')
  wrapper.classList.toggle('empty-ring',!slices.length)
  const center=document.getElementById('ovDV')
  center.textContent=total>=10000?compactPesos(total):P(total)
  center.title=P(total)
  const options=dOpts(cc)
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) options.animation=false
  options.cutout='76%'
  options.plugins.tooltip.callbacks={label:ctx=>ctx.label+' · '+P(ctx.raw)}
  mkChart('ovDonut',{type:'doughnut',data:{labels:slices.map(([name])=>name),
    datasets:[{data:slices.map(([,amt])=>amt),backgroundColor:dashboardColors,borderColor:getComputedStyle(wrapper).getPropertyValue('--bg2'),borderWidth:3,borderRadius:4}]},options})
  document.getElementById('ovCatList').innerHTML=slices.map(([name,amount],index)=>
    `<div class="category-item"><i style="background:${dashboardColors[index]}"></i><span>${esc(name)}</span><b>${P(amount)}</b></div>`
  ).join('')||'<p class="quiet">No spending recorded this month.</p>'
}

function changeFlow(mode){
  cashChartMode=mode
  drawCashFlow(dashboardPeriod())
}

function drawCashFlow(period){
  document.querySelectorAll('#flow-type button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===cashChartMode)))
  const transactions=ledgerEntries().filter(r=>r.accountId && ['Income','Expense'].includes(r.kind) && period.includes(r))
  const series=[
    {type:'income',label:'Income',color:'#36a88e',values:Array(period.days).fill(0)},
    {type:'expense',label:'Expenses',color:'#e65d8c',values:Array(period.days).fill(0)}
  ]
  for (const entry of transactions){
    const line=series.find(s=>s.type===entry.type)
    if(line) line.values[Number(entry.date.slice(-2))-1]+=entry.amt
  }
  document.getElementById('cash-totals').innerHTML=series.map(s=>
    `<span><i style="background:${s.color}"></i>${s.label} <b>${P(s.values.reduce((a,b)=>a+b,0))}</b></span>`
  ).join('')
  const empty=document.getElementById('ovCF-empty')
  empty.hidden=transactions.length>0 && typeof Chart!=='undefined'
  empty.textContent=typeof Chart==='undefined'?'Chart unavailable':'No account transactions this month'
  const options=bOpts(CC())
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) options.animation=false
  const text=getComputedStyle(document.documentElement).getPropertyValue('--txt3')
  options.scales.x.ticks={color:text,maxTicksLimit:7,maxRotation:0}
  options.scales.y.ticks.color=text
  options.scales.y.beginAtZero=true
  options.scales.y.grid.color=getComputedStyle(document.documentElement).getPropertyValue('--border')
  options.scales.y.ticks.maxTicksLimit=5
  if(!transactions.length) options.scales.y.ticks.display=false
  options.interaction={mode:'index',intersect:false}
  options.plugins.tooltip.callbacks={label:ctx=>ctx.dataset.label+' · '+P(ctx.raw)}
  const context=document.getElementById('ovCF').getContext('2d')
  const lines=cashChartMode==='line'
  const datasets=series.map(s=>{
    const fill=context.createLinearGradient(0,0,0,195)
    fill.addColorStop(0,s.color+'42')
    fill.addColorStop(1,s.color+'02')
    return {label:s.label,data:s.values,borderColor:s.color,backgroundColor:lines?fill:s.color,
      fill:lines,cubicInterpolationMode:'monotone',pointRadius:period.days===1?4:0,pointHoverRadius:4,
      borderWidth:lines?2.5:0,borderRadius:4,hidden:!transactions.length}
  })
  const shortMonth=monthName(period.month+'-01').slice(0,3)
  const labels=Array.from({length:period.days},(_,day)=>shortMonth+' '+(day+1))
  mkChart('ovCF',{type:cashChartMode,data:{labels,datasets},options})
}
