function renderOV(){
  const pu=AU==='u1'?'u2':'u1'
  const today = tod()
  const month = today.slice(0, 7)
  const monthToDate = entry => entry.date?.startsWith(month) && entry.date <= today
  const expenses = allExps().filter(monthToDate)
  const totalSpent = expenses.reduce((sum, entry) => sum + entry.amt, 0)
  const savedThisMonth = S.goals.flatMap(goal => goal.contributions).filter(monthToDate)
    .reduce((sum, entry) => sum + entry.amt, 0)
  const myAct=getActiveBudgets(AU); const myBudTot=myAct.reduce((a,b)=>a+b.amt,0)
  const totSav=S.goals.reduce((a,g)=>a+goalTotal(g),0)
  document.getElementById('ov-sub').textContent=`${USERS[AU].name} & ${USERS[pu].name} — ${new Date().toLocaleDateString('en-PH',{month:'long',year:'numeric'})}`

  const accounts = S.accounts.filter(account => account.uid === AU)
  const balance = accounts.reduce((sum, account) => sum + acctBalance(account), 0)
  document.getElementById('ov-balance').textContent = accounts.length ? P(balance) : '—'
  document.getElementById('ov-accounts').textContent = accounts.length ? 'View accounts' : 'Add your first account'
  document.getElementById('ov-stats').innerHTML=`
    <div class="sc sp"><div class="sc-ico">💰</div><div class="sc-lbl">My Active Budgets</div><div class="sc-val vp">${P(myBudTot)}</div><span class="sdelta dn">${myAct.length} active plan${myAct.length!==1?'s':''}</span></div>
    <div class="sc si"><div class="sc-ico">💸</div><div class="sc-lbl">Budget Expenses</div><div class="sc-val vi">${P(totalSpent)}</div><span class="sdelta dn">both partners · month to date</span></div>
    <div class="sc sg"><div class="sc-ico">🏦</div><div class="sc-lbl">Shared Goal Savings</div><div class="sc-val vg">${P(totSav)}</div><span class="sdelta dn">${savedThisMonth === 0 ? "No change this month" : P(savedThisMonth) + " net this month"}</span></div>
    <div class="sc sc2"><div class="sc-ico">🎯</div><div class="sc-lbl">Savings Goals</div><div class="sc-val vc">${S.goals.length}</div><span class="sdelta dn">active goals</span></div>
  `
  // Donut
  const cTot={}; expenses.forEach(e=>{cTot[e.catId]=(cTot[e.catId]||0)+e.amt})
  const sorted=Object.entries(cTot).sort((a,b)=>b[1]-a[1])
  const remainder = sorted.splice(7)
  if (remainder.length) sorted.push([null, remainder.reduce((sum, entry) => sum + entry[1], 0)])
  const sliceCategory = id => id === null ? {name:'Remaining categories', icon:'', color:cc.txt2} : getCat(id)
  const dtot=sorted.reduce((a,[,v])=>a+v,0)
  document.getElementById('ovDV').textContent=P(dtot)
  const cc=CC()
  mkChart('ovDonut',{type:'doughnut',data:{labels:sorted.map(([id])=>sliceCategory(id).name),datasets:[{data:sorted.map(([,v])=>v),backgroundColor:sorted.map(([k])=>sliceCategory(k).color),borderWidth:2,borderColor:cc.bg2,hoverOffset:8}]},options:dOpts(cc)})
  document.getElementById('ovCatList').innerHTML=sorted.length===0?'<div style="color:var(--txt3);font-size:12px">No expenses</div>':sorted.map(([k,v])=>{const c=sliceCategory(k);const p=pct(v,dtot);return `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--border)"><span style="width:8px;height:8px;border-radius:50%;background:${c.color};flex-shrink:0"></span><span style="flex:1;font-size:12px">${c.icon} ${esc(c.name)}</span><span style="font-size:11px;color:var(--txt3)">${p}%</span><span style="font-size:12px;font-weight:700">${P(v)}</span></div>`}).join('')
  // Budget progress
  const bps=[...myAct.map(b=>({name:`${b.type} ${esc(b.title)}`,spent:b.spent,bud:b.amt,pf:'pfp'})),{name:'🏦 Savings',spent:totSav,bud:S.goals.reduce((a,g)=>a+g.target,0),pf:'pft'}]
  document.getElementById('ovBudList').innerHTML=bps.map(item=>{const p=pct(item.spent,item.bud);return`<div style="padding:9px 0;border-bottom:1px solid var(--border)"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><span style="font-size:12px;font-weight:600">${item.name}</span><span style="font-size:12px;font-weight:700">${p}%</span></div><div class="pw"><div class="pf ${item.pf}" style="width:${p}%"></div></div><div class="pmeta"><span>${P(item.spent)}</span><span>${P(item.bud)}</span></div></div>`}).join('')
  // Cash flow
  const days = Number(today.slice(-2))
  const lbl = Array.from({length:days}, (_, i) => month + '-' + String(i+1).padStart(2,'0'))
  const iD = Array(days).fill(0)
  const eD = Array(days).fill(0)
  const transactions = S.accounts.filter(account => account.uid === AU)
    .flatMap(account => account.transactions || []).filter(monthToDate)
  for (const transaction of transactions) {
    const dayIndex = Number(transaction.date.slice(-2)) - 1
    if (transaction.type === 'income') iD[dayIndex] += transaction.amt
    if (transaction.type === 'expense') eD[dayIndex] += transaction.amt
  }
  document.getElementById('ovCF-empty').hidden = transactions.length > 0
  document.getElementById('ovCF').parentElement.hidden = transactions.length === 0
  const opts=bOpts(cc)
  mkChart('ovCF',{type:'line',data:{labels:lbl,datasets:[{label:'Income',data:iD,borderColor:cc.teal,backgroundColor:cc.t1,fill:true,tension:.4,borderWidth:2.5,pointRadius:3,pointBackgroundColor:cc.teal},{label:'Expenses',data:eD,borderColor:cc.pink,backgroundColor:cc.g1+'44',fill:true,tension:.4,borderWidth:2.5,pointRadius:3,pointBackgroundColor:cc.pink}]},options:{...opts,plugins:{...opts.plugins,legend:{display:false}}}})
  // Recent
  const rec=expenses.sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,6)
  document.getElementById('ovRecent').innerHTML=rec.length===0?'<div class="empty" style="padding:18px"><div class="empty-ico">💸</div><p>No transactions</p></div>':rec.map(e=>{const cat=getCat(e.catId);const isMe=e.uid===AU;return`<div class="row"><div class="rico" style="background:${cat.color}22">${cat.icon}</div><div class="rinfo"><div class="rname">${esc(e.desc)}</div><div class="rsub">${fmtD(e.date)} · ${isMe?USERS[AU].name:USERS[AU==='u1'?'u2':'u1'].name} · ${PM_LABELS[e.pm]||e.pm}</div></div><div class="rright"><div class="ramt" style="color:var(--pink)">−${P(e.amt)}</div></div></div>`}).join('')
}

