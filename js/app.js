// ─── HELPERS ───────────────────────────────────────────
const P=v=>'₱'+parseFloat(v||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2})
const pct=(a,b)=>b===0?0:Math.min(100,Math.round((a/b)*100))
const uid=()=>Math.random().toString(36).slice(2,9)
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const fmtD=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})}catch{return d}}
const monthName=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('en-PH',{month:'long',year:'numeric'})}catch{return d}}
const dleft=b=>{const endField=b.end||b.end_date||'';if(!endField)return 0;const e=new Date(endField+'T23:59:59'),n=new Date();const diff=Math.ceil((e-n)/(864e5));return isNaN(diff)?0:Math.max(0,diff)}

let _CH={}
let _trendView={} // per-budget trend chart type: 'bar'|'line'
function setTrendView(bid,type,btn){
  _trendView[bid]=type
  document.querySelectorAll(`#trend-bar-${bid},#trend-line-${bid}`).forEach(b=>{b.style.background='';b.style.color='';b.style.borderColor=''})
  if(btn){btn.style.background='var(--pink)';btn.style.color='#fff';btn.style.borderColor='transparent'}
  // Re-render just the chart
  const scope=btn?.closest('[id$="-bcontent"]')?.id?.includes('partner')?'partner':'mine'
  const cc=CC(); const b2=getBudget(bid); if(!b2)return
  const exps=budgetExps(bid); const byDate={}; exps.forEach(e=>{byDate[e.date]=(byDate[e.date]||0)+e.amt})
  const allDates=[]; let cur=new Date(b2.start+'T12:00:00'); const endD=new Date(b2.end+'T12:00:00')
  while(cur<=endD&&allDates.length<31){allDates.push(localDate(cur));cur.setDate(cur.getDate()+1)}
  const canvas=document.getElementById('bLine-'+bid); if(!canvas)return
  const ctx=canvas.getContext('2d'); const g=ctx.createLinearGradient(0,0,0,175); g.addColorStop(0,cc.g1); g.addColorStop(1,cc.g2)
  mkChart('bLine-'+bid,{type,data:{labels:allDates.map(d=>d.slice(5)),datasets:[{label:'Daily Spend',data:allDates.map(d=>byDate[d]||0),borderColor:cc.pink,backgroundColor:type==='bar'?cc.pink+'cc':g,fill:type==='line',tension:.42,borderWidth:type==='bar'?0:2.5,borderRadius:type==='bar'?5:0,pointRadius:type==='line'?3:0,pointBackgroundColor:cc.pink,pointBorderColor:cc.bg2,pointBorderWidth:2,pointHoverRadius:7}]},options:{...bOpts(cc),scales:{...bOpts(cc).scales,x:{...bOpts(cc).scales.x,ticks:{...bOpts(cc).scales.x.ticks,maxTicksLimit:8}}}}})}
function mkChart(id,cfg){if(_CH[id])try{_CH[id].destroy()}catch(e){}; const el=document.getElementById(id);if(!el || typeof Chart === 'undefined')return null;_CH[id]=new Chart(el,cfg);return _CH[id]}

// ─── CHART THEME ────────────────────────────────────────
function CC(){
  const d=document.documentElement.getAttribute('data-theme')==='dark'
  return {
    bg2:d?'#1a1018':'#fae6ed',txt:d?'#f5e8ef':'#2a1520',txt2:d?'#c090a8':'#7a4a5a',
    txt3:d?'#80506a':'#b08090',border:d?'#3a2030':'#e8c4d4',
    pink:d?'#e0607e':'#d4537e',teal:d?'#4dc898':'#3aaa7e',
    coin:d?'#f0b830':'#e0a020',purple:d?'#bb88d8':'#9b59b6',
    info:d?'#60b8f0':'#3498db',danger:d?'#ff6b6b':'#e74c3c',
    g1:d?'rgba(224,96,126,.85)':'rgba(212,83,126,.88)',g2:d?'rgba(224,96,126,0)':'rgba(212,83,126,0)',
    t1:d?'rgba(77,200,152,.7)':'rgba(58,170,126,.7)',t2:d?'rgba(77,200,152,0)':'rgba(58,170,126,0)',
  }
}
function bOpts(cc){
  return{responsive:true,maintainAspectRatio:false,animation:{duration:700,easing:'easeOutQuart'},
    plugins:{legend:{display:false},tooltip:{backgroundColor:cc.bg2,titleColor:cc.txt,bodyColor:cc.txt2,borderColor:cc.border,borderWidth:1.5,cornerRadius:12,padding:11,titleFont:{family:'Quicksand',weight:'700',size:13},bodyFont:{family:'DM Sans',size:12}}},
    scales:{x:{grid:{display:false},ticks:{color:cc.txt3,font:{family:'DM Sans',size:11}},border:{display:false}},
            y:{grid:{color:cc.border+'55'},ticks:{color:cc.txt3,font:{family:'DM Sans',size:11},callback:v=>'₱'+Math.round(v/1000)+'k'},border:{display:false}}}}
}
function dOpts(cc){return{responsive:true,maintainAspectRatio:false,cutout:'68%',animation:{duration:700},plugins:{legend:{display:false},tooltip:{backgroundColor:cc.bg2,titleColor:cc.txt,bodyColor:cc.txt2,borderColor:cc.border,borderWidth:1.5,cornerRadius:12,padding:11}}}}
function pinkGrad(ctx,h=200){const g=ctx.createLinearGradient(0,0,0,h);const c=CC();g.addColorStop(0,c.g1);g.addColorStop(1,c.g2);return g}

// ─── STATE ──────────────────────────────────────────────
const USERS={
  u1:{id:'u1',name:'You',email:'you@rkpawbudget.app',avatar:'🐱',photo:null,inviteCode:'MY34PL01'},
  u2:{id:'u2',name:'Partner',email:'partner@rkpawbudget.app',avatar:'🐈',photo:null,inviteCode:'PT78PL02'},
}
let AU='u1' // active user

let S={
  wallet:{u1:[],u2:[]},
  walletSubs:[],            // sub-wallet categories (Cash, GCash, etc.)
  savingsCats:{u1:[],u2:[]}, // savings sub-categories per user
  accounts:[],              // financial accounts
  
  cats:[
    {id:'cat1',name:'Food & Dining',icon:'🍜',color:'#d4537e'},
    {id:'cat2',name:'Groceries',icon:'🛒',color:'#e07e3a'},
    {id:'cat3',name:'Transport',icon:'🚗',color:'#3aaa7e'},
    {id:'cat4',name:'Bills',icon:'📱',color:'#6b7bdb'},
    {id:'cat5',name:'Entertainment',icon:'🎮',color:'#9b59b6'},
    {id:'cat6',name:'Health',icon:'💊',color:'#e74c3c'},
    {id:'cat7',name:'Shopping',icon:'🛍️',color:'#f39c12'},
    {id:'cat8',name:'Other',icon:'✨',color:'#95a5a6'},
  ],
  budgets:{u1:[],u2:[]},
  expenses:{u1:[],u2:[]},
  insts:{u1:[],u2:[]},
  instPays:[],
  // MULTIPLE SAVINGS GOALS
  goals:[],
  // WISHLIST per user
  wishlist:{u1:[],u2:[]},
  // SCHOOL SCHEDULE per user
  schedule:{u1:[],u2:[]},
  todos:[],
  _ctx:null,_piUid:null,_piIid:null,
  _histPage:0,_ipPage:0,_todoFilter:'all',_calDate:new Date(),
  _todoUser:'mine',_schedUser:'mine',_wishUser:'mine',
  // MONTHLY DATE BUDGET
  dateBudget:{cats:[],expenses:[],funds:[],hiddenCats:[]},
  // BUDGET / FUND CHANGE HISTORY (from budget_change_history table)
  budgetHistory:[]
}

// ─── GETTERS ─────────────────────────────────────────────
const getCat=id=>S.cats.find(c=>c.id===id)||S.cats.find(c=>c.name==='Other')||S.cats[0]
const catBadge=id=>{const c=getCat(id);return `<span style="display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;background:${c.color}22;color:${c.color};border:1px solid ${c.color}44">${c.icon} ${esc(c.name)}</span>`}
const getAllBudgets=uid=>(S.budgets[uid]||[])
const getActiveBudgets=uid=>(S.budgets[uid]||[]).filter(b=>b.status==='active')
const getPastBudgets=uid=>(S.budgets[uid]||[]).filter(b=>b.status!=='active')
const getBudget=id=>[...Object.values(S.budgets).flat()].find(b=>b.id===id)
const budgetExps=bid=>[...(S.expenses.u1||[]),...(S.expenses.u2||[])].filter(e=>e.bid===bid)
const allExps=()=>[...(S.expenses.u1||[]),...(S.expenses.u2||[])]
const allInsts=()=>[...(S.insts.u1||[]),...(S.insts.u2||[])]
const goalTotal=g=>g.contributions.reduce((a,c)=>a+c.amt,0)
const PM_LABELS={'cash':'💵 Cash','card':'💳 Card','gcash':'📱 GCash','bank':'🏦 Bank','online':'🌐 Online'}

function populateCatSel(selId,selCatId){
  const el=document.getElementById(selId);if(!el)return
  el.innerHTML=S.cats.map(c=>`<option value="${c.id}" ${c.id===selCatId?'selected':''}>${c.icon} ${esc(c.name)}</option>`).join('')
  el.onchange=()=>toggleCustCat(selId)
}
function toggleCustCat(selId){
  const sel=document.getElementById(selId)
  const v=sel?.value
  const cat=S.cats.find(c=>c.id===v)
  const isOther=cat?.name==='Other'||(sel?.options[sel?.selectedIndex]?.textContent||'').includes('Other')
  const cc=document.getElementById('exp-custcat')
  if(cc) cc.style.display=(isOther?'block':'none')
}
function selPM(el,groupId){document.querySelectorAll(`#${groupId} .pm-btn`).forEach(b=>b.classList.remove('sel'));el.classList.add('sel')}
function getPM(groupId){return document.querySelector(`#${groupId} .pm-btn.sel`)?.dataset?.pm||'cash'}

// ─── NAVIGATION ──────────────────────────────────────────
let CUR='overview'
const PM={
  overview:{t:'Overview',s:'Your financial snapshot'},
  mine:{t:'My Budget 👤',s:'Personal budget cycles'},
  partner:{t:'Partner Budget 💑',s:"Partner's budget overview"},
  shared:{t:'Shared Goals 🎯',s:'Shared financial goals'},
  datebudget:{t:'Monthly Date Budget 💑',s:'Shared budget for dates & relationship activities'},
  reports:{t:'Reports & History 📈',s:'Spending comparison and full history'},
  categories:{t:'Categories 🏷️',s:'Manage custom expense categories'},
  todo:{t:'To-Do & Schedule ✅',s:'Tasks, reminders, and calendar'},
  wishlist:{t:'Wishlist 🛍️',s:'Items you want to buy or save for'},
  profile:{t:'Profile ⚙️',s:'Account settings'},
}
function gp(page,btn){
  CUR=page
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'))
  document.querySelectorAll('.nb').forEach(b=>b.classList.remove('active'))
  const el=document.getElementById('page-'+page);if(el)el.classList.add('active')
  const activeButton = Array.from(document.querySelectorAll('.nav-scroll .nb'))
    .find(item => item.getAttribute('onclick')?.startsWith("gp('" + page + "'"))
  activeButton?.classList.add('active')
  const m=PM[page]||{}
  document.getElementById('tpTitle').textContent=m.t||page
  document.getElementById('tpSub').textContent=m.s||''
  closeMobMenu()   // auto-close drawer on navigate
  renderPage(page)
}
function renderPage(p){
  if(p==='overview')  renderOV()
  if(p==='mine')      renderBP('mine')
  if(p==='partner')   renderBP('partner')
  if(p==='shared')    renderShared()
  if(p==='datebudget')renderDateBudget()
  if(p==='reports')   renderReports()
  if(p==='categories')renderCats()
  if(p==='todo')      renderTodo()
  if(p==='wishlist')  renderWishlist()
  if(p==='profile')   renderProfile()
  if(p==='myaccounts')       renderAccounts()

  if(p==='mysavings')       renderISavings('mine')
  if(p==='partnersavings')  renderISavings('partner')
  if(p==='partnermoney') renderWallet('partner')
}

// ─── THEME ────────────────────────────────────────────────
let DARK=true
function toggleTheme(e){CP(e);DARK=!DARK;document.documentElement.setAttribute('data-theme',DARK?'dark':'light');document.getElementById('themeEm').textContent=DARK?'🌙':'☀️';document.getElementById('ttTrack').classList.toggle('on',!DARK);setTimeout(()=>renderPage(CUR),60)}

// ─── SIDEBAR TOGGLE (desktop) ────────────────────────────
let SBopen=true
// ─── SIDEBAR TOGGLE (all breakpoints) ────────────────────


function toggleSB(){
  const w=window.innerWidth
  if(w<=1024){
    // Tablet / mobile: use drawer mode
    toggleMobMenu()
  } else {
    // Desktop: collapse to icon-only
    SBopen=!SBopen
    document.getElementById('SB').classList.toggle('col',!SBopen)
    document.getElementById('MC').classList.toggle('wide',!SBopen)
  }
}

function toggleMobMenu(){
  const sb=document.getElementById('SB')
  const isOpen=sb.classList.contains('mob-open')
  if(isOpen){ closeMobMenu() } else { openMobMenu() }
}

function openMobMenu(){
  const sb=document.getElementById('SB')
  const bd=document.getElementById('mobBd')
  const btn=document.getElementById('hamBtn')
  if(sb){
    sb.classList.add('mob-open')
    // Force z-index inline as a backup (overrides any CSS conflicts)
    sb.style.zIndex='2000'
    sb.style.pointerEvents='auto'
    sb.style.transform='translateX(0)'
  }
  if(bd){
    bd.classList.add('show')
    bd.style.zIndex='1200'  // always below open sidebar
  }
  if(btn)btn.classList.add('open')
  document.body.style.overflow='hidden'
}

function closeMobMenu(){
  const sb=document.getElementById('SB')
  const bd=document.getElementById('mobBd')
  const btn=document.getElementById('hamBtn')
  if(sb){
    sb.classList.remove('mob-open')
    // Clear inline styles so CSS takes over for closed state
    sb.style.zIndex=''
    sb.style.transform=''
    sb.style.pointerEvents=''
  }
  if(bd){
    bd.classList.remove('show')
    bd.style.zIndex=''
  }
  if(btn)btn.classList.remove('open')
  document.body.style.overflow=''
}

// Close drawer when window resizes to desktop
window.addEventListener('resize',()=>{
  if(window.innerWidth>=1280){
    closeMobMenu()
    // Restore desktop state
    const sb=document.getElementById('SB')
    const mc=document.getElementById('MC')
    if(sb){sb.style.transform='';sb.classList.remove('col')}
    if(mc)mc.classList.remove('wide')
    SBopen=true
  }
})

// Swipe to close drawer on mobile/tablet
;(function(){
  let startX=0,startY=0
  document.addEventListener('touchstart',e=>{
    startX=e.touches[0].clientX;startY=e.touches[0].clientY
  },{passive:true})
  document.addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-startX
    const dy=Math.abs(e.changedTouches[0].clientY-startY)
    // Swipe left ≥60px and mostly horizontal → close drawer
    if(dx < -60 && dy < 60){
      const sb=document.getElementById('SB')
      if(sb&&sb.classList.contains('mob-open')) closeMobMenu()
    }
  },{passive:true})
})()

// ─── ACCOUNT ─────────────────────────────────────────────
function switchAcc(e){
  CP(e)
  // In Supabase mode, switching is view-only (see partner data)
  AU=AU==='u1'?'u2':'u1'
  updateSBAv()
  toast(`Viewing ${USERS[AU].name}'s perspective 👀`)
  renderPage(CUR)
}
async function signOut(e){
  CP(e)
  // No confirm() — it gets silently blocked on mobile/embedded browsers
  try{ if(SB_READY) await _sb.auth.signOut() }catch(err){ console.warn('signOut err:',err) }
  AU_SB_ID=null; AU_PARTNER_ID=null
  resetLocalData()
  showAuthOverlay()
  toast('Signed out 🚪')
}
function updateSBAv(){
  const u=USERS[AU]
  const spanEl=document.getElementById('sbAvInner')
  const imgEl=document.getElementById('sbAvImg')
  if(u.photo&&u.photo!=='null'&&u.photo!=='undefined'){
    if(spanEl)spanEl.style.display='none'
    if(imgEl){imgEl.src=u.photo;imgEl.style.display='block'}
  } else {
    if(spanEl){spanEl.style.display='inline';spanEl.textContent=u.avatar||'🐱'}
    if(imgEl)imgEl.style.display='none'
  }
  document.getElementById('sbName').textContent=u.name
}

// ─── OVERVIEW ────────────────────────────────────────────
// ─── BUDGET PAGE ──────────────────────────────────────────
let _actTab={mine:null,partner:null}

// ─── BUDGET / FUND CHANGE HISTORY — reusable card (My Budget, Partner Budget, Monthly Date) ───
let _histData={}
function mkHistoryCard(idPrefix,items){
  _histData[idPrefix]=items||[]
  return `<div class="card" style="margin:0">
    <div class="chd" style="margin-bottom:8px;flex-wrap:wrap;gap:8px">
      <span class="ctitle">🗂️ Report History</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <select id="${idPrefix}-hf" onchange="renderBudgetHistoryList('${idPrefix}')" style="font-size:11px;padding:5px 8px;border-radius:8px">
          <option value="all">All</option>
          <option value="increased">Increased</option>
          <option value="decreased">Decreased</option>
          <option value="added_funds">Added Funds</option>
          <option value="removed_funds">Removed Funds</option>
          <option value="budget">Budget Changes</option>
          <option value="fund">Fund Changes</option>
        </select>
        <select id="${idPrefix}-hs" onchange="renderBudgetHistoryList('${idPrefix}')" style="font-size:11px;padding:5px 8px;border-radius:8px">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>
    </div>
    <div id="${idPrefix}-hlist"></div>
  </div>`
}
function renderBudgetHistoryList(idPrefix){
  const items=_histData[idPrefix]||[]
  const filter=document.getElementById(idPrefix+'-hf')?.value||'all'
  const sort=document.getElementById(idPrefix+'-hs')?.value||'newest'
  let filtered=items
  if(filter==='budget')filtered=items.filter(h=>h.srcType==='budget')
  else if(filter==='fund')filtered=items.filter(h=>h.srcType!=='budget')
  else if(filter!=='all')filtered=items.filter(h=>h.changeType===filter)
  filtered=[...filtered].sort((a,b)=>sort==='newest'?new Date(b.createdAt)-new Date(a.createdAt):new Date(a.createdAt)-new Date(b.createdAt))
  const el=document.getElementById(idPrefix+'-hlist')
  if(!el)return
  if(filtered.length===0){el.innerHTML='<div class="empty" style="padding:18px"><div class="empty-ico">🗂️</div><p>No changes recorded yet</p></div>';return}
  const labelMap={increased:'Budget Increased',decreased:'Budget Decreased',added_funds:'Funds Added',removed_funds:'Funds Removed',no_change:'No Change'}
  el.innerHTML=filtered.slice(0,50).map(h=>{
    const up=h.changeType==='increased'||h.changeType==='added_funds'
    const down=h.changeType==='decreased'||h.changeType==='removed_funds'
    const col=up?'var(--teal)':down?'var(--danger)':'var(--txt3)'
    const icon=up?'🟢':down?'🔴':'⚪'
    const dt=new Date(h.createdAt)
    const dtStr=isNaN(dt)?'':dt.toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'})+' • '+dt.toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'})
    return `<div class="row"><div class="rico" style="background:${col}22">${icon}</div><div class="rinfo"><div class="rname">${labelMap[h.changeType]||h.changeType}</div><div class="rsub">${esc(h.label)} · ${P(h.prev)} → ${P(h.next)}<br>${dtStr}</div></div><div class="rright"><div class="ramt" style="color:${col}">${h.diff>=0?'+':''}${P(h.diff)}</div></div></div>`
  }).join('')
}

function renderBP(scope){
  const uid=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const u=USERS[uid],isOwn=scope==='mine'
  document.getElementById(scope+'-title').textContent=isOwn?`${u.name}'s Budget 👤`:`${u.name}'s Budget 💑`
  if(!isOwn)document.getElementById('partner-sub').textContent=`${u.name}'s budget overview`
  const active=getActiveBudgets(uid),past=getPastBudgets(uid)
  // Tabs
  if(!_actTab[scope]||!active.find(b=>b.id===_actTab[scope]))_actTab[scope]=active[0]?.id||null
  document.getElementById(scope+'-btabs').innerHTML=active.map(b=>`<div class="btab ${b.id===_actTab[scope]?'active':''}" onclick="selBTab('${scope}','${b.id}',this)">${b.type} ${esc(b.title)} <span style="font-size:10px;opacity:.8">${pct(b.spent,b.amt)}%</span></div>`).join('')+(active.length===0?'':``)
  // Content
  if(!_actTab[scope]){document.getElementById(scope+'-bcontent').innerHTML='<div class="empty"><div class="empty-ico">💸</div><div class="empty-t">No active budget</div><p>Create a new budget to get started</p></div>'}
  else renderBContent(scope,_actTab[scope],isOwn)
  // Past summaries at bottom
  renderPastSummaries(scope,uid)
}

function selBTab(scope,bid,el){
  _actTab[scope]=bid
  document.querySelectorAll('#'+scope+'-btabs .btab').forEach(t=>t.classList.remove('active'))
  el.classList.add('active'); CP({clientX:el.getBoundingClientRect().left+40,clientY:el.getBoundingClientRect().bottom-10})
  const uid=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  renderBContent(scope,bid,scope==='mine')
}

function renderBContent(scope,bid,isOwn){
  const b=getBudget(bid);if(!b)return
  const uid=b.uid; const exps=budgetExps(bid); const insts=(S.insts[uid]||[]).filter(i=>!i.bid||i.bid===bid)
  const rem=b.amt-b.spent; const dl=b.days?dleft(b):null; const urg=dl!==null&&dl<=5
  const daysEl=Math.max(0,Math.floor((new Date()-new Date(b.start+'T12:00:00'))/864e5))
  const dailyAvg=daysEl>0?b.spent/daysEl:0; const proj=b.days?Math.round(dailyAvg*b.days):null
  const bp=pct(b.spent,b.amt)

  // Category pie data
  const cTot={}; exps.forEach(e=>{cTot[e.catId]=(cTot[e.catId]||0)+e.amt})
  const pieData=Object.entries(cTot).sort((a,b2)=>b2[1]-a[1])
  const pieTot=pieData.reduce((a,[,v])=>a+v,0)

  // Expense rows
  const expRows=exps.length===0?'<div class="empty" style="padding:18px"><div class="empty-ico">💸</div><p>No expenses yet</p></div>'
    :[...exps].sort((a,b2)=>new Date(b2.date)-new Date(a.date)).map(e=>{
      const cat=getCat(e.catId);const custLbl=e.custCat?` (${esc(e.custCat)})`:'';
      return`<div class="row"><div class="rico" style="background:${cat.color}22">${cat.icon}</div><div class="rinfo"><div class="rname">${esc(e.desc)}</div><div class="rsub">${fmtD(e.date)} · ${catBadge(e.catId)}${custLbl} · ${PM_LABELS[e.pm]||e.pm}</div></div><div class="rright"><div class="ramt" style="color:var(--pink)">−${P(e.amt)}</div>${isOwn?`<div class="racts"><button class="btn-ico btn btn-xs" onclick="openEditExp(event,'${scope}','${bid}','${e.id}')">✏️</button><button class="btn-ico btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete Expense','Remove &ldquo;${esc(e.desc)}&rdquo;?',()=>delExp('${scope}','${bid}','${e.id}'))">🗑️</button></div>`:''}
      </div></div>`
    }).join('')

  // Installment rows
  const instRows=insts.length===0?'<div class="empty" style="padding:18px"><div class="empty-ico">📦</div><p>No installments</p></div>'
    :insts.map(inst=>{const done=inst.status==='completed';const p=pct(inst.paid,inst.numPay);const remBal=Math.max(0,inst.total-inst.down-(inst.paid*inst.payAmt));return`<div style="padding:11px 0;border-bottom:1.5px solid var(--border)"><div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:8px"><div><div style="font-size:13px;font-weight:700">${esc(inst.name)} ${done?'<span class="badge bg">Done</span>':''}</div><div style="font-size:11px;color:var(--txt3)">${P(inst.payAmt)}/${inst.freq} · ${inst.paid}/${inst.numPay} paid · ${P(remBal)} left · ${PM_LABELS[inst.pm]||inst.pm}</div></div><div style="display:flex;gap:4px;flex-shrink:0">${!done&&isOwn?`<button class="btn btn-o btn-xs" onclick="openPayInst(event,'${uid}','${inst.id}')">💳 Pay</button>`:''}<button class="btn-ico btn btn-xs" onclick="viewIP(event,'${inst.id}')">📋</button>${isOwn?`<button class="btn-ico btn btn-xs" onclick="openEditInst(event,'${uid}','${inst.id}')">✏️</button><button class="btn-ico btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete Installment','Remove &ldquo;${esc(inst.name)}&rdquo;?',()=>delInst('${uid}','${inst.id}'))">🗑️</button>`:''}</div></div><div class="pw"><div class="pf ${done?'pft':'pfp'}" style="width:${p}%"></div></div><div class="pmeta"><span>${p}% paid</span><span>Total: ${P(inst.total)}</span></div></div>`}).join('')

  document.getElementById(scope+'-bcontent').innerHTML=`
    <div class="g3" style="margin-bottom:14px">
      <div class="sc sp" style="margin:0"><div class="sc-ico">💰</div><div class="sc-lbl">Budget</div><div class="sc-val vp">${P(b.amt)}</div><span class="sdelta dn">${b.days}-day cycle</span></div>
      <div class="sc si" style="margin:0"><div class="sc-ico">💸</div><div class="sc-lbl">Spent</div><div class="sc-val vi">${P(b.spent)}</div><span class="sdelta ${bp>70?'dd':'du'}">${bp}% used</span></div>
      <div class="sc sg" style="margin:0"><div class="sc-ico">✅</div><div class="sc-lbl">Remaining</div><div class="sc-val vg">${P(rem)}</div><span class="sdelta ${urg?'dd':'dn'}">${dl!==null?dl+' days left':'No deadline'}</span></div>
    </div>
    ${b.days?`<div class="cdchip ${urg?'urg':''}">
      <div class="cd-num">${dl}</div>
      <div class="cd-txt"><strong>days remaining</strong><br><span style="font-size:11px">${fmtD(b.start)} → ${fmtD(b.end)} · Daily avg: ${P(dailyAvg)}/day · Projected: ${P(proj)}</span></div>
    </div>`:`<div class="cdchip"><div class="cd-num">∞</div><div class="cd-txt"><strong>No deadline</strong><br><span style="font-size:11px">Started ${fmtD(b.start)} · Daily avg: ${P(dailyAvg)}/day</span></div></div>`}
    <div class="card card-sm" style="margin-bottom:14px">
      <div class="chd" style="margin-bottom:10px"><span class="ctitle">${b.type} ${esc(b.title)}</span><div style="display:flex;gap:6px;align-items:center"><span class="badge ${bp>85?'bd':'ba'}">${bp}% used</span>${isOwn?`<button class="btn btn-xs btn-o" onclick="openEditBudget('${scope}','${bid}')">✏️ Edit</button><button class="btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete Budget','Delete &ldquo;${esc(b.title)}&rdquo; and all its expenses?${b.connected?' Connected funds will be returned to My Accounts.':''} This cannot be undone.',()=>delBudget('${scope}','${bid}'))">🗑️ Delete</button>`:''}</div></div>
      <div style="margin-bottom:8px"><span class="badge ${b.connected?'ba':'bn'}" title="${b.connected?'Deducted from '+(S.accounts.find(a=>a.id===b.acctId)?.name||'My Accounts'):'Not linked to My Accounts'}">${b.connected?'🟢 Connected to My Accounts':'⚪ Independent Funds'}</span></div>
      <div class="pw" style="height:12px"><div class="pf ${bp>85?'pfd':'pfp'}" style="width:${bp}%"></div></div>
      <div class="pmeta"><span>${P(b.spent)} spent</span><span>${P(rem)} left</span></div>
    </div>
    <!-- PIE CHART + SPENDING TREND -->
    <div class="g2" style="margin-bottom:14px">
      <div class="card" style="margin:0">
        <div class="chd"><span class="ctitle">🍩 Spending by Category</span></div>
        ${pieData.length===0?'<div class="empty" style="padding:18px"><p>No expenses yet</p></div>':'<div style="height:190px;position:relative"><canvas id="bPie-'+bid+'"></canvas></div><div style="margin-top:10px" id="bPieLeg-'+bid+'"></div>'}
      </div>
      <div class="card" style="margin:0">
        <div class="chd">
          <span class="ctitle">📉 Spending Trend</span>
          <div style="display:flex;gap:5px;align-items:center">
            <button class="btn btn-xs btn-g" id="trend-bar-${bid}" onclick="setTrendView('${bid}','bar',this)" style="background:var(--pink);color:#fff;border-color:transparent">Bar</button>
            <button class="btn btn-xs btn-g" id="trend-line-${bid}" onclick="setTrendView('${bid}','line',this)">Line</button>
          </div>
        </div>
        <div style="font-size:11px;color:var(--txt3);margin-bottom:10px">Daily spending amounts across this budget cycle. Each bar/point = total spent on that day.</div>
        <div style="height:175px;position:relative"><canvas id="bLine-${bid}"></canvas></div>
        <div style="display:flex;gap:16px;margin-top:8px;font-size:11px;color:var(--txt3);flex-wrap:wrap">
          <span>📊 Days with spending: <strong style="color:var(--txt)">${Object.keys((()=>{const m={};exps.forEach(e=>{m[e.date]=(m[e.date]||0)+e.amt});return m})()).length}</strong></span>
          <span>📈 Highest day: <strong style="color:var(--pink)">${P(Math.max(0,...exps.reduce((m,e)=>{m[e.date]=(m[e.date]||0)+e.amt;return m},{}) && Object.values(exps.reduce((m,e)=>{m[e.date]=(m[e.date]||0)+e.amt;return m},{})).concat([0])))}</strong></span>
        </div>
      </div>
    </div>
    <div class="g2">
      <div class="card" style="margin:0"><div class="chd"><span class="ctitle">💸 Expenses</span>${isOwn?`<button class="btn btn-p btn-sm" onclick="openAddExp(event,'${scope}','${bid}')">+ Add</button>`:'<span style="font-size:11px;color:var(--txt3)">View only</span>'}</div>${expRows}</div>
      <div class="card" style="margin:0"><div class="chd"><span class="ctitle">📦 Installments</span>${isOwn?`<button class="btn btn-o btn-sm" onclick="openAddInst(event,'${uid}','${bid}')">+ Add</button>`:'<span class="badge bn">'+(insts.filter(i=>i.status==='active').length)+' active</span>'}</div>${instRows}</div>
    </div>
    <div style="margin-top:14px">
      ${mkHistoryCard(scope+'-bh-'+bid, (S.budgetHistory||[]).filter(h=>h.srcType==='budget'&&h.srcId===bid))}
    </div>
  `
  renderBudgetHistoryList(scope+'-bh-'+bid)
  // Draw charts
  setTimeout(()=>{
    const cc=CC()
    // Pie
    if(pieData.length>0){
      mkChart('bPie-'+bid,{type:'doughnut',data:{datasets:[{data:pieData.map(([,v])=>v),backgroundColor:pieData.map(([k])=>getCat(k).color),borderWidth:2,borderColor:cc.bg2,hoverOffset:8}]},options:dOpts(cc)})
      const legEl=document.getElementById('bPieLeg-'+bid)
      if(legEl)legEl.innerHTML=pieData.map(([k,v])=>{const c=getCat(k);const p=pct(v,pieTot);return`<div style="display:flex;align-items:center;gap:7px;padding:4px 0;border-bottom:1px solid var(--border)"><span style="width:8px;height:8px;border-radius:50%;background:${c.color};flex-shrink:0"></span><span style="flex:1;font-size:11px">${c.icon} ${esc(c.name)}</span><span style="font-size:10px;color:var(--txt3)">${p}%</span><span style="font-size:11px;font-weight:700">${P(v)}</span></div>`}).join('')
    }
    // Spending trend (bar default, switchable to line)
    const byDate={}; exps.forEach(e=>{byDate[e.date]=(byDate[e.date]||0)+e.amt})
    const dates=Object.keys(byDate).sort()
    // Also fill in zero-spend days within budget range for complete picture
    const startD=new Date(b.start+'T12:00:00'), endD=b.end?new Date(b.end+'T12:00:00'):new Date()
    const allDates=[]; let cur=new Date(startD)
    while(cur<=endD&&allDates.length<31){allDates.push(localDate(cur));cur.setDate(cur.getDate()+1)}
    const trendLabels=allDates.map(d=>d.slice(5)) // MM-DD
    const trendData=allDates.map(d=>byDate[d]||0)
    const canvas=document.getElementById('bLine-'+bid)
    if(canvas){
      const ctx=canvas.getContext('2d'); const g=ctx.createLinearGradient(0,0,0,175); g.addColorStop(0,cc.g1); g.addColorStop(1,cc.g2)
      const trendType=_trendView[bid]||'bar'
      mkChart('bLine-'+bid,{type:trendType,data:{labels:trendLabels,datasets:[{label:'Daily Spend',data:trendData,borderColor:cc.pink,backgroundColor:trendType==='bar'?cc.pink+'cc':g,fill:trendType==='line',tension:.42,borderWidth:trendType==='bar'?0:2.5,borderRadius:trendType==='bar'?5:0,pointRadius:trendType==='line'?3:0,pointBackgroundColor:cc.pink,pointBorderColor:cc.bg2,pointBorderWidth:2,pointHoverRadius:7}]},options:{...bOpts(cc),scales:{...bOpts(cc).scales,x:{...bOpts(cc).scales.x,ticks:{...bOpts(cc).scales.x.ticks,maxTicksLimit:8}}}}})
    }
  },60)
}

// ─── PAST SUMMARIES ───────────────────────────────────────
function renderPastSummaries(scope,uid){
  const past=getPastBudgets(uid)
  const secEl=document.getElementById(scope+'-past')
  const gridEl=document.getElementById(scope+'-past-grid')
  if(!past.length){if(secEl)secEl.style.display='none';return}
  if(secEl)secEl.style.display='block'
  if(!gridEl)return
  gridEl.innerHTML=past.map(b=>{
    const saved=b.xfer||0; const over=b.spent>b.amt; const savePct=b.amt>0?pct(saved,b.amt):0
    const ratePct=pct(b.spent,b.amt)
    let cls='zero',badge='No savings'
    if(over){cls='poor';badge='Overspent ⚠️'}
    else if(saved>=(b.amt*0.15)){cls='good';badge='Great savings 🎉'}
    else if(saved>0){cls='ok';badge='Some savings 👍'}
    // Month label from start date
    let monthLbl=''; try{monthLbl=new Date(b.start+'T12:00:00').toLocaleDateString('en-PH',{month:'long',year:'numeric'})}catch(err){monthLbl=b.start}
    const stmt=saved>0
      ? `${monthLbl}: Saved <strong>${P(saved)}</strong> out of <strong>${P(b.amt)}</strong>`
      : over
        ? `${monthLbl}: Overspent by <strong>${P(b.spent-b.amt)}</strong>`
        : `${monthLbl}: Saved <strong>₱0.00</strong> out of <strong>${P(b.amt)}</strong>`
    return`<div class="pcard ${cls}">
      <span class="pc-badge">${badge}</span>
      <div class="pc-name">${esc(b.title)}</div>
      <div class="pc-stmt">${stmt}</div>
      <div class="pc-save">${saved>0?'+'+P(saved):over?'−'+P(b.spent-b.amt):'₱0.00'}</div>
      <div class="pc-bar-wrap"><div class="pc-bar-fill" style="width:${Math.min(100,ratePct)}%"></div></div>
      <div style="font-size:10px;color:var(--txt3);margin-top:5px">${ratePct}% of ${P(b.amt)} budget spent · ${fmtD(b.start)} → ${fmtD(b.end)}</div>
    </div>`
  }).join('')
}

// ─── SHARED SAVINGS ───────────────────────────────────────
function renderShared(){
  const totSav=S.goals.reduce((a,g)=>a+goalTotal(g),0)
  const totTarget=S.goals.reduce((a,g)=>a+g.target,0)
  const allContribs=S.goals.flatMap(g=>g.contributions)
  const u1T=allContribs.filter(c=>c.uid==='u1').reduce((a,c)=>a+c.amt,0)
  const u2T=allContribs.filter(c=>c.uid==='u2').reduce((a,c)=>a+c.amt,0)

  // Stat cards
  document.getElementById('sh-stats').innerHTML=`
    <div class="sc sg"><div class="sc-ico">🏦</div><div class="sc-lbl">Total Saved</div><div class="sc-val vg">${P(totSav)}</div><span class="sdelta du">↑ growing</span></div>
    <div class="sc sc2"><div class="sc-ico">🎯</div><div class="sc-lbl">Total Target</div><div class="sc-val vc">${P(totTarget)}</div><span class="sdelta dn">${pct(totSav,totTarget)}% achieved</span></div>
    <div class="sc sp"><div class="sc-ico">📊</div><div class="sc-lbl">Active Goals</div><div class="sc-val vp">${S.goals.length}</div><span class="sdelta dn">goals</span></div>
    <div class="sc si"><div class="sc-ico">🔄</div><div class="sc-lbl">Auto-Transfers</div><div class="sc-val vi">${P(allContribs.filter(c=>c.source==='auto'||c.source==='auto_transfer').reduce((a,c)=>a+c.amt,0))}</div><span class="sdelta du">from budgets</span></div>
  `
  // Goals list
  const goalsEl=document.getElementById('sh-goals-list')
  goalsEl.innerHTML=S.goals.map(g=>{
    const cur=goalTotal(g); const p=pct(cur,g.target); const over=p>=100
    return`<div class="goal-card">
      <div class="goal-hd">
        <div style="display:flex;align-items:center;gap:10px">
          <div class="goal-icon" style="background:${g.color}22;border:1.5px solid ${g.color}44">${g.icon}</div>
          <div><div class="goal-title">${esc(g.title)}</div><div class="goal-sub">${g.contributions.length} contributions</div></div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div class="goal-pct-lbl" style="color:${g.color}">${p}%</div>
          <div style="font-size:11px;color:var(--txt3)">${over?'🎉 Goal reached!':P(g.target-cur)+' to go'}</div>
        </div>
      </div>
      <div class="pw" style="height:10px"><div class="pf" style="width:${p}%;background:linear-gradient(90deg,${g.color}88,${g.color})"></div></div>
      <div class="pmeta"><span>${P(cur)} saved</span><span>Goal: ${P(g.target)}</span></div>
      <div style="margin-top:8px"><span class="badge ${g.connected?'ba':'bn'}">${g.connected?'🟢 Connected to My Accounts':'⚪ Independent Funds'}</span></div>
      <div style="display:flex;gap:6px;margin-top:12px;flex-wrap:wrap">
        <button class="btn btn-sm" style="background:${g.color};color:#fff;border-color:transparent" onclick="openAddSavToGoal(event,'${g.id}')">+ Deposit</button>
        <button class="btn btn-xs btn-g" onclick="openEditGoal(event,'${g.id}')">✏️ Edit</button>
        <button class="btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete Goal','Delete &ldquo;${esc(g.title)}&rdquo;? Contributions will also be removed.',()=>delGoal('${g.id}'))">🗑️</button>
      </div>
    </div>`
  }).join('')+'<button class="btn btn-p" style="width:100%;margin-top:4px" onclick="openModal(\'m-newGoal\');CP(event)">+ Add New Goal</button>'

  // Pie of goals distribution
  const cc=CC()
  mkChart('shPie',{type:'doughnut',data:{datasets:[{data:S.goals.map(g=>goalTotal(g)),backgroundColor:S.goals.map(g=>g.color+'cc'),borderWidth:2,borderColor:cc.bg2,hoverOffset:8}],labels:S.goals.map(g=>g.title)},options:{...dOpts(cc),plugins:{...dOpts(cc).plugins,legend:{display:true,position:'right',labels:{color:cc.txt2,font:{family:'DM Sans',size:11},usePointStyle:true,boxWidth:10,padding:10}},tooltip:{backgroundColor:cc.bg2,titleColor:cc.txt,bodyColor:cc.txt2,borderColor:cc.border,borderWidth:1.5,cornerRadius:12,callbacks:{label:ctx=>`${P(ctx.parsed)} (${pct(ctx.parsed,totSav)}%)`}}}}})

  // Contribution split
  document.getElementById('shContrib').innerHTML=`<div style="margin-top:10px;padding-top:10px;border-top:1.5px solid var(--border)"><div style="font-size:12px;font-weight:700;margin-bottom:10px">Contribution Split</div>`+
    [{uid:'u1',name:USERS.u1.name,av:USERS.u1.avatar,total:u1T,pf:'pfp'},{uid:'u2',name:USERS.u2.name,av:USERS.u2.avatar,total:u2T,pf:'pft'}].map(r=>`<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><span style="font-size:20px">${r.av}</span><div style="flex:1"><div style="font-size:12px;font-weight:600">${esc(r.name)}</div><div class="pw" style="margin-top:4px"><div class="pf ${r.pf}" style="width:${pct(r.total,totSav)}%"></div></div></div><div style="font-size:13px;font-weight:700">${P(r.total)}</div></div>`).join('')+'</div>'

  // Transaction history
  document.getElementById('sh-cnt').textContent=allContribs.length+' entries'
  document.getElementById('sh-txns').innerHTML=allContribs.slice().sort((a,b)=>new Date(b.date)-new Date(a.date)).map(c=>{
    const isAuto=c.source==='auto'||c.source==='auto_transfer'; const u=USERS[c.uid]||{};const g=S.goals.find(g=>g.contributions.find(x=>x.id===c.id))
    return`<div class="row"><div class="rico" style="background:${isAuto?'var(--teal-bg)':'var(--coin-bg)'}">${isAuto?'🔄':'💸'}</div><div class="rinfo"><div class="rname">${isAuto?'Auto-transfer':'Manual deposit'} — ${esc(u.name||'')} → ${g?esc(g.title):''}</div><div class="rsub">${fmtD(c.date)}${c.note?' · '+esc(c.note):''} <span class="badge ${isAuto?'bi':'bg'}" style="font-size:9px">${isAuto?'auto':'manual'}</span>${c.acctId?` <span class="badge ba" style="font-size:9px">🔗 ${esc((S.accounts||[]).find(a=>a.id===c.acctId)?.name||'account')}</span>`:''}</div></div><div class="rright"><div class="ramt" style="color:var(--teal)">+${P(c.amt)}</div><div class="racts"><button class="btn-ico btn btn-xs" onclick="openEditSav(event,'${c.id}')">✏️</button><button class="btn-ico btn btn-xs btn-d" onclick="delConfirm('🗑️ Remove','Remove +${P(c.amt)} contribution?',()=>delSav('${c.id}'))">🗑️</button></div></div></div>`
  }).join('')

  // Past budget transfers as summaries
  const allPast=[...getPastBudgets('u1'),...getPastBudgets('u2')].filter(b=>(b.xfer||0)>0)
  const shPastEl=document.getElementById('sh-past'), shPastGrid=document.getElementById('sh-past-grid')
  if(allPast.length>0){if(shPastEl)shPastEl.style.display='block';if(shPastGrid)shPastGrid.innerHTML=allPast.map(b=>{const saved=b.xfer||0;const user=USERS[b.uid]||{};return`<div class="pcard good"><span class="pc-badge">🔄 Auto-transfer</span><div class="pc-name">${esc(b.title)} — ${esc(user.name||'')}</div><div class="pc-stmt">${new Date(b.start+'T12:00:00').toLocaleDateString('en-PH',{month:'long',year:'numeric'})}: <strong>+${P(saved)}</strong> transferred from budget</div><div class="pc-save">+${P(saved)}</div><div style="font-size:10px;color:var(--txt3);margin-top:5px">${fmtD(b.start)} → ${fmtD(b.end)}</div></div>`}).join('')}
  else{if(shPastEl)shPastEl.style.display='none'}
}

// ─── REPORTS ─────────────────────────────────────────────
function buildRepOptions(){
  const selA=document.getElementById('repA'),selB=document.getElementById('repB')
  if(!selA||!selB)return
  const all=[...getAllBudgets('u1'),...getAllBudgets('u2')]
  const opts=all.map(b=>`<option value="${b.id}">${USERS[b.uid]?.name} · ${esc(b.title)} (${fmtD(b.start)})</option>`).join('')
  const pa=selA.value,pb=selB.value; selA.innerHTML=opts; selB.innerHTML=opts
  if(all.find(b=>b.id===pa))selA.value=pa; if(all.find(b=>b.id===pb)&&pb!==selA.value)selB.value=pb; else if(all.length>1)selB.value=all[1].id
}

function renderReports(){
  buildRepOptions()
  const bidA=document.getElementById('repA')?.value, bidB=document.getElementById('repB')?.value
  const bA=getBudget(bidA),bB=getBudget(bidB); if(!bA)return
  const exA=budgetExps(bidA),exB=bB?budgetExps(bidB):[],tA=exA.reduce((a,e)=>a+e.amt,0),tB=exB.reduce((a,e)=>a+e.amt,0)
  const diff=tB>0?Math.round(((tA-tB)/tB)*100):null

  // Insights
  const ins=[]
  if(diff!==null){if(diff>10)ins.push({t:'dd',icon:'⚠️',head:`Spending up ${diff}% vs "${bB.title}"`,body:`${P(tA)} vs ${P(tB)}`});else if(diff<-5)ins.push({t:'du',icon:'🎉',head:`Spending down ${Math.abs(diff)}% — great job!`,body:`${P(tA)} vs ${P(tB)}`});else ins.push({t:'dn',icon:'📊',head:`Spending roughly stable (${diff}% diff)`,body:'Consistency is good for long-term budgeting.'})}
  const bigCatEntry=Object.entries(exA.reduce((a,e)=>{a[e.catId]=(a[e.catId]||0)+e.amt;return a},{})).sort((a,b)=>b[1]-a[1])[0]
  if(bigCatEntry){const bc=getCat(bigCatEntry[0]);ins.push({t:'dn',icon:'🏷️',head:`${bc.icon} ${bc.name} is your top category`,body:`${P(bigCatEntry[1])} (${pct(bigCatEntry[1],tA)}% of total expenses)`})}
  if(bA.xfer>0)ins.push({t:'du',icon:'💰',head:`${P(bA.xfer)} auto-transferred to savings from this budget`,body:'Keep maintaining a surplus to hit savings goals faster.'})
  document.getElementById('rep-insights').innerHTML=ins.map(i=>{const col=i.t==='du'?'var(--teal)':i.t==='dd'?'var(--danger)':'var(--txt3)';return`<div style="display:flex;gap:10px;padding:12px 14px;border-radius:11px;border:1.5px solid ${col}44;background:${col}0d;margin-bottom:10px"><span style="font-size:18px">${i.icon}</span><div><div style="font-size:13px;font-weight:700;color:${col}">${i.head}</div><div style="font-size:12px;color:var(--txt2);margin-top:2px">${i.body}</div></div></div>`}).join('')

  const cc=CC()
  // Bar comparison
  const cats=[...new Set([...exA,...exB].map(e=>getCat(e.catId)))]; const catA=cats.map(c=>exA.filter(e=>getCat(e.catId).id===c.id).reduce((a,e)=>a+e.amt,0)); const catB=cats.map(c=>exB.filter(e=>getCat(e.catId).id===c.id).reduce((a,e)=>a+e.amt,0))
  const bo=bOpts(cc)
  mkChart('repBar',{type:'bar',data:{labels:cats.map(c=>`${c.icon} ${c.name}`),datasets:[{label:esc(bA.title),data:catA,backgroundColor:cc.pink+'cc',borderRadius:7,borderSkipped:false},{label:bB?esc(bB.title):'—',data:catB,backgroundColor:cc.teal+'88',borderRadius:7,borderSkipped:false}]},options:{...bo,plugins:{...bo.plugins,legend:{display:true,position:'top',align:'end',labels:{color:cc.txt2,font:{family:'DM Sans',size:11},usePointStyle:true,boxWidth:9}}}}})
  // Pie for budget A
  const pieD=cats.map((c,i)=>({c,amt:catA[i]})).filter(x=>x.amt>0)
  mkChart('repPie',{type:'doughnut',data:{labels:pieD.map(x=>`${x.c.icon} ${x.c.name}`),datasets:[{data:pieD.map(x=>x.amt),backgroundColor:pieD.map(x=>x.c.color+'cc'),borderWidth:2,borderColor:cc.bg2,hoverOffset:8}]},options:{...dOpts(cc),plugins:{...dOpts(cc).plugins,legend:{display:true,position:'right',labels:{color:cc.txt2,font:{family:'DM Sans',size:11},usePointStyle:true,boxWidth:10,padding:8}}}}})

  // Budget history table
  const allB=[...getAllBudgets('u1'),...getAllBudgets('u2')]
  document.getElementById('rep-btable').innerHTML=`<div class="tbl-scroll"><table><thead><tr><th>Budget</th><th>User</th><th>Amt</th><th>Spent</th><th>Saved</th><th>%</th><th>Status</th></tr></thead><tbody>${allB.map(b=>`<tr><td><strong>${esc(b.title)}</strong><br><span style="font-size:10px;color:var(--txt3)">${fmtD(b.start)}</span></td><td style="white-space:nowrap">${USERS[b.uid]?.avatar} ${USERS[b.uid]?.name}</td><td style="white-space:nowrap">${P(b.amt)}</td><td style="color:var(--pink);font-weight:700;white-space:nowrap">${P(b.spent)}</td><td style="color:var(--teal);font-weight:700;white-space:nowrap">${(b.xfer||0)>0?'+'+P(b.xfer||0):'—'}</td><td><div style="display:flex;align-items:center;gap:4px"><div class="pw" style="width:44px;display:inline-block;flex-shrink:0"><div class="pf ${pct(b.spent,b.amt)>90?'pfd':'pfp'}" style="width:${pct(b.spent,b.amt)}%"></div></div><span style="font-size:11px;white-space:nowrap">${pct(b.spent,b.amt)}%</span></div></td><td><span class="badge ${b.status==='active'?'ba':b.status==='auto-transferred'?'bi':'bg'}" style="white-space:nowrap">${b.status}</span></td></tr>`).join('')}</tbody></table></div>`

  // History log
  renderHist()
  // Installment log
  renderIPLog()
}

// ─── HISTORY (integrated into Reports) ────────────────────
let _hp=0,_ipp=0
function clearHF(){document.getElementById('hf-user').value='all';document.getElementById('hf-cat').value='all';document.getElementById('hf-type').value='all';document.getElementById('hf-q').value='';_hp=0;renderHist()}
function renderHist(){
  // Populate cat filter
  const cSel=document.getElementById('hf-cat')
  if(cSel&&cSel.options.length<=1)S.cats.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=`${c.icon} ${c.name}`;cSel.appendChild(o)})
  const fu=document.getElementById('hf-user')?.value||'all'
  const fc=document.getElementById('hf-cat')?.value||'all'
  const ft=document.getElementById('hf-type')?.value||'all'
  const fq=(document.getElementById('hf-q')?.value||'').toLowerCase()
  let items=[]
  if(ft==='all'||ft==='expense')allExps().forEach(e=>{if(fu!=='all'&&e.uid!==fu)return;if(fc!=='all'&&e.catId!==fc)return;if(fq&&!e.desc.toLowerCase().includes(fq))return;const cat=getCat(e.catId);items.push({ico:cat.icon,nm:e.desc,sub:`${fmtD(e.date)} · ${cat.name} · ${USERS[e.uid]?.name} · ${PM_LABELS[e.pm]||e.pm}`,amt:e.amt,col:'var(--pink)',sign:'−',dt:e.date})})
  if(ft==='all'||ft==='savings')S.goals.flatMap(g=>g.contributions.map(c=>({...c,gTitle:g.title}))).forEach(c=>{if(fu!=='all'&&c.uid!==fu)return;if(fq&&!(c.note||'').toLowerCase().includes(fq))return;items.push({ico:c.source==='auto'?'🔄':'💸',nm:(c.source==='auto'?'Auto-transfer':'Manual deposit')+` — ${USERS[c.uid]?.name} → ${c.gTitle}`,sub:`${fmtD(c.date)}${c.note?' · '+c.note:''}`,amt:c.amt,col:'var(--teal)',sign:'+',dt:c.date})})
  if(ft==='all'||ft==='install')S.instPays.forEach(ip=>{if(fu!=='all'&&ip.uid!==fu)return;const inst=allInsts().find(i=>i.id===ip.iid);const nm=inst?inst.name:ip.iid;if(fq&&!nm.toLowerCase().includes(fq))return;items.push({ico:'📦',nm:`Installment: ${esc(nm)}`,sub:`${fmtD(ip.date)} · ${ip.uname} · ${PM_LABELS[ip.pm]||ip.pm}`,amt:ip.amt,col:'var(--purple)',sign:'−',dt:ip.date})})
  items.sort((a,b)=>new Date(b.dt)-new Date(a.dt))
  const PAGE=10,tp=Math.ceil(items.length/PAGE);_hp=Math.min(_hp,Math.max(0,tp-1))
  const slice=items.slice(_hp*PAGE,(_hp+1)*PAGE)
  const logEl=document.getElementById('hist-log')
  if(logEl)logEl.innerHTML=slice.length===0?'<div class="empty" style="padding:20px"><div class="empty-ico">🗂️</div><p>No items match your filters</p></div>':slice.map(item=>`<div class="row"><div class="rico" style="background:${item.col}22">${item.ico}</div><div class="rinfo"><div class="rname">${item.nm}</div><div class="rsub">${item.sub}</div></div><div class="rright"><div class="ramt" style="color:${item.col}">${item.sign}${P(item.amt)}</div></div></div>`).join('')
  const paEl=document.getElementById('hist-pagi')
  if(paEl)paEl.innerHTML=tp<=1?'':`<button class="btn btn-sm btn-g" onclick="_hp=${_hp-1};renderHist()" ${_hp===0?'disabled':''}>‹ Prev</button><span>Page ${_hp+1}/${tp}</span><button class="btn btn-sm btn-g" onclick="_hp=${_hp+1};renderHist()" ${_hp>=tp-1?'disabled':''}>Next ›</button>`
}
function renderIPLog(){
  const all=S.instPays.slice().sort((a,b)=>new Date(b.date)-new Date(a.date))
  const PAGE=8,tp=Math.ceil(all.length/PAGE);_ipp=Math.min(_ipp,Math.max(0,tp-1))
  const slice=all.slice(_ipp*PAGE,(_ipp+1)*PAGE)
  const instNm=id=>allInsts().find(i=>i.id===id)?.name||id
  const el=document.getElementById('rep-iplog')
  if(el)el.innerHTML=`<div class="tbl-scroll"><table><thead><tr><th>Installment</th><th>Amount</th><th>Date</th><th>Payer</th><th>Method</th><th>Auto-Exp</th></tr></thead><tbody>${slice.map(ip=>`<tr><td><strong style="white-space:nowrap">${esc(instNm(ip.iid))}</strong></td><td style="font-weight:700;color:var(--purple);white-space:nowrap">${P(ip.amt)}</td><td style="white-space:nowrap">${fmtD(ip.date)}</td><td style="white-space:nowrap">${ip.uname}</td><td style="white-space:nowrap">${PM_LABELS[ip.pm]||ip.pm||'—'}</td><td><span class="badge ${ip.autoExp?'ba':'bn'}">${ip.autoExp?'Yes':'No'}</span></td></tr>`).join('')}</tbody></table></div>`
  const pa=document.getElementById('rep-ipagi')
  if(pa)pa.innerHTML=tp<=1?'':`<button class="btn btn-sm btn-g" onclick="_ipp=${_ipp-1};renderIPLog()" ${_ipp===0?'disabled':''}>‹ Prev</button><span>Page ${_ipp+1}/${tp}</span><button class="btn btn-sm btn-g" onclick="_ipp=${_ipp+1};renderIPLog()" ${_ipp>=tp-1?'disabled':''}>Next ›</button>`
}

// ─── CATEGORIES ───────────────────────────────────────────
function renderCats(){
  const aExps=allExps()
  document.getElementById('cat-list').innerHTML=S.cats.map(c=>{const cnt=aExps.filter(e=>e.catId===c.id).length;return`<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1.5px solid var(--border)"><div style="width:32px;height:32px;border-radius:9px;background:${c.color}22;border:1.5px solid ${c.color}44;display:flex;align-items:center;justify-content:center;font-size:16px">${c.icon}</div><div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(c.name)}</div><div style="font-size:11px;color:var(--txt3)">${cnt} expense${cnt!==1?'s':''}</div></div><button class="btn-ico btn btn-xs" onclick="openEditCat(event,'${c.id}')">✏️</button><button class="btn-ico btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete Category','Expenses in &ldquo;${esc(c.name)}&rdquo; will move to Other.',()=>delCat('${c.id}'))">🗑️</button></div>`}).join('')
  const cc=CC()
  const catD=S.cats.map(c=>({c,amt:aExps.filter(e=>getCat(e.catId).id===c.id).reduce((a,e)=>a+e.amt,0)})).filter(x=>x.amt>0)
  mkChart('catPie',{type:'doughnut',data:{labels:catD.map(x=>`${x.c.icon} ${x.c.name}`),datasets:[{data:catD.map(x=>x.amt),backgroundColor:catD.map(x=>x.c.color+'dd'),borderWidth:2,borderColor:cc.bg2,hoverOffset:10}]},options:{responsive:true,maintainAspectRatio:false,cutout:'55%',animation:{duration:700},plugins:{legend:{display:true,position:'right',labels:{color:cc.txt2,font:{family:'DM Sans',size:11},usePointStyle:true,boxWidth:10,padding:12}},tooltip:{backgroundColor:cc.bg2,titleColor:cc.txt,bodyColor:cc.txt2,borderColor:cc.border,borderWidth:1.5,cornerRadius:12}}}})
}

// ─── TODO ─────────────────────────────────────────────────
let _calDate=new Date()
const TODO_CAT_ICONS={finance:'💰',personal:'👤',couple:'💑',work:'💼',health:'💊',other:'✨'}
const DAYS_ORDER=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const SCHED_TYPE={class:'class',lab:'lab',study:'study'}

function setTodoUser(mode,el){
  S._todoUser=mode
  document.querySelectorAll('.tut[id^="tut-"]').forEach(b=>b.classList.remove('active'))
  if(el)el.classList.add('active')
  const tu=mode==='mine'?AU:(AU==='u1'?'u2':'u1')
  document.getElementById('todo-list-title').textContent=mode==='mine'?`📝 ${USERS[AU].name}'s Tasks`:`📝 ${USERS[tu].name}'s Tasks`
  renderTodo()
}
function setSchedUser(mode,el){
  S._schedUser=mode
  document.querySelectorAll('[id^="schedtab-"]').forEach(b=>{b.style.background='';b.style.color='';b.style.borderColor=''})
  if(el){el.style.background='var(--pink)';el.style.color='#fff';el.style.borderColor='transparent'}
  renderSched()
}

function renderTodo(){
  const tu=S._todoUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const filter=S._todoFilter||'all'
  let items=S.todos.filter(t=>t.uid===tu)
  if(filter==='pending')items=items.filter(t=>!t.done)
  if(filter==='done')items=items.filter(t=>t.done)
  const allU=S.todos.filter(t=>t.uid===tu)
  document.getElementById('td-pending-ct').textContent=allU.filter(t=>!t.done).length
  document.getElementById('td-done-ct').textContent=allU.filter(t=>t.done).length
  const now=new Date();now.setHours(0,0,0,0)
  document.getElementById('todo-list').innerHTML=items.length===0
    ?'<div class="empty" style="padding:18px"><div class="empty-ico">✅</div><p>No tasks here</p></div>'
    :items.map(t=>{
      const due=t.due?new Date(t.due+'T12:00:00'):null;const overdue=due&&due<now&&!t.done
      const priCls=t.pri==='high'?'pri-high':t.pri==='mid'?'pri-mid':'pri-low'
      const priLbl=t.pri==='high'?'🔴 High':t.pri==='mid'?'🟡 Medium':'🟢 Low'
      return`<div class="todo-item ${t.done?'done':''}">
        <div class="todo-cb ${t.done?'checked':''}" onclick="toggleTodo('${t.id}')"></div>
        <div class="todo-text">
          <div class="todo-title">${TODO_CAT_ICONS[t.cat]||'✨'} ${esc(t.title)} <span class="todo-priority ${priCls}">${priLbl}</span></div>
          ${t.due?`<div class="todo-due ${overdue?'overdue':''}">📅 ${fmtD(t.due)}${overdue?' · Overdue!':''}</div>`:''}
          ${t.notes?`<div style="font-size:11px;color:var(--txt3);margin-top:2px">${esc(t.notes)}</div>`:''}
        </div>
        <div class="racts">
          <button class="btn-ico btn btn-xs" onclick="openEditTodo(event,'${t.id}')">✏️</button>
          <button class="btn-ico btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete Task','Remove task &ldquo;${esc(t.title)}&rdquo;?',()=>delTodo('${t.id}'))">🗑️</button>
        </div>
      </div>`
    }).join('')
  renderSched()
  renderCal()
}

function renderSched(){
  const su=S._schedUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const sched=(S.schedule[su]||[])
  const byDay={}; DAYS_ORDER.forEach(d=>byDay[d]=[])
  sched.forEach(e=>{if(byDay[e.day])byDay[e.day].push(e)})
  byDay['Saturday']=byDay['Saturday']||[]; byDay['Sunday']=byDay['Sunday']||[]
  const todayName=new Date().toLocaleDateString('en-US',{weekday:'long'})
  const el=document.getElementById('sched-body'); if(!el)return
  el.innerHTML=DAYS_ORDER.filter(d=>byDay[d].length>0).map(d=>{
    const isToday=d===todayName
    return`<div class="sched-day-block">
      <div class="sched-day-label"><span class="day-dot" style="${isToday?'background:var(--pink)':'background:var(--txt3)'}"></span>${d}${isToday?' <span style="font-size:10px;color:var(--pink);font-weight:800">TODAY</span>':''}</div>
      ${byDay[d].sort((a,b)=>a.start.localeCompare(b.start)).map(e=>`
        <div class="sched-item" style="${isToday?'border-color:var(--pink-mid);background:var(--pink-l)':''}">
          <div class="sched-time">⏰ ${e.start} – ${e.end}</div>
          <div style="flex:1"><div class="sched-label">${esc(e.label)}</div>${e.room?`<div class="sched-room">📍 ${esc(e.room)}</div>`:''}</div>
          <span class="sched-type stype-${e.type||'class'}">${e.type==='lab'?'🔬 Lab':e.type==='study'?'📖 Study':'📚 Class'}</span>
          <div class="racts">
            <button class="btn-ico btn btn-xs" onclick="openEditSched(event,'${su}','${e.id}')">✏️</button>
            <button class="btn-ico btn btn-xs btn-d" onclick="delConfirm('🗑️ Delete','Remove &ldquo;${esc(e.label)}&rdquo;?',()=>delSched('${su}','${e.id}'))">🗑️</button>
          </div>
        </div>`).join('')}
    </div>`
  }).join('')||(sched.length===0?'<div class="empty" style="padding:18px"><div class="empty-ico">📅</div><p>No schedule entries yet. Add your classes!</p></div>':'')
}

function filterTodo(f,btn){
  S._todoFilter=f
  document.querySelectorAll('#tf-all,#tf-pending,#tf-done').forEach(b=>{b.style.background='';b.style.color='';b.style.borderColor=''})
  if(btn){btn.style.background='var(--pink)';btn.style.color='#fff';btn.style.borderColor='transparent'}
  renderTodo()
}

async function toggleTodo(id){
  const t=S.todos.find(x=>x.id===id);if(!t)return
  t.done=!t.done
  if(SB_READY&&AU_SB_ID)await sbUpdateTodo(id,{is_done:t.done,done_at:t.done?new Date().toISOString():null})
  renderTodo();toast(t.done?'Task completed! 🎉':'Task reopened 🔄')
}

// ─── CALENDAR ─────────────────────────────────────────────
function navCal(dir){_calDate=new Date(_calDate.getFullYear(),_calDate.getMonth()+dir,1);renderCal()}
function renderCal(){
  const y=_calDate.getFullYear(),m=_calDate.getMonth()
  document.getElementById('cal-month-lbl').textContent=_calDate.toLocaleDateString('en-PH',{month:'long',year:'numeric'})
  const days=['Su','Mo','Tu','We','Th','Fr','Sa']
  document.getElementById('cal-hd').innerHTML=days.map(d=>`<div class="cal-day-hd">${d}</div>`).join('')
  const first=new Date(y,m,1).getDay(),last=new Date(y,m+1,0).getDate()
  const todayStr=tod()
  const tu=S._todoUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const taskDates=S.todos.filter(t=>t.uid===tu&&!t.done).map(t=>t.due).filter(Boolean)
  const cells=[]
  for(let i=0;i<first;i++)cells.push(`<div class="cal-day other-month"></div>`)
  for(let d=1;d<=last;d++){
    const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
    const isToday=ds===todayStr,hasTask=taskDates.includes(ds)
    cells.push(`<div class="cal-day ${isToday?'today':''} ${hasTask?'has-task':''}" onclick="calDayClick('${ds}',this)">${d}</div>`)
  }
  document.getElementById('cal-body').innerHTML=cells.join('')
}
function calDayClick(ds,el){
  document.querySelectorAll('.cal-day.selected').forEach(x=>{x.classList.remove('selected');x.style.outline=''})
  el.classList.add('selected');el.style.outline='2px solid var(--pink)'
  const tu=S._todoUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const tasks=S.todos.filter(t=>t.due===ds&&t.uid===tu)
  const taskEl=document.getElementById('cal-day-tasks');if(!taskEl)return
  taskEl.innerHTML=tasks.length===0?`<div style="font-size:12px;color:var(--txt3)">No tasks for ${fmtD(ds)}</div>`
    :`<div style="font-size:12px;font-weight:700;margin-bottom:6px">Tasks for ${fmtD(ds)}</div>`+tasks.map(t=>`<div style="font-size:12px;padding:4px 0;border-bottom:1px solid var(--border);display:flex;gap:6px;align-items:center"><span>${t.done?'✅':'⭕'}</span><span style="${t.done?'text-decoration:line-through;color:var(--txt3)':''}">${esc(t.title)}</span></div>`).join('')
}

// ─── WISHLIST ──────────────────────────────────────────────
function setWishUser(mode,el){
  S._wishUser=mode
  document.querySelectorAll('.tut[id^="wt-"]').forEach(b=>b.classList.remove('active'))
  if(el)el.classList.add('active')
  renderWishlist()
}

function renderWishlist(){
  const wu=S._wishUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const items=S.wishlist[wu]||[]
  const isOwn=wu===AU
  // Stats
  const total=items.reduce((a,w)=>a+w.price,0)
  const saving=items.filter(w=>w.status==='saving')
  const done=items.filter(w=>w.status==='completed')
  const statsEl=document.getElementById('wish-stats')
  if(statsEl)statsEl.innerHTML=`
    <div class="sc sp" style="margin:0"><div class="sc-ico">🛍️</div><div class="sc-lbl">Total Items</div><div class="sc-val vp">${items.length}</div><span class="sdelta dn">${done.length} completed</span></div>
    <div class="sc sc2" style="margin:0"><div class="sc-ico">💰</div><div class="sc-lbl">Total Value</div><div class="sc-val vc">${P(total)}</div><span class="sdelta dn">all items</span></div>
    <div class="sc sg" style="margin:0"><div class="sc-ico">💾</div><div class="sc-lbl">Currently Saving</div><div class="sc-val vg">${saving.length}</div><span class="sdelta dn">${P(saving.reduce((a,w)=>a+w.price,0))} value</span></div>
  `
  // List
  const listEl=document.getElementById('wish-list')
  if(!listEl)return
  if(items.length===0){listEl.innerHTML='<div class="empty"><div class="empty-ico">🛍️</div><div class="empty-t">Wishlist is empty</div><p>Add items you want to buy or save for!</p></div>';return}
  // Group by status
  const groups={saving:items.filter(w=>w.status==='saving'),planned:items.filter(w=>w.status==='planned'),completed:items.filter(w=>w.status==='completed')}
  const statusLabel={saving:'💰 Currently Saving',planned:'📋 Planned',completed:'✅ Completed'}
  listEl.innerHTML=Object.entries(groups).filter(([,arr])=>arr.length>0).map(([status,arr])=>`
    <div style="margin-bottom:18px">
      <div style="font-size:11px;font-weight:800;color:var(--txt3);text-transform:uppercase;letter-spacing:.07em;margin-bottom:8px">${statusLabel[status]}</div>
      ${arr.map(w=>`
        <div class="wcard ${w.status}">
          <div class="wcard-top">
            <div>
              <span class="ws-badge ws-${w.status}">${w.status==='saving'?'💰 Saving':w.status==='completed'?'✅ Done':'📋 Planned'}</span>
              <div class="wcard-name" style="margin-top:6px">${esc(w.name)}</div>
              ${w.notes?`<div class="wcard-notes">${esc(w.notes)}</div>`:''}
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div class="wcard-price">${P(w.price)}</div>
              ${isOwn?`<div style="display:flex;gap:4px;margin-top:8px;justify-content:flex-end">
                <button class="btn btn-xs btn-g" onclick="editWish(event,'${wu}','${w.id}')">✏️</button>
                <button class="btn btn-xs btn-d" onclick="delConfirm('🗑️ Remove Item','Remove &ldquo;${esc(w.name)}&rdquo; from wishlist?',()=>delWish('${wu}','${w.id}'))">🗑️</button>
                ${w.status!=='completed'?`<button class="btn btn-xs btn-g" onclick="markWishDone('${wu}','${w.id}')" title="Mark completed">✅</button>`:''}
              </div>`:''}
            </div>
          </div>
        </div>`).join('')}
    </div>`).join('')
}

async function saveWish(e){
  CP(e)
  const eid=document.getElementById('wish-eid').value
  const wu=S._wishUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const sbUserId=wu==='u1'?AU_SB_ID:AU_PARTNER_ID
  const name=document.getElementById('wish-name').value.trim()
  const price=parseFloat(document.getElementById('wish-price').value)||0
  const notes=document.getElementById('wish-notes').value.trim()
  const status=document.getElementById('wish-status').value
  if(!name){showErr('wish-err','Enter an item name');return}
  if(!S.wishlist[wu])S.wishlist[wu]=[]
  if(eid){
    if(SB_READY&&sbUserId)await sbUpdateWishItem(eid,{item_name:name,target_price:price,notes,status})
    const idx=S.wishlist[wu].findIndex(w=>w.id===eid)
    if(idx>-1)S.wishlist[wu][idx]={...S.wishlist[wu][idx],name,price,notes,status}
    toast('Wishlist item updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&sbUserId){
      const saved=await sbCreateWishItem({user_id:sbUserId,item_name:name,target_price:price,notes,status,url:''})
      if(saved)newId=saved.id; else{showErr('wish-err','Failed to save');return}
    }
    S.wishlist[wu].unshift({id:newId,uid:wu,name,price,notes,status,url:''})
    toast(`"${name}" added to wishlist! 🛍️`)
  }
  cm('m-addWish');renderWishlist()
}

function editWish(e,wu,wid){
  CP(e)
  const w=(S.wishlist[wu]||[]).find(x=>x.id===wid);if(!w)return
  document.getElementById('wish-eid').value=wid
  document.getElementById('wish-name').value=w.name
  document.getElementById('wish-price').value=w.price
  document.getElementById('wish-notes').value=w.notes||''
  document.getElementById('wish-status').value=w.status
  document.getElementById('wish-mtitle').textContent='✏️ Edit Wishlist Item'
  document.getElementById('wish-err').style.display='none'
  document.getElementById('m-addWish').style.display='flex'
}

async function delWish(wu,wid){
  if(SB_READY&&AU_SB_ID)await sbDeleteWishItem(wid)
  S.wishlist[wu]=(S.wishlist[wu]||[]).filter(w=>w.id!==wid)
  toast('Item removed 🗑️');renderWishlist()
}

async function markWishDone(wu,wid){
  const w=(S.wishlist[wu]||[]).find(x=>x.id===wid);if(!w)return
  if(SB_READY&&AU_SB_ID)await sbUpdateWishItem(wid,{status:'completed'})
  w.status='completed';toast(`"${w.name}" marked as completed! 🎉`);renderWishlist()
}

// ─── SCHEDULE ──────────────────────────────────────────────
async function saveSched(e){
  CP(e)
  const eid=document.getElementById('sched-eid').value
  const su=S._schedUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const sbUserId=su==='u1'?AU_SB_ID:AU_PARTNER_ID
  const label=document.getElementById('sched-label').value.trim()
  const day=document.getElementById('sched-day').value
  const start=document.getElementById('sched-start').value
  const end=document.getElementById('sched-end').value
  const room=document.getElementById('sched-room').value.trim()
  const type=document.getElementById('sched-type').value
  const custType=type==='other'?(document.getElementById('sched-custtype')?.value?.trim()||''): ''
  if(!label||!day||!start||!end){showErr('sched-err','Fill all required fields');return}
  if(!S.schedule[su])S.schedule[su]=[]
  if(eid){
    if(SB_READY&&sbUserId)await _sb.from('schedules').update({label,day_of_week:day,start_time:start,end_time:end,location:room,sched_type:type,custom_type:custType}).eq('id',eid)
    const idx=S.schedule[su].findIndex(s=>s.id===eid)
    if(idx>-1)S.schedule[su][idx]={...S.schedule[su][idx],label,day,start,end,room,type,custType}
    toast('Class updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&sbUserId){
      const saved=await sbCreateScheduleEntry({user_id:sbUserId,label,day_of_week:day,start_time:start,end_time:end,location:room,sched_type:type,custom_type:custType})
      if(saved) newId=saved.id
      else toast('Schedule saved locally — Supabase sync failed','⚠️')
    }
    S.schedule[su].push({id:newId,uid:su,label,day,start,end,room,type,custType})
    toast(`"${label}" added to schedule! 📅`)
  }
  cm('m-addSched');renderSched()
}

function openEditSched(e,su,sid){
  CP(e)
  const s=(S.schedule[su]||[]).find(x=>x.id===sid);if(!s)return
  document.getElementById('sched-eid').value=sid
  document.getElementById('sched-label').value=s.label
  document.getElementById('sched-day').value=s.day
  document.getElementById('sched-start').value=s.start
  document.getElementById('sched-end').value=s.end
  document.getElementById('sched-room').value=s.room||''
  document.getElementById('sched-type').value=s.type||'class'
  document.getElementById('sched-mtitle').textContent='✏️ Edit Class'
  document.getElementById('sched-err').style.display='none'
  document.getElementById('m-addSched').style.display='flex'
}

async function delSched(su,sid){
  if(SB_READY&&AU_SB_ID)await sbDeleteScheduleEntry(sid)
  S.schedule[su]=(S.schedule[su]||[]).filter(s=>s.id!==sid)
  toast('Class removed 🗑️');renderSched()
}

// ─── PROFILE ──────────────────────────────────────────────
function renderProfile(){
  const u=USERS[AU]
  document.getElementById('profAvSpan').textContent=u.avatar||'🐱'
  const img=document.getElementById('profAvImg')
  if(u.photo&&u.photo!=='null'&&u.photo!=='undefined'){
    img.src=u.photo; img.style.display='block'
    document.getElementById('profAvSpan').style.display='none'
  } else {
    img.style.display='none'
    document.getElementById('profAvSpan').style.display='block'
  }
  document.getElementById('prof-name').textContent=u.name
  document.getElementById('prof-email').textContent=u.email
  document.getElementById('edit-name').value=u.name
  document.getElementById('edit-av').value=u.avatar
  // Show real invite code (from Supabase) or loading indicator
  const codeEl=document.getElementById('myCode')
  if(codeEl) codeEl.textContent=u.inviteCode||'Loading…'
  // Partner status: show proper message
  const pid=AU==='u1'?'u2':'u1'
  const partnerEl=document.getElementById('partnerStatus')
  if(partnerEl){
    if(AU_PARTNER_ID&&USERS[pid].name&&USERS[pid].name!=='Partner'){
      partnerEl.innerHTML=`<span style="color:var(--teal);font-weight:700">✓ Linked:</span> ${USERS[pid].avatar} ${esc(USERS[pid].name)} (${esc(USERS[pid].email||'')})`
    } else if(AU_PARTNER_ID){
      partnerEl.innerHTML=`<span style="color:var(--teal);font-weight:700">✓ Linked</span> — loading partner info…`
    } else {
      partnerEl.innerHTML=`<span style="color:var(--txt3)">No partner linked yet.</span> Share your code above!`
    }
  }
}

// Compress image to max 280x280 JPEG at 75% quality — prevents browser crash on large files
function compressImage(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=ev=>{
      const dataUrl=ev.target.result
      // Create a blob URL as fallback for formats the browser can decode
      const blob=new Blob([file],{type:file.type||'image/jpeg'})
      const blobUrl=URL.createObjectURL(blob)
      const img=new Image()
      img.onload=()=>{
        URL.revokeObjectURL(blobUrl)
        const MAX=300
        let w=img.naturalWidth||img.width
        let h=img.naturalHeight||img.height
        if(!w||!h){ reject(new Error('Could not read image dimensions')); return }
        if(w>MAX||h>MAX){const r=Math.min(MAX/w,MAX/h);w=Math.round(w*r);h=Math.round(h*r)}
        const canvas=document.createElement('canvas')
        canvas.width=w; canvas.height=h
        const ctx=canvas.getContext('2d')
        ctx.fillStyle='#ffffff' // white background (avoids transparent PNG issues)
        ctx.fillRect(0,0,w,h)
        ctx.drawImage(img,0,0,w,h)
        resolve(canvas.toDataURL('image/jpeg',0.80))
      }
      img.onerror=()=>{
        URL.revokeObjectURL(blobUrl)
        // Try again with the FileReader data URL directly
        const img2=new Image()
        img2.onload=()=>{
          const MAX=300
          let w=img2.naturalWidth||img2.width||280
          let h=img2.naturalHeight||img2.height||280
          if(w>MAX||h>MAX){const r=Math.min(MAX/w,MAX/h);w=Math.round(w*r);h=Math.round(h*r)}
          const canvas=document.createElement('canvas')
          canvas.width=w; canvas.height=h
          const ctx=canvas.getContext('2d')
          ctx.fillStyle='#ffffff'
          ctx.fillRect(0,0,w,h)
          ctx.drawImage(img2,0,0,w,h)
          resolve(canvas.toDataURL('image/jpeg',0.80))
        }
        img2.onerror=reject
        img2.src=dataUrl
      }
      img.src=blobUrl
    }
    reader.onerror=reject
    reader.readAsDataURL(file)
  })
}

async function uploadAvatar(ev){
  const file=ev.target.files[0]; if(!file)return
  // Validate file size (max 20MB raw — compressed will be tiny)
  if(file.size > 20*1024*1024){ toast('Image too large. Please use a photo under 20MB.','⚠️'); return }
  try{
    toast('Processing photo… 📷')
    // Compress to ≤280px JPEG — avoids Supabase Storage RLS/bucket issues entirely
    const compressed=await compressImage(file)
    // Show preview immediately
    USERS[AU].photo=compressed
    try{ localStorage.setItem('pairly_photo_'+AU, compressed) }catch(e){}
    updateSBAv(); renderProfile()
    // Save compressed base64 directly into profiles.avatar_url (small enough for a text column)
    if(SB_READY&&AU_SB_ID){
      const {error}=await _sb.from('profiles').update({avatar_url:compressed}).eq('id',AU_SB_ID)
      if(error){ console.error('Avatar save error:',error); toast('Photo preview shown — save failed: '+error.message,'⚠️'); return }
      toast('Profile photo saved! 📷')
    } else {
      toast('Photo shown locally (Supabase not connected) 📷')
    }
  }catch(err){
    console.error('Avatar upload error:',err)
    toast('Photo upload failed — try a smaller image','❌')
  }
}

async function saveProfile(e){
  CP(e)
  const name=document.getElementById('edit-name').value.trim()
  const av=document.getElementById('edit-av').value.trim()||'🐱'
  if(!name)return
  USERS[AU].name=name;USERS[AU].avatar=av
  if(SB_READY&&AU_SB_ID)await sbSaveProfile(AU_SB_ID,{display_name:name,avatar_emoji:av})
  updateSBAv();renderProfile();toast('Profile updated! 🐾')
}

async function linkPartner(e){
  CP(e)
  const code=document.getElementById('partnerCodeInp').value.trim().toUpperCase()
  if(!code){ toast('Enter your partner\u2019s code first','⚠️'); return }
  if(!SB_READY||!AU_SB_ID){ toast('Supabase not connected — cannot link partner','⚠️'); return }
  if(code===USERS.u1.inviteCode){ toast("That’s your own code! Enter your partner’s code","⚠️"); return }

  const btn=document.querySelector('[onclick="linkPartner(event)"]')
  if(btn){btn.textContent='Linking…';btn.disabled=true}

  try{
    // Use RPC to bypass RLS — this updates BOTH profiles safely server-side
    const {data,error}=await _sb.rpc('link_partner',{
      my_id:AU_SB_ID,
      partner_code:code
    })
    if(btn){btn.textContent='Link Partner';btn.disabled=false}
    if(error||data===false){
      toast('Code not found. Ask your partner to share their code from Profile.','❌')
      return
    }
    // Reload profile to get the new partner_id
    const profile=await sbCall(sbLoadProfile(AU_SB_ID))||null
    if(profile?.partner_id){
      AU_PARTNER_ID=profile.partner_id
      USERS.u1.inviteCode=profile.invite_code||USERS.u1.inviteCode
      const pp=await sbCall(sbLoadProfile(AU_PARTNER_ID))||null
      if(pp){
        USERS.u2.name=pp.display_name||'Partner'
        USERS.u2.avatar=pp.avatar_emoji||'🐈'
        USERS.u2.id=AU_PARTNER_ID
        USERS.u2.inviteCode=pp.invite_code||''
      }
    }
    await loadAllDataFromSB()
    updateSBAv(); renderProfile()
    toast("🎉 Partner linked! You can now see each other's data.")
  }catch(err){
    if(btn){btn.textContent='Link Partner';btn.disabled=false}
    console.error('Link partner error:',err)
    toast('Link failed: '+err.message,'❌')
  }
}

// ─── MODAL SYSTEM ─────────────────────────────────────────
function toggleUnlimited(cb){
  const wrap=document.getElementById('nb-days-wrap')
  if(wrap)wrap.style.display=cb.checked?'none':'block'
}
function openModal(id,ctx){
  S._ctx=ctx||null
  document.querySelectorAll(`#${id} .err`).forEach(e=>e.style.display='none')
  // Reset hidden edit-id fields so we're in "add" mode by default
  const eid=document.querySelector(`#${id} input[type=hidden][id$="-eid"]`)
  if(eid)eid.value=''
  // Reset modal title to default "add" state
  const titleMap={'m-addWish':'🛍️ Add to Wishlist','m-addSched':'📅 Add Class / Event','m-addTodo':'✅ New Task','m-addCat':'🏷️ New Category','m-newGoal':'🎯 New Savings Goal','m-addSav':'🏦 Add to Savings','m-newBudget':'🐱 New Budget Cycle','m-addTxn':'💵 Add Transaction'}
  const titleEl=document.querySelector(`#${id} .mtitle`)
  if(titleEl&&titleMap[id])titleEl.textContent=titleMap[id]
  // Reset save button text for budget modal
  if(id==='m-newBudget'){
    const sb=document.getElementById('nb-save-btn');if(sb)sb.textContent='Create'
    const ub=document.getElementById('nb-unlimited');if(ub){ub.checked=false}
    const dw=document.getElementById('nb-days-wrap');if(dw)dw.style.display='block'
    populateAcctSelect('nb-acct')
    setBudgetConnect(false)
  }
  if(id==='m-newGoal'){
    populateAcctSelect('goal-acct')
    setGoalConnect(false)
  }
  if(id==='m-addSav'){
    renderSavGoalConnectNote()
  }
  document.getElementById(id).style.display='flex'
}
function cm(id){document.getElementById(id).style.display='none'}
function obg(e,id){if(e.target.classList.contains('overlay'))cm(id)}
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.overlay').forEach(m=>m.style.display='none')})

// ─── MY ACCOUNTS — connection helpers (used by budget + savings modals) ───
function populateAcctSelect(selId){
  const sel=document.getElementById(selId);if(!sel)return
  sel.innerHTML=(S.accounts||[]).map(a=>`<option value="${a.id}">${a.type} ${esc(a.name)} — ${P(acctBalance(a))} available</option>`).join('')
}

let _nbConnect=false
function setBudgetConnect(yes){
  _nbConnect=yes
  const yb=document.getElementById('nb-connect-yes'),nb=document.getElementById('nb-connect-no')
  if(yb)yb.className=yes?'btn btn-p':'btn btn-g'
  if(nb)nb.className=!yes?'btn btn-p':'btn btn-g'
  const detail=document.getElementById('nb-connect-detail'),noaccts=document.getElementById('nb-connect-noaccts')
  if(yes&&(S.accounts||[]).length===0){detail.style.display='none';noaccts.style.display='block'}
  else{detail.style.display=yes?'block':'none';noaccts.style.display='none';if(yes)renderBudgetConnectPreview()}
}
function renderBudgetConnectPreview(){
  const prev=document.getElementById('nb-connect-preview');if(!prev)return
  const aid=document.getElementById('nb-acct')?.value
  const acct=(S.accounts||[]).find(a=>a.id===aid)
  const amt=parseFloat(document.getElementById('nb-amt')?.value)||0
  if(!acct){prev.innerHTML='Select an account to preview the allocation.';return}
  const bal=acctBalance(acct)
  const eid=document.getElementById('nb-eid')?.value
  const existing=eid?getBudget(eid):null
  // Funds this same budget already holds in this account aren't "used up" when previewing an edit
  const availBal=(existing&&existing.connected&&existing.acctId===aid)?bal+existing.allocated:bal
  const remain=availBal-amt
  prev.innerHTML=`Available Balance: <strong>${P(availBal)}</strong><br>Amount to Allocate: <strong>${P(amt)}</strong><br>Remaining Balance: <strong style="color:${remain<0?'var(--danger)':'var(--teal)'}">${P(Math.max(remain,remain))}</strong>`
    +(remain<0?`<br><span style="color:var(--danger);font-weight:700">⚠️ Insufficient Funds — only ${P(availBal)} available in this account.</span>`:'')
}

let _savCatConnect=false
function setSavCatConnect(yes){
  _savCatConnect=yes
  const yb=document.getElementById('savcat-connect-yes'),nb=document.getElementById('savcat-connect-no')
  if(yb)yb.className=yes?'btn btn-p':'btn btn-g'
  if(nb)nb.className=!yes?'btn btn-p':'btn btn-g'
  const detail=document.getElementById('savcat-connect-detail'),noaccts=document.getElementById('savcat-connect-noaccts')
  if(yes&&(S.accounts||[]).length===0){detail.style.display='none';noaccts.style.display='block'}
  else{detail.style.display=yes?'block':'none';noaccts.style.display='none';if(yes)renderSavCatConnectPreview()}
}
function renderSavCatConnectPreview(){
  const prev=document.getElementById('savcat-connect-preview');if(!prev)return
  const aid=document.getElementById('savcat-acct')?.value
  const acct=(S.accounts||[]).find(a=>a.id===aid)
  const amt=parseFloat(document.getElementById('savcat-initamt')?.value)||0
  if(!acct){prev.innerHTML='Select an account to preview the allocation.';return}
  const bal=acctBalance(acct); const remain=bal-amt
  prev.innerHTML=`Available Balance: <strong>${P(bal)}</strong><br>Amount to Allocate: <strong>${P(amt)}</strong><br>Remaining Balance: <strong style="color:${remain<0?'var(--danger)':'var(--teal)'}">${P(remain)}</strong>`
    +(remain<0?`<br><span style="color:var(--danger);font-weight:700">⚠️ Insufficient Funds — only ${P(bal)} available in this account.</span>`:'')
}

// ─── v7: Monthly Date Budget — Add Funds connect toggle ───
let _dfConnect=false
function setDfConnect(yes){
  _dfConnect=yes
  const yb=document.getElementById('df-connect-yes'),nb=document.getElementById('df-connect-no')
  if(yb)yb.className=yes?'btn btn-p':'btn btn-g'
  if(nb)nb.className=!yes?'btn btn-p':'btn btn-g'
  const detail=document.getElementById('df-connect-detail'),noaccts=document.getElementById('df-connect-noaccts')
  if(yes&&(S.accounts||[]).length===0){detail.style.display='none';noaccts.style.display='block'}
  else{detail.style.display=yes?'block':'none';noaccts.style.display='none';if(yes)renderDfConnectPreview()}
}
function renderDfConnectPreview(){
  const prev=document.getElementById('df-connect-preview');if(!prev)return
  const aid=document.getElementById('df-acct')?.value
  const acct=(S.accounts||[]).find(a=>a.id===aid)
  const amt=parseFloat(document.getElementById('df-amt')?.value)||0
  if(!acct){prev.innerHTML='Select an account to preview the allocation.';return}
  const bal=acctBalance(acct); const remain=bal-amt
  prev.innerHTML=`Available Balance: <strong>${P(bal)}</strong><br>Amount to Allocate: <strong>${P(amt)}</strong><br>Remaining Balance: <strong style="color:${remain<0?'var(--danger)':'var(--teal)'}">${P(remain)}</strong>`
    +(remain<0?`<br><span style="color:var(--danger);font-weight:700">⚠️ Insufficient Funds — only ${P(bal)} available in this account.</span>`:'')
}

// ─── v7: Monthly Date Budget — Edit Fund connect toggle ───
let _defConnect=false
function setDefConnect(yes){
  _defConnect=yes
  const yb=document.getElementById('def-connect-yes'),nb=document.getElementById('def-connect-no')
  if(yb)yb.className=yes?'btn btn-p':'btn btn-g'
  if(nb)nb.className=!yes?'btn btn-p':'btn btn-g'
  const detail=document.getElementById('def-connect-detail'),noaccts=document.getElementById('def-connect-noaccts')
  if(yes&&(S.accounts||[]).length===0){detail.style.display='none';noaccts.style.display='block'}
  else{detail.style.display=yes?'block':'none';noaccts.style.display='none';if(yes)renderDefConnectPreview()}
}
function renderDefConnectPreview(){
  const prev=document.getElementById('def-connect-preview');if(!prev)return
  const aid=document.getElementById('def-acct')?.value
  const acct=(S.accounts||[]).find(a=>a.id===aid)
  const amt=parseFloat(document.getElementById('def-amt')?.value)||0
  if(!acct){prev.innerHTML='Select an account to preview the allocation.';return}
  const fid=document.getElementById('def-fid')?.value
  const existing=fid?(S.dateBudget.funds||[]).find(f=>f.id===fid):null
  const bal=acctBalance(acct)
  const availBal=(existing&&existing.connected&&existing.acctId===aid)?bal+existing.amt:bal
  const remain=availBal-amt
  prev.innerHTML=`Available Balance: <strong>${P(availBal)}</strong><br>Amount to Allocate: <strong>${P(amt)}</strong><br>Remaining Balance: <strong style="color:${remain<0?'var(--danger)':'var(--teal)'}">${P(remain)}</strong>`
    +(remain<0?`<br><span style="color:var(--danger);font-weight:700">⚠️ Insufficient Funds — only ${P(availBal)} available in this account.</span>`:'')
}

// ─── v7: Shared Goals — New Goal connect toggle ───
let _goalConnect=false
function setGoalConnect(yes){
  _goalConnect=yes
  const yb=document.getElementById('goal-connect-yes'),nb=document.getElementById('goal-connect-no')
  if(yb)yb.className=yes?'btn btn-p':'btn btn-g'
  if(nb)nb.className=!yes?'btn btn-p':'btn btn-g'
  const detail=document.getElementById('goal-connect-detail'),noaccts=document.getElementById('goal-connect-noaccts')
  if(yes&&(S.accounts||[]).length===0){detail.style.display='none';noaccts.style.display='block'}
  else{detail.style.display=yes?'block':'none';noaccts.style.display='none';if(yes)renderGoalConnectPreview()}
}
function renderGoalConnectPreview(){
  const prev=document.getElementById('goal-connect-preview');if(!prev)return
  const aid=document.getElementById('goal-acct')?.value
  const acct=(S.accounts||[]).find(a=>a.id===aid)
  if(!acct){prev.innerHTML='Select an account to link this goal to.';return}
  const bal=acctBalance(acct)
  prev.innerHTML=`Available Balance: <strong>${P(bal)}</strong><br>Connecting won't move any money yet — each deposit you add afterward will be deducted from this account.`
}

// ─── v7: Shared Goals — deposit modal connected-goal note ───
function renderSavGoalConnectNote(){
  const note=document.getElementById('sav-connect-note');if(!note)return
  const gid=document.getElementById('sav-goal')?.value
  const goal=(S.goals||[]).find(g=>g.id===gid)
  const hasDefault=!!(goal&&goal.connected&&goal.acctId)
  note.style.display=hasDefault?'block':'none'
  // Only auto-fill the account picker if it's currently empty — never override a manual pick
  const acctSel=document.getElementById('sav-acct')
  if(hasDefault&&acctSel&&!acctSel.value)acctSel.value=goal.acctId
}

// Friendly translation of the Postgres "insufficient_funds:" exception
// raised by the v6 triggers, plus a generic DB-error fallback.
function friendlyDbErr(error,fallback){
  const msg=error?.message||''
  const m=msg.match(/insufficient_funds:\s*([\d.]+)\s*available,\s*([\d.]+)\s*required/)
  if(m)return `Insufficient Funds — you only have ${P(parseFloat(m[1]))} available, but this needs ${P(parseFloat(m[2]))}.`
  return fallback+(msg?` (${msg})`:'')
}

function delConfirm(title,body,fn){
  document.getElementById('del-title').textContent=title
  document.getElementById('del-body').innerHTML=body
  document.getElementById('del-ok').onclick=()=>{fn();cm('m-del')}
  document.getElementById('m-del').style.display='flex'
}

// ─── SAVE BUDGET (create OR edit) ─────────────────────────
async function saveBudgetModal(e){
  CP(e)
  const eid=document.getElementById('nb-eid')?.value
  if(eid) { await updateBudget(e,eid); return }
  await createBudget(e)
}

async function createBudget(e){
  CP(e)
  const scope=S._ctx||'mine',uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const title=document.getElementById('nb-title').value.trim(),amt=parseFloat(document.getElementById('nb-amt').value),start=document.getElementById('nb-start').value,type=document.getElementById('nb-type').value,notes=document.getElementById('nb-notes').value
  const unlimited=document.getElementById('nb-unlimited')?.checked
  const days=unlimited?null:parseInt(document.getElementById('nb-days').value)
  if(!title||!amt||!start){showErr('nb-err','Fill title, amount and start date');return}
  if(!unlimited&&(!days||days<1)){showErr('nb-err','Set a duration or check "No deadline"');return}
  const connect=_nbConnect&&(S.accounts||[]).length>0
  const acctId=connect?document.getElementById('nb-acct')?.value:null
  if(connect&&!acctId){showErr('nb-err','Choose an account to connect to');return}
  const sbUserId=uid2==='u1'?AU_SB_ID:AU_PARTNER_ID
  const localObj={id:uid(),uid:uid2,title,type,amt,spent:0,start,days:days||null,end:days?addD(start,days-1):null,status:'active',notes,connected:connect,acctId:connect?acctId:null,allocated:connect?amt:0}
  if(SB_READY&&sbUserId){
    const dbRow={user_id:sbUserId,title,budget_type:type,amount:amt,start_date:start,end_date:days?addD(start,days-1):null,duration_days:days||null,status:'active',notes,connected_to_accounts:connect,account_id:connect?acctId:null}
    const {data,error}=await _sb.from('budgets').insert(dbRow).select().single()
    if(error){showErr('nb-err',friendlyDbErr(error,'Failed to save. Check Supabase connection.'));return}
    if(data)localObj.id=data.id
  }
  if(!S.budgets[uid2])S.budgets[uid2]=[]
  S.budgets[uid2].push(localObj)
  cm('m-newBudget');buildRepOptions();toast(`"${title}" budget created! 🐱`)
  if(connect)await loadAllDataFromSB(); else renderPage(CUR)
}

async function updateBudget(e,bid){
  CP(e)
  const b=getBudget(bid); if(!b){showErr('nb-err','Budget not found');return}
  const title=document.getElementById('nb-title').value.trim()
  const unlimited=document.getElementById('nb-unlimited')?.checked
  const daysRaw=parseInt(document.getElementById('nb-days').value)
  const type=document.getElementById('nb-type').value
  const notes=document.getElementById('nb-notes').value
  const amt2=parseFloat(document.getElementById('nb-amt').value)||b.amt
  if(!title){showErr('nb-err','Title is required');return}
  if(!unlimited&&(!daysRaw||daysRaw<1)){showErr('nb-err','Set a duration or check "No deadline"');return}
  const hasDays=!unlimited&&!!daysRaw&&daysRaw>0
  const connect=_nbConnect&&(S.accounts||[]).length>0
  const acctId=connect?document.getElementById('nb-acct')?.value:null
  if(connect&&!acctId){showErr('nb-err','Choose an account to connect to');return}
  const endDate=hasDays?addD(b.start,daysRaw-1):null
  // Update Supabase first — the connection trigger validates funds and can reject
  if(SB_READY&&AU_SB_ID){
    const {error}=await _sb.from('budgets').update({
      title,amount:amt2,duration_days:hasDays?daysRaw:null,end_date:endDate,budget_type:type,notes,
      connected_to_accounts:connect,account_id:connect?acctId:null
    }).eq('id',bid)
    if(error){showErr('nb-err',friendlyDbErr(error,'Failed to save changes'));return}
  }
  // Update local state - properly handle deadline removal
  b.title=title; b.amt=amt2; b.days=hasDays?daysRaw:null; b.type=type; b.notes=notes
  b.end=endDate; b.connected=connect; b.acctId=connect?acctId:null; b.allocated=connect?amt2:0
  cm('m-newBudget');buildRepOptions();toast(`"${title}" budget updated! ✏️`)
  await loadAllDataFromSB()
}

// Open the budget modal in edit mode
function openEditBudget(scope,bid){
  const b=getBudget(bid); if(!b)return
  S._ctx=scope
  const isUnlimited=!b.days
  document.getElementById('nb-eid').value=bid
  document.getElementById('nb-title').value=b.title
  document.getElementById('nb-amt').value=b.amt
  document.getElementById('nb-start').value=b.start
  // Handle unlimited checkbox
  const ubCb=document.getElementById('nb-unlimited')
  if(ubCb){ubCb.checked=isUnlimited}
  const dw=document.getElementById('nb-days-wrap')
  if(dw)dw.style.display=isUnlimited?'none':'block'
  document.getElementById('nb-days').value=b.days||''
  document.getElementById('nb-type').value=b.type
  document.getElementById('nb-notes').value=b.notes||''
  document.querySelector('#m-newBudget .mtitle').textContent='✏️ Edit Budget'
  document.getElementById('nb-save-btn').textContent='Save Changes'
  document.querySelectorAll('#m-newBudget .err').forEach(el=>el.style.display='none')
  // Fund source
  populateAcctSelect('nb-acct')
  setBudgetConnect(!!b.connected)
  if(b.connected&&b.acctId)document.getElementById('nb-acct').value=b.acctId
  document.getElementById('m-newBudget').style.display='flex'
}

async function delBudget(scope,bid){
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const b=getBudget(bid)
  const wasConnected=b?.connected
  if(SB_READY&&AU_SB_ID){ await sbDeleteBudget(bid) }
  S.budgets[uid2]=(S.budgets[uid2]||[]).filter(x=>x.id!==bid)
  S.expenses[uid2]=(S.expenses[uid2]||[]).filter(e=>e.bid!==bid)
  _actTab[scope]=null
  buildRepOptions()
  toast(`"${b?.title||'Budget'}" deleted 🗑️${wasConnected?' — funds returned to My Accounts 💰':''}`)
  if(wasConnected)await loadAllDataFromSB(); else renderPage(CUR)
}

// ─── EXPENSES ─────────────────────────────────────────────
function openAddExp(e,scope,bid){
  CP(e);populateCatSel('exp-cat',null)
  document.getElementById('exp-eid').value='';document.getElementById('exp-eoldamt').value='';document.getElementById('exp-esc').value=scope;document.getElementById('exp-ebid').value=bid
  document.getElementById('exp-desc').value='';document.getElementById('exp-amt').value='';document.getElementById('exp-date').value=tod();document.getElementById('exp-custcat').style.display='none'
  document.querySelectorAll('#exp-pm .pm-btn').forEach((b,i)=>{b.classList.toggle('sel',i===0)})
  document.getElementById('exp-mtitle').textContent='+ Add Expense';document.getElementById('exp-err').style.display='none'
  document.getElementById('m-addExp').style.display='flex'
}
function openEditExp(e,scope,bid,eid){
  CP(e);const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const exp=(S.expenses[uid2]||[]).find(x=>x.id===eid);if(!exp)return
  populateCatSel('exp-cat',exp.catId)
  document.getElementById('exp-eid').value=eid;document.getElementById('exp-eoldamt').value=exp.amt;document.getElementById('exp-esc').value=scope;document.getElementById('exp-ebid').value=bid
  document.getElementById('exp-desc').value=exp.desc;document.getElementById('exp-amt').value=exp.amt;document.getElementById('exp-date').value=exp.date
  const custEl=document.getElementById('exp-custcat');custEl.value=exp.custCat||'';custEl.style.display=exp.catId==='cat8'?'block':'none'
  document.querySelectorAll('#exp-pm .pm-btn').forEach(b=>b.classList.toggle('sel',b.dataset.pm===exp.pm))
  document.getElementById('exp-mtitle').textContent='✏️ Edit Expense';document.getElementById('exp-err').style.display='none'
  document.getElementById('m-addExp').style.display='flex'
}
let savingExpense = false
async function saveExp(e){
  if (savingExpense) return
  savingExpense = true
  try {
    await persistExpense(e)
  } catch (error) {
    showErr('exp-err','Could not confirm the save. Check your connection and reload before retrying.')
  } finally {
    savingExpense = false
  }
}
async function persistExpense(e){
  CP(e);const eid=document.getElementById('exp-eid').value,oldAmt=parseFloat(document.getElementById('exp-eoldamt').value)||0,scope=document.getElementById('exp-esc').value,bid=document.getElementById('exp-ebid').value
  const desc=document.getElementById('exp-desc').value.trim(),amt=parseFloat(document.getElementById('exp-amt').value),date=document.getElementById('exp-date').value,catId=document.getElementById('exp-cat').value,custCat=document.getElementById('exp-custcat').value.trim(),pm=getPM('exp-pm')
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const sbUserId=uid2==='u1'?AU_SB_ID:AU_PARTNER_ID
  if(!desc || !Number.isFinite(amt) || amt<=0 || !date){showErr('exp-err','Enter a description, positive amount and date.');return}
  if(!S.expenses[uid2])S.expenses[uid2]=[]
  if(eid){
    if(SB_READY&&sbUserId){const updated=await sbUpdateExpense(eid,{description:desc,amount:amt,expense_date:date,category_id:catId,custom_category:custCat,payment_method:pm}); if(!updated){showErr('exp-err','Expense update was not confirmed. Reload and try again.');return}}
    const idx=S.expenses[uid2].findIndex(x=>x.id===eid);if(idx>-1){S.expenses[uid2][idx]={...S.expenses[uid2][idx],desc,amt,date,catId,custCat,pm};const b=getBudget(bid);if(b)b.spent=Math.max(0,b.spent+(amt-oldAmt))};toast('Expense updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&sbUserId){
      const saved=await sbCreateExpense({user_id:sbUserId,budget_id:bid,description:desc,amount:amt,expense_date:date,category_id:catId,custom_category:custCat,payment_method:pm})
      if(saved)newId=saved.id; else{showErr('exp-err','Failed to save');return}
    }
    S.expenses[uid2].push({id:newId,uid:uid2,bid,desc,amt,date,catId,custCat,pm})
    const b=getBudget(bid);if(b)b.spent+=amt;toast('Expense added! 🐾')
  }
  cm('m-addExp');buildRepOptions();renderPage(CUR)
}
async function delExp(scope,bid,eid){
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const exp=(S.expenses[uid2]||[]).find(x=>x.id===eid);if(!exp)return
  if(SB_READY&&AU_SB_ID){
    try {
      if (!await sbDeleteExpense(eid)) throw new Error('Delete unconfirmed')
    } catch {
      toast('Could not confirm deletion. Reload and try again.', '⚠️')
      return
    }
  }
  S.expenses[uid2]=S.expenses[uid2].filter(x=>x.id!==eid);const b=getBudget(bid);if(b)b.spent=Math.max(0,b.spent-exp.amt)
  toast('Expense deleted 🗑️');buildRepOptions();renderPage(CUR)
}

// ─── INSTALLMENTS ─────────────────────────────────────────
function openAddInst(e,uid2,bid2){
  CP(e);document.getElementById('inst-eid').value='';document.getElementById('inst-uid').value=uid2
  ;const instBidEl=document.getElementById('inst-bid');if(instBidEl)instBidEl.value=bid2||''
  ;['inst-name','inst-total','inst-pay'].forEach(id=>document.getElementById(id).value='')
  document.getElementById('inst-down').value='0';document.getElementById('inst-freq').value='monthly';document.getElementById('inst-count').value='12';document.getElementById('inst-due').value=tod();document.getElementById('inst-auto').checked=true
  document.querySelectorAll('#inst-pm .pm-btn').forEach((b,i)=>b.classList.toggle('sel',i===0))
  document.getElementById('inst-mtitle').textContent='📦 New Installment';document.getElementById('inst-err').style.display='none'
  document.getElementById('m-addInst').style.display='flex'
}
function openEditInst(e,uid2,iid){
  CP(e);const inst=(S.insts[uid2]||[]).find(x=>x.id===iid);if(!inst)return
  document.getElementById('inst-eid').value=iid;document.getElementById('inst-uid').value=uid2
  document.getElementById('inst-name').value=inst.name;document.getElementById('inst-total').value=inst.total;document.getElementById('inst-down').value=inst.down;document.getElementById('inst-pay').value=inst.payAmt;document.getElementById('inst-freq').value=inst.freq;document.getElementById('inst-count').value=inst.numPay;document.getElementById('inst-due').value=inst.nextDue||tod();document.getElementById('inst-auto').checked=inst.auto
  document.querySelectorAll('#inst-pm .pm-btn').forEach(b=>b.classList.toggle('sel',b.dataset.pm===inst.pm))
  document.getElementById('inst-mtitle').textContent='✏️ Edit Installment';document.getElementById('inst-err').style.display='none'
  document.getElementById('m-addInst').style.display='flex'
}
async function saveInst(e){
  CP(e);const eid=document.getElementById('inst-eid').value,uid2=document.getElementById('inst-uid').value
  const name=document.getElementById('inst-name').value.trim(),total=parseFloat(document.getElementById('inst-total').value),down=parseFloat(document.getElementById('inst-down').value)||0,payAmt=parseFloat(document.getElementById('inst-pay').value),freq=document.getElementById('inst-freq').value,numPay=parseInt(document.getElementById('inst-count').value),nextDue=document.getElementById('inst-due').value,auto=document.getElementById('inst-auto').checked,pm=getPM('inst-pm')
  const sbUserId=uid2==='u1'?AU_SB_ID:AU_PARTNER_ID
  const instBid=document.getElementById('inst-bid')?.value||null
  if(!name||!total||!payAmt||!numPay){showErr('inst-err','Fill required fields');return}
  if(!S.insts[uid2])S.insts[uid2]=[]
  if(eid){
    if(SB_READY&&sbUserId)await _sb.from('installments').update({item_name:name,total_cost:total,down_payment:down,payment_amount:payAmt,frequency:freq,total_payments:numPay,next_due_date:nextDue||null,auto_add_expense:auto,payment_method:pm}).eq('id',eid)
    const idx=S.insts[uid2].findIndex(x=>x.id===eid);if(idx>-1)S.insts[uid2][idx]={...S.insts[uid2][idx],name,total,down,payAmt,freq,numPay,nextDue:nextDue||null,auto,pm};toast('Installment updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&sbUserId){
      const saved=await sbCreateInstallment({user_id:sbUserId,budget_id:instBid||null,item_name:name,total_cost:total,down_payment:down,payment_amount:payAmt,frequency:freq,total_payments:numPay,payments_made:0,next_due_date:nextDue||null,auto_add_expense:auto,payment_method:pm,status:'active'})
      if(saved)newId=saved.id; else{showErr('inst-err','Failed to save');return}
    }
    // bid links this installment to a specific sub-budget
    S.insts[uid2].push({id:newId,uid:uid2,bid:instBid||null,name,total,down,payAmt,freq,numPay,paid:0,nextDue:nextDue||null,auto,status:'active',pm});toast('Installment created! 📦')
  }
  cm('m-addInst');renderPage(CUR)
}
const installmentWrites = new Set()
async function undoInstPay(iid,pid){
  const pay = S.instPays.find(row => row.id === pid && row.iid === iid)
  const inst = allInsts().find(row => row.id === iid)
  if (!pay || !inst || inst.uid !== AU || installmentWrites.has(iid)) return
  if (!confirm('Undo this payment and reverse its linked expense?')) return
  installmentWrites.add(iid)
  try {
    if (SB_READY) {
      const {error} = await _sb.rpc('undo_installment_payment',{p_installment:iid,p_payment:pid})
      if (error) throw error
      await loadAllDataFromSB()
    } else {
      const expense = S.expenses[inst.uid].find(row => row.id === pay.expenseId)
      if (expense) {
        const budget = getBudget(expense.bid)
        if (budget) budget.spent = Math.max(0,budget.spent-expense.amt)
        S.expenses[inst.uid] = S.expenses[inst.uid].filter(row => row.id !== expense.id)
      }
      S.instPays = S.instPays.filter(row => row.id !== pid)
      inst.paid = Math.max(0,inst.paid-1)
      inst.status = inst.paid >= inst.numPay ? 'completed' : 'active'
    }
    cm('m-viewIP')
    toast('Payment undone')
    renderPage(CUR)
  } catch (err) {
    toast('Undo was not confirmed. Retry or reload payment history.', '⚠️')
    console.warn('Installment undo failed',err)
  } finally { installmentWrites.delete(iid) }
}
async function delInst(uid2,iid){if(SB_READY&&AU_SB_ID){await _sb.from('installments').delete().eq('id',iid)};S.insts[uid2]=(S.insts[uid2]||[]).filter(x=>x.id!==iid);S.instPays=S.instPays.filter(x=>x.iid!==iid);toast('Installment deleted 🗑️');renderPage(CUR)}
function openPayInst(e,uid2,iid){
  CP(e);const inst=(S.insts[uid2]||[]).find(x=>x.id===iid);if(!inst)return
  S._piUid=uid2;S._piIid=iid
  S._piExpected=inst.paid
  S._piRequest=null
  document.getElementById('pi-error').hidden=true
  document.getElementById('pi-txt').textContent=`Record ${P(inst.payAmt)} payment for "${inst.name}" (${inst.paid+1}/${inst.numPay})`
  document.getElementById('pi-date').value=tod();document.getElementById('m-payInst').style.display='flex'
}
async function payInst(e){
  CP(e)
  const owner=S._piUid, iid=S._piIid
  const inst=(S.insts[owner]||[]).find(row=>row.id===iid)
  if (!inst || owner !== AU || installmentWrites.has(iid)) return
  const message=document.getElementById('pi-error')
  const button=document.getElementById('pi-record')
  const date=document.getElementById('pi-date').value
  const budget=inst.bid ? getBudget(inst.bid) : getActiveBudgets(owner)[0]
  const category=S.cats.find(c=>c.name==='Bills') || S.cats.find(c=>c.name==='Other') || S.cats[0]
  let problem=''
  if (!date) problem='Choose a payment date.'
  else if (inst.paid !== S._piExpected || inst.paid >= inst.numPay) problem='Review the current payment count before recording.'
  else if (!(inst.payAmt>0)) problem='Enter a positive installment amount first.'
  else if (inst.auto && (!budget || !category)) problem='Choose an available budget and expense category first.'
  message.hidden=!problem
  message.textContent=problem
  if (problem) return
  installmentWrites.add(iid)
  button.disabled=true
  try {
    if (SB_READY) {
      S._piRequest ||= crypto.randomUUID()
      const {error}=await _sb.rpc('record_installment_payment',{
        p_installment:iid,p_date:date,p_expected:S._piExpected,p_request:S._piRequest,
        p_budget:inst.auto ? budget.id : null,p_category:inst.auto ? category.id : null
      })
      if (error) throw error
      await loadAllDataFromSB()
    } else {
      let expenseId=null
      if (inst.auto) {
        expenseId=uid()
        S.expenses[owner].push({id:expenseId,uid:owner,bid:budget.id,desc:'Installment: '+inst.name,
          amt:inst.payAmt,date,catId:category.id,pm:inst.pm,custCat:''})
        budget.spent+=inst.payAmt
      }
      S.instPays.push({id:uid(),iid,uid:owner,uname:USERS[owner].name,amt:inst.payAmt,
        date,autoExp:inst.auto,expenseId,pm:inst.pm})
      inst.paid++
      if (inst.paid>=inst.numPay) inst.status='completed'
    }
    cm('m-payInst')
    toast('Payment recorded')
    renderPage(CUR)
  } catch (err) {
    message.hidden=false
    message.textContent=err.code==='PGRST202' ? 'Payment service is unavailable. The database migration is required.' :
      'Payment was not confirmed. Retry this payment or reload to check its status.'
    console.warn('Installment payment failed',err)
  } finally {button.disabled=false;installmentWrites.delete(iid)}
}
function viewIP(e,iid){
  CP(e);const inst=allInsts().find(i=>i.id===iid);const pays=S.instPays.filter(p=>p.iid===iid)
  document.getElementById('vip-title').textContent=`💳 ${inst?.name||''} — Payment History`
  document.getElementById('vip-body').innerHTML=pays.length===0?'<div class="empty" style="padding:18px"><div class="empty-ico">📋</div><p>No payments yet</p></div>':`<table><thead><tr><th>Amount</th><th>Date</th><th>Payer</th><th>Method</th><th>Undo</th></tr></thead><tbody>${pays.map(p=>`<tr><td style="font-weight:700">${P(p.amt)}</td><td>${fmtD(p.date)}</td><td>${esc(p.uname)}</td><td>${PM_LABELS[p.pm]||p.pm||'—'}</td><td>${inst?.uid===AU?`<button class="btn btn-xs btn-d" onclick="undoInstPay('${iid}','${p.id}')">↩️ Undo</button>`:'—'}</td></tr>`).join('')}</tbody></table>`
  document.getElementById('m-viewIP').style.display='flex'
}

// ─── SAVINGS ──────────────────────────────────────────────
function openAddSavToGoal(e,gid){
  CP(e);document.getElementById('sav-eid').value='';document.getElementById('sav-gid').value=gid||''
  document.getElementById('sav-amt').value='';document.getElementById('sav-note').value=''
  // Populate goal select
  const sel=document.getElementById('sav-goal')
  sel.innerHTML=S.goals.map(g=>`<option value="${g.id}" ${g.id===gid?'selected':''}>${g.icon} ${esc(g.title)}</option>`).join('')
  document.getElementById('sav-mtitle').textContent='🏦 Add to Savings';document.getElementById('sav-err').style.display='none'
  populateAcctSelect('sav-acct')
  const goal=S.goals.find(g=>g.id===gid)
  document.getElementById('sav-acct').value=(goal&&goal.connected&&goal.acctId)?goal.acctId:''
  renderSavGoalConnectNote()
  document.getElementById('m-addSav').style.display='flex'
}
function openEditSav(e,cid){
  CP(e);let found=null,foundG=null
  S.goals.forEach(g=>{const c=g.contributions.find(x=>x.id===cid);if(c){found=c;foundG=g}})
  if(!found)return
  document.getElementById('sav-eid').value=cid
  const sel=document.getElementById('sav-goal');sel.innerHTML=S.goals.map(g=>`<option value="${g.id}" ${g.id===foundG.id?'selected':''}>${g.icon} ${esc(g.title)}</option>`).join('')
  document.getElementById('sav-amt').value=found.amt;document.getElementById('sav-note').value=found.note||''
  document.getElementById('sav-mtitle').textContent='✏️ Edit Contribution';document.getElementById('sav-err').style.display='none'
  populateAcctSelect('sav-acct')
  document.getElementById('sav-acct').value=found.acctId||''
  renderSavGoalConnectNote()
  document.getElementById('m-addSav').style.display='flex'
}
async function saveSav(e){
  CP(e);const eid=document.getElementById('sav-eid').value,gid=document.getElementById('sav-goal').value,amt=parseFloat(document.getElementById('sav-amt').value),note=document.getElementById('sav-note').value.trim()
  const acctId=document.getElementById('sav-acct')?.value||null
  if(!amt||amt<=0){showErr('sav-err','Enter a valid amount');return}
  const goal=S.goals.find(g=>g.id===gid);if(!goal){showErr('sav-err','Goal not found');return}
  if(eid){
    if(SB_READY&&AU_SB_ID){
      const {error}=await _sb.from('savings_contributions').update({amount:amt,note,account_id:acctId||null}).eq('id',eid)
      if(error){showErr('sav-err',friendlyDbErr(error,'Failed to save'));return}
    }
    S.goals.forEach(g=>{const idx=g.contributions.findIndex(c=>c.id===eid);if(idx>-1)g.contributions[idx]={...g.contributions[idx],amt,note,acctId}});toast('Contribution updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&AU_SB_ID){
      const {data,error}=await _sb.from('savings_contributions').insert({goal_id:gid,user_id:AU_SB_ID,amount:amt,source:'manual',note,contribution_date:tod(),account_id:acctId||null}).select().single()
      if(error){showErr('sav-err',friendlyDbErr(error,'Failed to save'));return}
      if(data)newId=data.id
    }
    goal.contributions.unshift({id:newId,uid:AU,amt,source:'manual',note,date:tod(),acctId});toast(`${P(amt)} deposited to ${goal.title}! 🏦`)
  }
  cm('m-addSav')
  if(acctId)await loadAllDataFromSB(); else renderShared()
}
async function delSav(cid){
  let goal=null,entry=null
  S.goals.forEach(g=>{const c=g.contributions.find(x=>x.id===cid);if(c){goal=g;entry=c}})
  const hadAcct=entry&&entry.acctId
  if(SB_READY&&AU_SB_ID){
    const {error}=await _sb.from('savings_contributions').delete().eq('id',cid)
    if(error){toast(friendlyDbErr(error,'Failed to delete'),'⚠️');return}
  }
  S.goals.forEach(g=>{g.contributions=g.contributions.filter(c=>c.id!==cid)})
  toast('Contribution removed 🗑️'+(hadAcct?' — funds returned to My Accounts 💰':''))
  if(hadAcct)await loadAllDataFromSB(); else renderShared()
}
// Goal CRUD
function openEditGoal(e,gid){
  CP(e);const g=S.goals.find(x=>x.id===gid);if(!g)return
  document.getElementById('goal-eid').value=gid;document.getElementById('goal-title').value=g.title;document.getElementById('goal-icon').value=g.icon;document.getElementById('goal-target').value=g.target;document.getElementById('goal-color').value=g.color
  document.getElementById('goal-mtitle').textContent='✏️ Edit Goal';document.getElementById('goal-err').style.display='none'
  populateAcctSelect('goal-acct')
  setGoalConnect(!!g.connected)
  if(g.connected&&g.acctId)document.getElementById('goal-acct').value=g.acctId
  document.getElementById('m-newGoal').style.display='flex'
}
async function saveGoal(e){
  CP(e);const eid=document.getElementById('goal-eid').value,title=document.getElementById('goal-title').value.trim(),icon=document.getElementById('goal-icon').value.trim()||'🎯',target=parseFloat(document.getElementById('goal-target').value),color=document.getElementById('goal-color').value
  if(!title||!target){showErr('goal-err','Fill all fields');return}
  const connect=_goalConnect&&(S.accounts||[]).length>0
  const acctId=connect?document.getElementById('goal-acct')?.value:null
  if(connect&&!acctId){showErr('goal-err','Choose an account to connect to');return}
  if(eid){
    if(SB_READY&&AU_SB_ID){
      const {error}=await _sb.from('savings_goals').update({title,icon,target_amount:target,color,connected_to_accounts:connect,account_id:connect?acctId:null}).eq('id',eid)
      if(error){showErr('goal-err',friendlyDbErr(error,'Failed to save'));return}
    }
    const idx=S.goals.findIndex(g=>g.id===eid);if(idx>-1)S.goals[idx]={...S.goals[idx],title,icon,target,color,connected:connect,acctId:connect?acctId:null};toast('Goal updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&AU_SB_ID){
      const {data,error}=await _sb.from('savings_goals').insert({owner_id:AU_SB_ID,title,icon,target_amount:target,color,connected_to_accounts:connect,account_id:connect?acctId:null}).select().single()
      if(error){showErr('goal-err',friendlyDbErr(error,'Failed to save'));return}
      if(data)newId=data.id
    }
    S.goals.push({id:newId,title,icon,target,color,connected:connect,acctId:connect?acctId:null,contributions:[]});toast('Savings goal created! 🎯')
  }
  cm('m-newGoal');renderShared()
}
async function delGoal(gid){
  const g=S.goals.find(x=>x.id===gid)
  const wasConnected=g&&g.connected
  if(SB_READY&&AU_SB_ID)await sbDeleteGoal(gid)
  S.goals=S.goals.filter(g=>g.id!==gid)
  toast('Goal deleted 🗑️'+(wasConnected?' — funds returned to My Accounts 💰':''))
  if(wasConnected)await loadAllDataFromSB(); else renderShared()
}

// ─── MONTHLY DATE BUDGET ─────────────────────────────────
// Generate proper UUID v4 for Supabase (id column is uuid type)
function dbUid(){
  if(typeof crypto!=='undefined'&&crypto.randomUUID) return crypto.randomUUID()
  // Fallback UUID v4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){
    var r=Math.random()*16|0, v=c==='x'?r:(r&0x3|0x8)
    return v.toString(16)
  })
}

// Follows the EXACT same pattern as saveSavCat / renderISavings

const DB_DEFAULT_CATS=[
  {id:'dbc-food',  name:'Food Dates',  icon:'🍽️', color:'#e91e8c', limit:0},
  {id:'dbc-movie', name:'Movies',      icon:'🎬', color:'#9c27b0', limit:0},
  {id:'dbc-travel',name:'Travel Dates',icon:'✈️', color:'#2196f3', limit:0},
  {id:'dbc-gift',  name:'Gifts',       icon:'🎁', color:'#ff5722', limit:0},
  {id:'dbc-coffee',name:'Coffee Dates',icon:'☕', color:'#795548', limit:0},
  {id:'dbc-other', name:'Other',       icon:'💕', color:'#f06292', limit:0}
]

// Init S.dateBudget from localStorage on load
;(function(){
  try{
    const raw=localStorage.getItem('rk_db_v1')
    if(raw) S.dateBudget=JSON.parse(raw)
  }catch(e){}
  if(!S.dateBudget) S.dateBudget={customCats:[],overrides:{},expenses:[],funds:[],hidden:[],history:[]}
  if(!S.dateBudget.customCats) S.dateBudget.customCats=[]
  if(!S.dateBudget.overrides)  S.dateBudget.overrides={}
  if(!S.dateBudget.expenses)   S.dateBudget.expenses=[]
  if(!S.dateBudget.funds)      S.dateBudget.funds=[]
  if(!S.dateBudget.hidden)     S.dateBudget.hidden=[]
  if(!S.dateBudget.history)    S.dateBudget.history=[]
  // Migrate old period format (had 'name' field, no deadlineType)
  var _op=S.dateBudget.period
  if(_op && !_op.deadlineType){
    _op.deadlineType = _op.end ? 'date' : 'none'
    _op.days = null
  }
})()

function dbSave(){
  try{localStorage.setItem('rk_db_v1',JSON.stringify(S.dateBudget))}catch(e){}
}
function dbGetCats(){
  const hidden=S.dateBudget.hidden||[]
  const allCats=S.dateBudget.customCats||[]
  // If DB hasn't loaded yet, fallback to hardcoded defaults
  if(allCats.length===0){
    return DB_DEFAULT_CATS.filter(c=>!hidden.includes(c.id))
  }
  return allCats.filter(c=>!hidden.includes(c.id))
}
function dbCatSpent(cid){
  return (S.dateBudget.expenses||[]).filter(function(e){return e.catId===cid}).reduce(function(s,e){return s+(+e.amt||0)},0)
}
function dbTotalFunds(){return (S.dateBudget.funds||[]).reduce(function(s,f){return s+(+f.amt||0)},0)}
function dbTotalSpent(){return (S.dateBudget.expenses||[]).reduce(function(s,e){return s+(+e.amt||0)},0)}

// ── OPEN MODALS ─────────────────────────────────────────────
function openDateFund(e){
  document.getElementById('df-eid').value=''
  document.getElementById('df-amt').value=''
  document.getElementById('df-note').value=''
  document.getElementById('df-date').value=tod()
  document.getElementById('df-who').value='u1'
  var o1=document.getElementById('df-who-u1'); if(o1) o1.textContent=USERS.u1.name
  var o2=document.getElementById('df-who-u2'); if(o2) o2.textContent=USERS.u2.name
  document.getElementById('df-err').style.display='none'
  document.getElementById('df-title').textContent='💰 Add Funds to Date Budget'
  populateAcctSelect('df-acct')
  setDfConnect(false)
  document.getElementById('m-dateFund').style.display='flex'
}
function openDateCat(e){
  document.getElementById('dc-eid').value=''
  document.getElementById('dc-name').value=''
  document.getElementById('dc-icon').value='💕'
  document.getElementById('dc-limit').value=''
  document.getElementById('dc-color').value='#e91e8c'
  document.getElementById('dc-err').style.display='none'
  document.getElementById('dc-title').textContent='🏷️ New Date Category'
  document.getElementById('m-dateCat').style.display='flex'
}
function openDateCatModal(){openDateCat(null)}
function openDateCatEdit(e,cid){
  var cat=dbGetCats().find(function(c){return c.id===cid}); if(!cat)return
  document.getElementById('dc-eid').value=cid
  document.getElementById('dc-name').value=cat.name
  document.getElementById('dc-icon').value=cat.icon
  document.getElementById('dc-limit').value=cat.limit||''
  document.getElementById('dc-color').value=cat.color||'#e91e8c'
  document.getElementById('dc-err').style.display='none'
  document.getElementById('dc-title').textContent='✏️ Edit Category'
  document.getElementById('m-dateCat').style.display='flex'
}
function openDateExp(e,catId){
  document.getElementById('de-eid').value=''
  document.getElementById('de-desc').value=''
  document.getElementById('de-amt').value=''
  document.getElementById('de-note').value=''
  document.getElementById('de-date').value=tod()
  document.getElementById('de-who').value='u1'
  var o1=document.getElementById('de-who-u1'); if(o1) o1.textContent=USERS.u1.name
  var o2=document.getElementById('de-who-u2'); if(o2) o2.textContent=USERS.u2.name
  var sel=document.getElementById('de-cat')
  if(sel){
    var cats=dbGetCats()
    sel.innerHTML=cats.map(function(c){
      return '<option value="'+c.id+'"'+(c.id===catId?' selected':'')+'>'+c.icon+' '+c.name+'</option>'
    }).join('')
  }
  document.getElementById('de-err').style.display='none'
  document.getElementById('de-title').textContent='🍽️ Add Date Expense'
  var sb=document.getElementById('de-save-btn'); if(sb) sb.textContent='Add Expense'
  document.getElementById('m-dateExp').style.display='flex'
}
function openDateExpEdit(e,eid){
  var exp=(S.dateBudget.expenses||[]).find(function(x){return x.id===eid}); if(!exp)return
  document.getElementById('de-eid').value=eid
  document.getElementById('de-desc').value=exp.desc
  document.getElementById('de-amt').value=exp.amt
  document.getElementById('de-note').value=exp.note||''
  document.getElementById('de-date').value=exp.date
  document.getElementById('de-who').value=exp.who||'u1'
  var o1=document.getElementById('de-who-u1'); if(o1) o1.textContent=USERS.u1.name
  var o2=document.getElementById('de-who-u2'); if(o2) o2.textContent=USERS.u2.name
  var sel=document.getElementById('de-cat')
  if(sel){
    var cats=dbGetCats()
    sel.innerHTML=cats.map(function(c){
      return '<option value="'+c.id+'"'+(c.id===exp.catId?' selected':'')+'>'+c.icon+' '+c.name+'</option>'
    }).join('')
  }
  document.getElementById('de-err').style.display='none'
  document.getElementById('de-title').textContent='✏️ Edit Date Expense'
  var sb=document.getElementById('de-save-btn'); if(sb) sb.textContent='Save Changes'
  document.getElementById('m-dateExp').style.display='flex'
}

// ── SAVE FUNCTIONS (same pattern as saveSavCat / saveSavEntry) ──────────────
async function saveDateFund(e){
  var amt=parseFloat(document.getElementById('df-amt').value)
  var who=document.getElementById('df-who').value||'u1'
  var note=(document.getElementById('df-note').value||'').trim()
  var date=document.getElementById('df-date').value||tod()
  if(!amt||amt<=0){showErr('df-err','Enter a valid amount');return}
  var connect=_dfConnect&&(S.accounts||[]).length>0
  var acctId=connect?document.getElementById('df-acct')?.value:null
  if(connect&&!acctId){showErr('df-err','Choose an account to connect to');return}
  var entry={id:dbUid(),amt:amt,who:who,note:note,date:date,connected:connect,acctId:connect?acctId:null}
  if(SB_READY&&AU_SB_ID){
    var res=await _sb.from('date_budget_funds').insert({
      id:entry.id,user_id:AU_SB_ID,amount:amt,funded_by:who,
      note:note||null,fund_date:date,connected_to_accounts:connect,account_id:connect?acctId:null
    })
    if(res.error){console.error('fund insert error:',res.error);showErr('df-err',friendlyDbErr(res.error,'Failed to save'));return}
    if(res.data&&res.data[0]&&res.data[0].id) entry.id=res.data[0].id
  }
  S.dateBudget.funds.unshift(entry)
  dbSave()
  cm('m-dateFund')
  toast(P(amt)+' added to date fund! 💰')
  if(connect)await Promise.all([loadAllDataFromSB(),loadDateBudgetFromSB()]);
  renderDateBudget()
}

async function saveDateCat(e){
  var eid=document.getElementById('dc-eid').value
  var name=(document.getElementById('dc-name').value||'').trim()
  var icon=(document.getElementById('dc-icon').value||'').trim()||'💕'
  var limit=parseFloat(document.getElementById('dc-limit').value||'0')||0
  var color=document.getElementById('dc-color').value||'#e91e8c'
  if(!name){showErr('dc-err','Enter a category name');return}
  if(eid){
    // Edit existing — all cats are in customCats now (seeded from DB)
    var idx=-1
    for(var i=0;i<S.dateBudget.customCats.length;i++){
      if(S.dateBudget.customCats[i].id===eid){idx=i;break}
    }
    if(idx>-1){
      S.dateBudget.customCats[idx].name=name
      S.dateBudget.customCats[idx].icon=icon
      S.dateBudget.customCats[idx].limit=limit
      S.dateBudget.customCats[idx].color=color
    }
    if(SB_READY&&AU_SB_ID){
      var cup=await _sb.from('date_budget_categories').update({
        name:name,icon:icon,limit_amount:limit,color:color
      }).eq('id',eid)
      if(cup.error) console.error('cat update error:',cup.error)
      await refreshBudgetHistory()
    }
    toast('Category updated ✏️')
  }else{
    // New custom cat
    var newCat={id:dbUid(),name:name,icon:icon,limit:limit,color:color}
    if(SB_READY&&AU_SB_ID){
      var res2=await _sb.from('date_budget_categories').insert({
        id:newCat.id,user_id:AU_SB_ID,name:name,icon:icon,limit_amount:limit,color:color
      })
      if(res2.error){console.error('cat insert error:',res2.error);showErr('dc-err','DB error: '+res2.error.message);return}
      if(res2.data&&res2.data[0]&&res2.data[0].id) newCat.id=res2.data[0].id
    }
    S.dateBudget.customCats.push(newCat)
    toast('"'+name+'" added! 🏷️')
  }
  dbSave()
  cm('m-dateCat')
  renderDateBudget()
}

async function saveDateExp(e){
  var eid=document.getElementById('de-eid').value
  var desc=(document.getElementById('de-desc').value||'').trim()
  var amt=parseFloat(document.getElementById('de-amt').value||'0')
  var catId=document.getElementById('de-cat').value||'dbc-other'
  var who=document.getElementById('de-who').value||'u1'
  var date=document.getElementById('de-date').value||tod()
  var note=(document.getElementById('de-note').value||'').trim()
  if(!desc){showErr('de-err','Enter a description');return}
  if(!amt||amt<=0){showErr('de-err','Enter a valid amount');return}
  if(eid){
    // Edit existing
    for(var i=0;i<S.dateBudget.expenses.length;i++){
      if(S.dateBudget.expenses[i].id===eid){
        S.dateBudget.expenses[i].desc=desc
        S.dateBudget.expenses[i].amt=amt
        S.dateBudget.expenses[i].catId=catId
        S.dateBudget.expenses[i].who=who
        S.dateBudget.expenses[i].date=date
        S.dateBudget.expenses[i].note=note
        break
      }
    }
    if(SB_READY&&AU_SB_ID){
      var upd=await _sb.from('date_budget_expenses').update({
        description:desc,amount:amt,category_id:catId,paid_by:who,expense_date:date,note:note||null
      }).eq('id',eid)
      if(upd.error) console.error('exp update error:',upd.error)
    }
    toast('Expense updated ✏️')
  }else{
    var entry={id:dbUid(),desc:desc,amt:amt,catId:catId,who:who,date:date,note:note}
    if(SB_READY&&AU_SB_ID){
      var res3=await _sb.from('date_budget_expenses').insert({
        id:entry.id,user_id:AU_SB_ID,description:desc,amount:amt,
        category_id:catId,paid_by:who,expense_date:date,note:note||null
      })
      if(res3.error){console.error('exp insert error:',res3.error);showErr('de-err','DB error: '+res3.error.message);return}
      if(res3.data&&res3.data[0]&&res3.data[0].id) entry.id=res3.data[0].id
    }
    S.dateBudget.expenses.unshift(entry)
    toast('"'+desc+'" added! 💕')
  }
  dbSave()
  cm('m-dateExp')
  renderDateBudget()
}

// ── DELETE (same pattern as deleteSavCat / deleteSavEntry2) ─────────────────
async function deleteDateCat(cid){
  if(!confirm('Delete this category?')) return
  // All cats are now in customCats (seeded from DB), so always delete from DB
  S.dateBudget.customCats=(S.dateBudget.customCats||[]).filter(function(c){return c.id!==cid})
  if(SB_READY&&AU_SB_ID){
    var dr=await _sb.from('date_budget_categories').delete().eq('id',cid)
    if(dr.error) console.error('cat delete error:',dr.error)
  }
  dbSave()
  toast('Category removed 🗑️')
  renderDateBudget()
}
async function deleteDateExp(eid){
  if(!confirm('Remove this expense?')) return
  S.dateBudget.expenses=(S.dateBudget.expenses||[]).filter(function(e){return e.id!==eid})
  if(SB_READY&&AU_SB_ID) await _sb.from('date_budget_expenses').delete().eq('id',eid)
  dbSave()
  toast('Expense removed 🗑️')
  renderDateBudget()
}
async function deleteDateFund(fid){
  var fd=(S.dateBudget.funds||[]).find(function(f){return f.id===fid})
  var wasConnected=fd&&fd.connected
  if(!confirm('Remove this fund entry?'+(wasConnected?' Connected funds will be returned to My Accounts.':''))) return
  S.dateBudget.funds=(S.dateBudget.funds||[]).filter(function(f){return f.id!==fid})
  if(SB_READY&&AU_SB_ID) await _sb.from('date_budget_funds').delete().eq('id',fid)
  dbSave()
  toast('Fund entry removed 🗑️'+(wasConnected?' — funds returned to My Accounts 💰':''))
  if(wasConnected)await Promise.all([loadAllDataFromSB(),loadDateBudgetFromSB()])
  renderDateBudget()
}

// ── RENDER ──────────────────────────────────────────────────

function dbClickExp(btn){openDateExp(null,btn.dataset.cid)}
function dbClickEditCat(btn){openDateCatEdit(null,btn.dataset.cid)}
function dbClickDelCat(btn){deleteDateCat(btn.dataset.cid)}
function dbClickEditExp(btn){openDateExpEdit(null,btn.dataset.eid)}
function dbClickDelExp(btn){deleteDateExp(btn.dataset.eid)}
function dbClickDelFund(btn){deleteDateFund(btn.dataset.fid)}
function dbClickEditFund(btn){openEditFund(btn.dataset.fid)}
function renderDateBudget(){
  // Ensure state is initialized
  if(!S.dateBudget) S.dateBudget={}
  if(!S.dateBudget.customCats) S.dateBudget.customCats=[]
  if(!S.dateBudget.overrides)  S.dateBudget.overrides={}
  if(!S.dateBudget.expenses)   S.dateBudget.expenses=[]
  if(!S.dateBudget.funds)      S.dateBudget.funds=[]
  if(!S.dateBudget.hidden)     S.dateBudget.hidden=[]
  if(!S.dateBudget.history)    S.dateBudget.history=[]
  // Auto-archive expired period, then redraw
  dbCheckExpired().then(function(){
    dbRefreshPeriodTitle()
    dbRenderHistory()
    _renderDateBudgetBody()
  })
}

function _renderDateBudgetBody(){
  var total=dbTotalFunds(), spent=dbTotalSpent(), rem=Math.max(0,total-spent)
  var cats=dbGetCats()

  // Deadline stat card
  var p4=dbGetPeriod(), endDate4=dbCalcEndDate(p4)
  var dl4    = endDate4 ? Math.max(0,Math.ceil((new Date(endDate4+'T23:59:59')-new Date())/864e5)) : null
  var dlLbl4 = dl4===null ? 'No deadline' : dl4===0 ? 'Expired' : dl4+' days left'
  var dlCls4 = dl4!==null&&dl4<=5 ? 'dn' : 'du'

  // Stats
  var se=document.getElementById('db-stats')
  if(se) se.innerHTML=
    '<div class="sc" style="background:linear-gradient(135deg,#fce4ec,#f8bbd0);border:1.5px solid #f48fb1">'+
      '<div class="sc-ico">💰</div><div class="sc-lbl" style="color:#880e4f">Total Funds</div>'+
      '<div class="sc-val" style="color:#c2185b">'+P(total)+'</div>'+
      '<span class="sdelta du">added to date fund</span></div>'+
    '<div class="sc" style="background:linear-gradient(135deg,#fce4ec,#f8bbd0);border:1.5px solid #f06292">'+
      '<div class="sc-ico">🧾</div><div class="sc-lbl" style="color:#880e4f">Total Spent</div>'+
      '<div class="sc-val" style="color:#e91e8c">'+P(spent)+'</div>'+
      '<span class="sdelta dn">'+pct(spent,total||1)+'% used</span></div>'+
    '<div class="sc" style="background:linear-gradient(135deg,#e8f5e9,#c8e6c9);border:1.5px solid #a5d6a7">'+
      '<div class="sc-ico">💕</div><div class="sc-lbl" style="color:#1b5e20">Remaining</div>'+
      '<div class="sc-val" style="color:#2e7d32">'+P(rem)+'</div>'+
      '<span class="sdelta du">'+(rem>0?'available':'used up')+'</span></div>'+
    '<div class="sc" style="background:linear-gradient(135deg,#fce4ec,#f8bbd0);border:1.5px solid #f48fb1">'+
      '<div class="sc-ico">⏱️</div><div class="sc-lbl" style="color:#880e4f">Deadline</div>'+
      '<div class="sc-val" style="color:#c2185b">'+(dl4===null?'∞':dl4)+'</div>'+
      '<span class="sdelta '+dlCls4+'">'+dlLbl4+'</span></div>'

  // Category cards — using template literals exactly like renderISavings does
  var ce=document.getElementById('db-cats-list')
  if(ce){
    ce.innerHTML=(cats.length===0?'<div class="empty"><p>No categories</p></div>':
      cats.map(function(cat){
        var cs=dbCatSpent(cat.id), lim=cat.limit||0
        var pp=lim>0?Math.min(100,Math.round(cs/lim*100)):0
        var bar=lim>0?('<div class="pw" style="margin:8px 0"><div class="pf" style="width:'+pp+'%;background:'+cat.color+'"></div></div>'+
          '<div class="pmeta"><span>'+P(cs)+' spent</span><span>Limit '+P(lim)+'</span></div>')
          :''
        return '<div class="goal-card" style="border-left:4px solid '+cat.color+';padding:14px 16px">'+
          '<div class="goal-hd">'+
            '<div style="display:flex;align-items:center;gap:10px">'+
              '<div class="goal-icon" style="background:'+cat.color+'22;border:1.5px solid '+cat.color+'55;font-size:20px">'+cat.icon+'</div>'+
              '<div><div class="goal-title">'+esc(cat.name)+'</div>'+
              '<div class="goal-sub">'+(lim>0?'Limit: '+P(lim):'No limit set')+'</div></div>'+
            '</div>'+
            '<div style="text-align:right"><div style="font-size:16px;font-weight:800;color:'+cat.color+'">'+P(cs)+'</div>'+
            '<div style="font-size:10px;color:var(--txt3)">spent</div></div>'+
          '</div>'+bar+
          '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">'+
            '<button class="btn btn-sm" style="background:'+cat.color+';color:#fff;border-color:transparent" data-cid="'+cat.id+'" onclick="dbClickExp(this)">+ Expense</button>'+
            '<button class="btn btn-xs btn-g" data-cid="'+cat.id+'" onclick="dbClickEditCat(this)">✏️ Edit</button>'+
            '<button class="btn btn-xs btn-d" data-cid="'+cat.id+'" onclick="dbClickDelCat(this)">🗑️ Delete</button>'+
          '</div>'+
        '</div>'
      }).join(''))+
      '<button class="btn btn-p" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#e91e8c,#c2185b);border:none" onclick="openDateCat(event)">+ Add Custom Category</button>'
  }

  // Pie chart
  try{
    var cc=CC()
    var pd=cats.filter(function(c){return dbCatSpent(c.id)>0}).map(function(c){return{c:c,v:dbCatSpent(c.id)}})
    if(pd.length){
      mkChart('dbPie',{type:'doughnut',
        data:{labels:pd.map(function(x){return x.c.icon+' '+x.c.name}),
          datasets:[{data:pd.map(function(x){return x.v}),backgroundColor:pd.map(function(x){return x.c.color+'cc'}),borderWidth:2,borderColor:cc.bg2}]},
        options:{responsive:true,maintainAspectRatio:false,cutout:'65%',animation:{duration:400},
          plugins:{legend:{display:true,position:'right',labels:{color:cc.txt2,font:{size:11},usePointStyle:true,boxWidth:10,padding:8}},
          tooltip:{backgroundColor:cc.bg2,titleColor:cc.txt,bodyColor:cc.txt2}}}})
    }
  }catch(chartErr){}

  // Funding split
  var u1f=(S.dateBudget.funds||[]).filter(function(f){return f.who==='u1'}).reduce(function(s,f){return s+(+f.amt)},0)
  var u2f=(S.dateBudget.funds||[]).filter(function(f){return f.who==='u2'}).reduce(function(s,f){return s+(+f.amt)},0)
  var bf=(S.dateBudget.funds||[]).filter(function(f){return f.who==='both'}).reduce(function(s,f){return s+(+f.amt)},0)
  var sp=document.getElementById('dbContribSplit')
  if(sp){
    var rows=[{n:USERS.u1.name,av:USERS.u1.avatar,t:u1f+bf*.5},{n:USERS.u2.name,av:USERS.u2.avatar,t:u2f+bf*.5}]
    sp.innerHTML='<div style="margin-top:10px;padding-top:10px;border-top:1.5px solid var(--border)">'+
      '<div style="font-size:12px;font-weight:700;margin-bottom:8px;color:var(--pink)">💑 Funding Split</div>'+
      rows.map(function(r){
        return '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">'+
          '<span style="font-size:20px">'+r.av+'</span>'+
          '<div style="flex:1"><div style="font-size:12px;font-weight:600">'+esc(r.n)+'</div>'+
            '<div class="pw" style="margin-top:4px"><div class="pf" style="width:'+pct(r.t,total||1)+'%;background:linear-gradient(90deg,#f48fb1,#e91e8c)"></div></div></div>'+
          '<div style="font-size:13px;font-weight:700;color:var(--pink)">'+P(r.t)+'</div>'+
        '</div>'
      }).join('')+'</div>'
  }

  // Expense list
  var exps=(S.dateBudget.expenses||[]).slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'')})
  var ece=document.getElementById('db-exp-cnt'); if(ece) ece.textContent=exps.length+' entries'
  var ele=document.getElementById('db-exp-list')
  if(ele){
    if(!exps.length){
      ele.innerHTML='<div class="empty"><div class="empty-ico">🍽️</div><p>No expenses yet</p></div>'
    }else{
      ele.innerHTML=''
      exps.forEach(function(ex){
        var ecat=dbGetCats().find(function(c){return c.id===ex.catId})||{icon:'💕',name:'Other',color:'#f06292'}
        var ewho=ex.who==='both'?'Both 💑':ex.who==='u1'?USERS.u1.name:USERS.u2.name
        var row=document.createElement('div'); row.className='row'
        row.innerHTML=
          '<div class="rico" style="background:'+ecat.color+'22;font-size:18px">'+ecat.icon+'</div>'+
          '<div class="rinfo"><div class="rname">'+esc(ex.desc)+'</div>'+
            '<div class="rsub">'+fmtD(ex.date)+' · '+esc(ecat.name)+' · '+esc(ewho)+(ex.note?' · '+esc(ex.note):'')+'</div></div>'+
          '<div class="rright">'+
            '<div class="ramt" style="color:var(--pink)">−'+P(ex.amt)+'</div>'+
            '<div class="racts"></div>'+
          '</div>'
        var racts=row.querySelector('.racts')
        var editBtn=document.createElement('button')
        editBtn.className='btn btn-xs btn-g'
        editBtn.textContent='✏️'
        editBtn.onclick=(function(id){return function(){openDateExpEdit(null,id)}})(ex.id)
        var delBtn=document.createElement('button')
        delBtn.className='btn btn-xs btn-d'
        delBtn.textContent='🗑️'
        delBtn.onclick=(function(id){return function(){deleteDateExp(id)}})(ex.id)
        racts.appendChild(editBtn)
        racts.appendChild(delBtn)
        ele.appendChild(row)
      })
    }
  }
  // Fund list
  var fds=(S.dateBudget.funds||[]).slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'')})
  var fce=document.getElementById('db-fund-cnt'); if(fce) fce.textContent=fds.length+' entries'
  var fle=document.getElementById('db-fund-list')
  if(fle){
    if(!fds.length){
      fle.innerHTML='<div class="empty"><div class="empty-ico">💰</div><p>No funds added yet</p></div>'
    }else{
      fle.innerHTML=''
      fds.forEach(function(fd){
        var fwho=fd.who==='both'?'Both 💑':fd.who==='u1'?USERS.u1.name:USERS.u2.name
        var row=document.createElement('div'); row.className='row'
        row.innerHTML=
          '<div class="rico" style="background:var(--teal-bg)">💰</div>'+
          '<div class="rinfo"><div class="rname">Funds by '+esc(fwho)+(fd.connected?' <span class="badge ba" style="font-size:9px">🟢 connected</span>':'')+'</div>'+
            '<div class="rsub">'+fmtD(fd.date)+(fd.note?' · '+esc(fd.note):'')+'</div></div>'+
          '<div class="rright">'+
            '<div class="ramt" style="color:var(--teal)">+'+P(fd.amt)+'</div>'+
            '<div class="racts"></div>'+
          '</div>'
        var editFundBtn=document.createElement('button')
        editFundBtn.className='btn btn-xs btn-g'
        editFundBtn.textContent='✏️'
        editFundBtn.onclick=(function(id){return function(){openEditFund(id)}})(fd.id)
        row.querySelector('.racts').appendChild(editFundBtn)
        var delBtn=document.createElement('button')
        delBtn.className='btn btn-xs btn-d'
        delBtn.textContent='🗑️'
        delBtn.onclick=(function(id){return function(){deleteDateFund(id)}})(fd.id)
        row.querySelector('.racts').appendChild(delBtn)
        fle.appendChild(row)
      })
    }
  }

  // Report History (v6): all budget/limit/fund edits for the date budget
  var dbCatIds=cats.map(function(c){return c.id})
  var dbFundIds=(S.dateBudget.funds||[]).map(function(f){return f.id})
  var dbHistItems=(S.budgetHistory||[]).filter(function(h){
    return (h.srcType==='date_budget_category'&&dbCatIds.indexOf(h.srcId)>-1)
        || (h.srcType==='date_budget_fund'&&dbFundIds.indexOf(h.srcId)>-1)
  })
  var rhEl=document.getElementById('db-report-history')
  if(rhEl){
    rhEl.innerHTML=mkHistoryCard('db-rh',dbHistItems)
    renderBudgetHistoryList('db-rh')
  }
}

// ── PERIOD / HISTORY / EDIT FUND ────────────────────────────

function dbGetPeriod(){
  return S.dateBudget.period||null
}
function dbGetHistory(){
  return S.dateBudget.history||[]
}

// ── Compute end date from period settings ────────────────────
function dbCalcEndDate(p){
  if(!p) return null
  if(p.deadlineType==='date') return p.end||null
  if(p.deadlineType==='duration'&&p.days&&p.start) return addD(p.start, parseInt(p.days)-1)
  return null
}

// ── Deadline type toggle ─────────────────────────────────────
function selectDeadlineType(dtype){
  document.querySelectorAll('#dp-type-group .pm-btn').forEach(function(b){
    b.classList.toggle('sel', b.dataset.dtype===dtype)
  })
  var durWrap=document.getElementById('dp-duration-wrap')
  var dateWrap=document.getElementById('dp-date-wrap')
  if(durWrap)  durWrap.style.display  = dtype==='duration' ? 'block' : 'none'
  if(dateWrap) dateWrap.style.display = dtype==='date'     ? 'block' : 'none'
}

// ── Open Deadline modal ──────────────────────────────────────
function openDateDeadline(){
  var p=dbGetPeriod()||{}
  var dtype=p.deadlineType||'duration'
  var startEl=document.getElementById('dp-start')
  var daysEl=document.getElementById('dp-days')
  var endEl=document.getElementById('dp-end')
  var errEl=document.getElementById('dp-err')
  var archBtn=document.getElementById('dp-archive-btn')
  if(startEl) startEl.value = p.start||tod()
  if(daysEl)  daysEl.value  = p.days||30
  if(endEl)   endEl.value   = p.end||''
  if(errEl)   errEl.style.display='none'
  selectDeadlineType(dtype)
  // Show Archive Now only when there is active data to archive
  var hasData=(S.dateBudget.funds||[]).length>0||(S.dateBudget.expenses||[]).length>0
  if(archBtn) archBtn.style.display = hasData ? 'inline-flex' : 'none'
  document.getElementById('m-datePeriod').style.display='flex'
}
// Keep old name as alias so any cached onclick still works
function openDatePeriod(){ openDateDeadline() }

// ── Save deadline ────────────────────────────────────────────
async function saveDateDeadline(){
  var start = (document.getElementById('dp-start').value||tod()).trim()
  var selBtn = document.querySelector('#dp-type-group .pm-btn.sel')
  var dtype  = selBtn ? selBtn.dataset.dtype : 'duration'
  var days   = parseInt(document.getElementById('dp-days').value)||30
  var endDate= (document.getElementById('dp-end').value||'').trim()
  var errEl  = document.getElementById('dp-err')

  if(dtype==='duration'&&(!days||days<1)){
    errEl.textContent='Enter a duration in days (minimum 1)'
    errEl.style.display='block'; return
  }
  if(dtype==='date'&&!endDate){
    errEl.textContent='Pick a specific end date'
    errEl.style.display='block'; return
  }
  errEl.style.display='none'

  // Build / update the period object
  if(!S.dateBudget.period) S.dateBudget.period={}
  if(!S.dateBudget.period.id) S.dateBudget.period.id=dbUid()
  // Preserve start date if one already exists
  S.dateBudget.period.start        = S.dateBudget.period.start || start
  S.dateBudget.period.deadlineType = dtype
  S.dateBudget.period.days         = dtype==='duration' ? days : null
  S.dateBudget.period.end          = dtype==='date'     ? endDate : ''

  var computedEnd = dbCalcEndDate(S.dateBudget.period)

  // Save locally first so UI updates instantly
  dbSave()

  // Sync to Supabase
  if(SB_READY&&AU_SB_ID){
    var sbRes = await _sb.from('date_budget_periods').upsert({
      id:            S.dateBudget.period.id,
      user_id:       AU_SB_ID,
      name:          S.dateBudget.period.start,   // start date used as name
      start_date:    S.dateBudget.period.start,
      end_date:      computedEnd||null,
      duration_days: dtype==='duration' ? days : null,
      deadline_type: dtype,
      is_active:     true
    })
    if(sbRes.error) console.error('[saveDateDeadline] upsert error:', sbRes.error)
  }

  cm('m-datePeriod')
  var lbl = dtype==='none'     ? 'No deadline'
           : dtype==='duration' ? days+'-day cycle (ends '+fmtD(computedEnd)+')'
           :                      'Deadline: '+fmtD(endDate)
  toast('Deadline saved! '+lbl+' ⏱️')
  dbRefreshPeriodTitle()
  renderDateBudget()
}

// ── Archive current period now (manual) ─────────────────────
async function archiveDateBudgetNow(){
  var p=dbGetPeriod()
  if(!p){ cm('m-datePeriod'); return }
  if(!confirm('Archive the current date budget to History and start a fresh period?\n\nAll funds and expenses will be archived. Categories are kept.')) return
  cm('m-datePeriod')
  await dbDoArchive(p, 'manual')
  dbRefreshPeriodTitle()
  dbRenderHistory()
  renderDateBudget()
}

// ── Core archive: saves snapshot to localStorage + Supabase ──
async function dbDoArchive(p, reason){
  if(!S.dateBudget.history) S.dateBudget.history=[]
  var endDate   = dbCalcEndDate(p)
  var statusMap = {manual:'Archived', expired:'Expired', completed:'Completed'}
  var status    = statusMap[reason]||'Archived'
  var label     = (p.start ? fmtD(p.start) : 'Period')
                + (endDate  ? ' → '+fmtD(endDate) : '')
                + ' ('+status+')'
  var funds     = (S.dateBudget.funds||[]).length
  var exps      = (S.dateBudget.expenses||[]).length
  var snapshot  = {
    id:         dbUid(),
    name:       label,
    start:      p.start||tod(),
    end:        endDate||'',
    archivedAt: tod(),
    status:     status,
    deadlineType: p.deadlineType||'none',
    days:       p.days||null,
    totalFunds: dbTotalFunds(),
    totalSpent: dbTotalSpent(),
    funds:      funds,
    expenses:   exps
  }
  S.dateBudget.history.push(snapshot)
  S.dateBudget.funds    = []
  S.dateBudget.expenses = []
  // New period — preserve deadline type/days so it auto-repeats
  var newPeriodId = dbUid()
  S.dateBudget.period = {
    id:           newPeriodId,
    start:        tod(),
    deadlineType: p.deadlineType||'duration',
    days:         p.days||30,
    end:          ''
  }
  dbSave()   // persist to localStorage immediately

  // Supabase writes — each wrapped individually so one failure doesn't block the others
  if(SB_READY&&AU_SB_ID){

    // 1. Insert history row
    var hRes = await _sb.from('date_budget_history').insert({
      id:          snapshot.id,
      user_id:     AU_SB_ID,
      period_name: snapshot.name,
      start_date:  snapshot.start   || null,
      end_date:    snapshot.end     || null,
      archived_at: snapshot.archivedAt,
      total_funds: snapshot.totalFunds,
      total_spent: snapshot.totalSpent
    })
    if(hRes.error) console.error('[dbDoArchive] history insert error:', hRes.error)
    else console.log('[dbDoArchive] ✅ history row inserted')

    // 2. Deactivate old period row
    var dRes = await _sb.from('date_budget_periods')
      .update({is_active:false})
      .eq('user_id', AU_SB_ID)
      .eq('is_active', true)
    if(dRes.error) console.error('[dbDoArchive] deactivate period error:', dRes.error)

    // 3. Insert fresh period row
    var newEnd = dbCalcEndDate(S.dateBudget.period)
    var pRes = await _sb.from('date_budget_periods').insert({
      id:            newPeriodId,
      user_id:       AU_SB_ID,
      name:          tod(),
      start_date:    tod(),
      end_date:      newEnd||null,
      duration_days: S.dateBudget.period.days||null,
      deadline_type: S.dateBudget.period.deadlineType,
      is_active:     true
    })
    if(pRes.error) console.error('[dbDoArchive] new period insert error:', pRes.error)
    else console.log('[dbDoArchive] ✅ new period row inserted')

    // 4. Clear active funds/expenses from Supabase
    await _sb.from('date_budget_funds').delete().eq('user_id', AU_SB_ID)
    await _sb.from('date_budget_expenses').delete().eq('user_id', AU_SB_ID)
  }

  if(reason==='manual')  toast('Budget archived! Fresh period started 🎉')
  if(reason==='expired') toast('Deadline passed — budget auto-archived 📦')
}

// ── Auto-expire check (runs on every renderDateBudget) ───────
async function dbCheckExpired(){
  var p=dbGetPeriod()
  if(!p||!p.start) return
  var endDate=dbCalcEndDate(p)
  if(!endDate) return
  if(new Date() > new Date(endDate+'T23:59:59')){
    await dbDoArchive(p, 'expired')
  }
}

// ── Refresh period chip + subtitle ──────────────────────────
function dbRefreshPeriodTitle(){
  var p      = dbGetPeriod()
  var titleEl= document.getElementById('db-period-title')
  var subEl  = document.getElementById('db-period-sub')
  var chipEl = document.getElementById('db-period-chip')
  if(titleEl) titleEl.textContent='Monthly Date Budget 💑'
  if(!p||!p.start){
    if(subEl)  subEl.textContent='Shared budget for your dates & relationship activities'
    if(chipEl) chipEl.innerHTML=''
    return
  }
  var endDate=dbCalcEndDate(p)
  if(subEl){
    if(endDate) subEl.textContent='Started '+fmtD(p.start)+' · Deadline: '+fmtD(endDate)
    else        subEl.textContent='Started '+fmtD(p.start)+' · No deadline set'
  }
  if(!chipEl) return
  var total=dbTotalFunds(), spent=dbTotalSpent(), rem=Math.max(0,total-spent)
  var bp=pct(spent,total||1)
  if(endDate){
    var endD  =new Date(endDate+'T23:59:59')
    var now   =new Date()
    var dl    =Math.max(0,Math.ceil((endD-now)/864e5))
    var urg   =dl<=5
    var startD=p.start?new Date(p.start+'T12:00:00'):now
    var elapsed   =Math.max(0,Math.floor((now-startD)/864e5))
    var dailyAvg  =elapsed>0?spent/elapsed:0
    var totalDays =p.start?Math.max(1,Math.ceil((endD-startD)/864e5)):30
    var proj      =Math.round(dailyAvg*totalDays)
    var daysLabel =p.deadlineType==='duration'&&p.days
      ? p.days+'-day cycle'
      : fmtD(p.start)+' → '+fmtD(endDate)
    chipEl.innerHTML=
      '<div class="cdchip '+(urg?'urg':'')+'" style="margin-bottom:14px">'
        +'<div class="cd-num" style="'+(urg?'color:var(--danger)':'color:var(--pink)')+'">'+dl+'</div>'
        +'<div class="cd-txt">'
          +'<strong style="'+(urg?'color:var(--danger)':'')+'">days remaining · '+esc(daysLabel)+'</strong><br>'
          +'<span style="font-size:11px">Daily avg: '+P(dailyAvg)+'/day · Projected: '+P(proj)+'</span>'
          +(dl===0?'<br><span style="color:var(--danger);font-weight:700;font-size:12px">⚠️ Deadline reached — archiving now…</span>':'')
        +'</div>'
      +'</div>'
      +'<div class="card card-sm" style="margin-bottom:14px">'
        +'<div class="chd" style="margin-bottom:10px">'
          +'<span class="ctitle">💑 Date Budget Progress</span>'
          +'<span class="badge '+(bp>85?'bd':'ba')+'">'+bp+'% used</span>'
        +'</div>'
        +'<div class="pw" style="height:12px"><div class="pf '+(bp>85?'pfd':'pfp')+'" style="width:'+bp+'%"></div></div>'
        +'<div class="pmeta"><span>'+P(spent)+' spent</span><span>'+P(rem)+' remaining</span></div>'
      +'</div>'
  } else {
    chipEl.innerHTML=
      '<div class="cdchip" style="margin-bottom:14px">'
        +'<div class="cd-num">∞</div>'
        +'<div class="cd-txt">'
          +'<strong>No deadline · Started '+fmtD(p.start)+'</strong><br>'
          +'<span style="font-size:11px">Click ⏱️ Deadline to set a deadline</span>'
        +'</div>'
      +'</div>'
  }
}

// ── Render history section ───────────────────────────────────
function dbRenderHistory(){
  var hist   = dbGetHistory()
  var cntEl  = document.getElementById('db-history-cnt')
  var listEl = document.getElementById('db-history-list')
  if(cntEl) cntEl.textContent=hist.length+' period'+(hist.length!==1?'s':'')
  var card=document.getElementById('db-history-card')
  if(card) card.style.display = hist.length===0 ? 'none' : 'block'
  if(!listEl) return
  if(!hist.length){ listEl.innerHTML=''; return }
  listEl.innerHTML=[...hist].reverse().map(function(h){
    var rem   =Math.max(0,(h.totalFunds||0)-(h.totalSpent||0))
    var stBadge=h.status==='Expired'   ? '<span style="background:rgba(231,76,60,.12);color:var(--danger);border:1px solid rgba(231,76,60,.3);border-radius:6px;padding:2px 7px;font-size:10px;font-weight:700">⏰ Expired</span>'
               :h.status==='Completed' ? '<span style="background:rgba(46,204,113,.12);color:#27ae60;border:1px solid rgba(46,204,113,.3);border-radius:6px;padding:2px 7px;font-size:10px;font-weight:700">✅ Completed</span>'
               :                         '<span style="background:rgba(52,152,219,.12);color:#2980b9;border:1px solid rgba(52,152,219,.3);border-radius:6px;padding:2px 7px;font-size:10px;font-weight:700">📦 Archived</span>'
    return '<div style="border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;margin-bottom:10px;background:var(--bg2)">'
      +'<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:6px;margin-bottom:8px">'
        +'<div style="flex:1;min-width:0">'
          +'<div style="font-size:14px;font-weight:700;color:var(--pink);margin-bottom:4px">'+esc(h.name||'Archived Period')+'</div>'
          +'<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'
            +stBadge
            +'<span style="font-size:11px;color:var(--txt3)">📦 '+fmtD(h.archivedAt||h.end||tod())+'</span>'
          +'</div>'
        +'</div>'
      +'</div>'
      +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'
        +'<div style="flex:1;min-width:80px;background:var(--bg3);border-radius:8px;padding:8px;text-align:center">'
          +'<div style="font-size:10px;color:var(--txt3);text-transform:uppercase;letter-spacing:.5px">Funds</div>'
          +'<div style="font-size:14px;font-weight:800;color:var(--pink)">'+P(h.totalFunds||0)+'</div></div>'
        +'<div style="flex:1;min-width:80px;background:var(--bg3);border-radius:8px;padding:8px;text-align:center">'
          +'<div style="font-size:10px;color:var(--txt3);text-transform:uppercase;letter-spacing:.5px">Spent</div>'
          +'<div style="font-size:14px;font-weight:800;color:var(--danger)">'+P(h.totalSpent||0)+'</div></div>'
        +'<div style="flex:1;min-width:80px;background:var(--bg3);border-radius:8px;padding:8px;text-align:center">'
          +'<div style="font-size:10px;color:var(--txt3);text-transform:uppercase;letter-spacing:.5px">Saved</div>'
          +'<div style="font-size:14px;font-weight:800;color:var(--teal)">'+P(rem)+'</div></div>'
      +'</div>'
      +'<div style="font-size:11px;color:var(--txt3);margin-top:8px">'
        +((h.expenses||0)+' expense'+(h.expenses!==1?'s':'')+' · '+(h.funds||0)+' fund entr'+(h.funds!==1?'ies':'y'))
      +'</div>'
    +'</div>'
  }).join('')
}

// Edit Fund entry
function openEditFund(fid){
  var fd=(S.dateBudget.funds||[]).find(function(f){return f.id===fid}); if(!fd)return
  document.getElementById('def-fid').value=fid
  document.getElementById('def-amt').value=fd.amt
  document.getElementById('def-note').value=fd.note||''
  document.getElementById('def-date').value=fd.date
  document.getElementById('def-who').value=fd.who||'u1'
  var o1=document.getElementById('def-who-u1');if(o1) o1.textContent=USERS.u1.name
  var o2=document.getElementById('def-who-u2');if(o2) o2.textContent=USERS.u2.name
  document.getElementById('def-err').style.display='none'
  populateAcctSelect('def-acct')
  setDefConnect(!!fd.connected)
  if(fd.connected&&fd.acctId)document.getElementById('def-acct').value=fd.acctId
  document.getElementById('m-dateEditFund').style.display='flex'
}
async function saveEditFund(){
  var fid=document.getElementById('def-fid').value
  var amt=parseFloat(document.getElementById('def-amt').value)
  var who=document.getElementById('def-who').value||'u1'
  var note=(document.getElementById('def-note').value||'').trim()
  var date=document.getElementById('def-date').value||tod()
  if(!amt||amt<=0){document.getElementById('def-err').textContent='Enter a valid amount';document.getElementById('def-err').style.display='block';return}
  var connect=_defConnect&&(S.accounts||[]).length>0
  var acctId=connect?document.getElementById('def-acct')?.value:null
  if(connect&&!acctId){document.getElementById('def-err').textContent='Choose an account to connect to';document.getElementById('def-err').style.display='block';return}
  if(SB_READY&&AU_SB_ID){
    var upd=await _sb.from('date_budget_funds').update({
      amount:amt,funded_by:who,note:note||null,fund_date:date,
      connected_to_accounts:connect,account_id:connect?acctId:null
    }).eq('id',fid)
    if(upd.error){document.getElementById('def-err').textContent=friendlyDbErr(upd.error,'Failed to save');document.getElementById('def-err').style.display='block';return}
    await refreshBudgetHistory()
  }
  var idx=-1
  for(var i=0;i<(S.dateBudget.funds||[]).length;i++){
    if(S.dateBudget.funds[i].id===fid){idx=i;break}
  }
  if(idx>-1){
    S.dateBudget.funds[idx].amt=amt
    S.dateBudget.funds[idx].who=who
    S.dateBudget.funds[idx].note=note
    S.dateBudget.funds[idx].date=date
    S.dateBudget.funds[idx].connected=connect
    S.dateBudget.funds[idx].acctId=connect?acctId:null
  }
  dbSave()
  cm('m-dateEditFund')
  toast('Fund entry updated ✏️')
  if(SB_READY&&AU_SB_ID)await Promise.all([loadAllDataFromSB(),loadDateBudgetFromSB()])
  renderDateBudget()
}

// Lightweight re-fetch of the report history log (used after budget/fund/limit edits)
async function refreshBudgetHistory(){
  if(!SB_READY||!AU_SB_ID)return
  let rows
  try {rows=await sbCall(sbLoadBudgetHistory())} catch(err){flagLoad('financial records',true);return}
  S.budgetHistory=(rows||[]).map(h=>({id:h.id,uid:h.user_id===AU_SB_ID?'u1':'u2',srcType:h.source_type,srcId:h.source_id,label:h.source_label,changeType:h.change_type,prev:parseFloat(h.previous_amount)||0,next:parseFloat(h.new_amount)||0,diff:parseFloat(h.difference)||0,createdAt:h.created_at}))
}


// ── SUPABASE LOAD on login ───────────────────────────────────
let dateLoadVersion=0
async function loadDateBudgetFromSB(){
  if (!SB_READY || !AU_SB_ID) return
  const version=++dateLoadVersion, owner=AU_SB_ID
  const obsolete=()=>version!==dateLoadVersion || owner!==AU_SB_ID
  const fetchRows=query=>sbCall(query.throwOnError()).then(result=>result.data||[])
  const categories=()=>fetchRows(_sb.from('date_budget_categories').select('*').order('created_at'))
  try {
    let [cats,expenses,funds,history,periods]=await Promise.all([
      categories(),
      fetchRows(_sb.from('date_budget_expenses').select('*').order('expense_date',{ascending:false})),
      fetchRows(_sb.from('date_budget_funds').select('*').order('fund_date',{ascending:false})),
      fetchRows(_sb.from('date_budget_history').select('*').order('created_at',{ascending:false})),
      fetchRows(_sb.from('date_budget_periods').select('*').eq('is_active',true).order('created_at',{ascending:false}).limit(1))
    ])
    if(obsolete()) return
    if(!cats.length){
      await sbCall(dbSeedDefaultCats())
      if(obsolete()) return
      cats=await categories()
      if(obsolete()) return
    }
    const period=periods[0]
    S.dateBudget={...S.dateBudget,
      customCats:cats.map(c=>({id:c.id,name:c.name,icon:c.icon||'💕',limit:+c.limit_amount||0,color:c.color||'#e91e8c'})),
      expenses:expenses.map(e=>({id:e.id,desc:e.description,amt:+e.amount||0,catId:e.category_id||'dbc-other',who:e.paid_by||'u1',date:e.expense_date,note:e.note||''})),
      funds:funds.map(f=>({id:f.id,amt:+f.amount||0,who:f.funded_by||'u1',note:f.note||'',date:f.fund_date,connected:!!f.connected_to_accounts,acctId:f.account_id||null})),
      history:history.map(h=>({id:h.id,name:h.period_name,start:h.start_date,end:h.end_date,archivedAt:h.archived_at,totalFunds:+h.total_funds||0,totalSpent:+h.total_spent||0,funds:0,expenses:0})),
      period:period?{id:period.id,start:period.start_date,deadlineType:period.deadline_type||(period.duration_days?'duration':period.end_date?'date':'none'),days:period.duration_days||null,end:period.end_date||''}:null
    }
    dbSave()
    flagLoad('date budget',false)
    if(CUR==='datebudget') renderPage(CUR)
  } catch(err){
    if(!obsolete()){flagLoad('date budget',true);console.warn('Date budget load failed',err)}
  }
}

async function dbSeedDefaultCats(){
  // Seed all 6 default categories into Supabase for this user (runs once on first login)
  var toInsert=DB_DEFAULT_CATS.map(function(c){
    return{
      id:dbUid(),
      user_id:AU_SB_ID,
      name:c.name,
      icon:c.icon,
      color:c.color,
      limit_amount:0
    }
  })
  var res=await _sb.from('date_budget_categories').insert(toInsert)
  if(res.error) throw res.error
  else console.log('✅ Default date budget categories seeded to Supabase')
}


// ─── CATEGORIES ───────────────────────────────────────────
function openEditCat(e,cid){
  CP(e);const c=S.cats.find(x=>x.id===cid);if(!c)return
  document.getElementById('cat-eid').value=cid;document.getElementById('cat-name').value=c.name;document.getElementById('cat-icon').value=c.icon;document.getElementById('cat-color').value=c.color
  document.getElementById('cat-mtitle').textContent='✏️ Edit Category';document.getElementById('cat-err').style.display='none'
  document.getElementById('m-addCat').style.display='flex'
}
async function saveCat(e){
  CP(e);const eid=document.getElementById('cat-eid').value,rawName=document.getElementById('cat-name').value.trim(),icon=document.getElementById('cat-icon').value.trim()||rawName.match(/^\p{Emoji}/u)?.[0]||'🏷️',color=document.getElementById('cat-color').value
  if(!rawName){showErr('cat-err','Enter a category name');return}
  if(eid){
    if(SB_READY&&AU_SB_ID)await _sb.from('categories').update({name:rawName,icon,color}).eq('id',eid)
    const idx=S.cats.findIndex(c=>c.id===eid);if(idx>-1)S.cats[idx]={...S.cats[idx],name:rawName,icon,color};toast('Category updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&AU_SB_ID){const saved=await _sb.from('categories').insert({user_id:AU_SB_ID,name:rawName,icon,color}).select().single();if(saved.data)newId=saved.data.id}
    S.cats.push({id:newId,name:rawName,icon,color});toast('Category created! 🏷️')
  }
  cm('m-addCat');renderCats()
}
function delCat(cid){
  const fb=S.cats.find(c=>c.name==='Other')?.id||S.cats[0]?.id
  S.cats=S.cats.filter(c=>c.id!==cid);['u1','u2'].forEach(u=>(S.expenses[u]||[]).forEach(e=>{if(e.catId===cid)e.catId=fb}))
  toast('Category deleted 🗑️');renderCats()
}

// ─── TODO ─────────────────────────────────────────────────
// ─── TODO CATEGORY HELPERS ────────────────────────────────
function toggleTodoCustCat(){
  const v=document.getElementById('todo-cat')?.value
  const wrap=document.getElementById('todo-custcat-wrap')
  if(wrap)wrap.style.display=(v==='other'?'block':'none')
}
function toggleSchedCustType(){
  const v=document.getElementById('sched-type')?.value
  const wrap=document.getElementById('sched-custtype-wrap')
  if(wrap)wrap.style.display=(v==='other'?'block':'none')
}

// Map category value → display label (supports custCat)
const TODO_CAT_LABELS={
  school:'🎓 School',personal:'👤 Personal',finance:'💰 Finance',
  couple:'💑 Couple',work:'💼 Work',health:'💊 Health',other:'✨ Other'
}
function todoDisplayCat(t){
  if(t.cat==='other'&&t.custCat)return t.custCat
  return TODO_CAT_LABELS[t.cat]||'✨ Other'
}

const SCHED_TYPE_LABELS={
  online:'💻 Online',onsite:'🏫 On-site',lab:'🔬 Lab',study:'📖 Study',other:'✨ Other'
}
function schedDisplayType(s){
  if(s.type==='other'&&s.custType)return s.custType
  return SCHED_TYPE_LABELS[s.type]||'📚 Class'
}

async function saveTodo(e){
  CP(e)
  const eid=document.getElementById('todo-eid').value
  const title=document.getElementById('todo-title').value.trim()
  const due=document.getElementById('todo-due').value
  const pri=document.getElementById('todo-pri').value
  const notes=document.getElementById('todo-notes').value.trim()
  const cat=document.getElementById('todo-cat').value
  const custCat=cat==='other'?(document.getElementById('todo-custcat')?.value?.trim()||''):''
  const tu=S._todoUser==='mine'?AU:(AU==='u1'?'u2':'u1')
  const sbUserId=tu==='u1'?AU_SB_ID:AU_PARTNER_ID
  if(!title){showErr('todo-err','Enter a task title');return}
  if(eid){
    if(SB_READY&&sbUserId)await sbUpdateTodo(eid,{title,due_date:due||null,priority:pri,notes,category:cat,custom_cat:custCat})
    const idx=S.todos.findIndex(t=>t.id===eid)
    if(idx>-1)S.todos[idx]={...S.todos[idx],title,due,pri,notes,cat,custCat}
    toast('Task updated ✏️')
  } else {
    let newId=uid()
    if(SB_READY&&sbUserId){
      const saved=await sbCreateTodo({user_id:sbUserId,title,due_date:due||null,priority:pri,notes,category:cat,custom_cat:custCat,is_done:false})
      if(saved)newId=saved.id; else{showErr('todo-err','Failed to save');return}
    }
    S.todos.push({id:newId,title,due,pri,cat,custCat,notes,done:false,uid:tu})
    toast('Task added! ✅')
  }
  cm('m-addTodo');renderTodo()
}

function openEditTodo(e,id){
  CP(e)
  const t=S.todos.find(x=>x.id===id);if(!t)return
  document.getElementById('todo-eid').value=id
  document.getElementById('todo-title').value=t.title
  document.getElementById('todo-due').value=t.due||''
  document.getElementById('todo-pri').value=t.pri||'mid'
  document.getElementById('todo-notes').value=t.notes||''
  const catEl=document.getElementById('todo-cat')
  if(catEl)catEl.value=t.cat||'personal'
  const custWrap=document.getElementById('todo-custcat-wrap')
  const custInp=document.getElementById('todo-custcat')
  if(custWrap)custWrap.style.display=(t.cat==='other'?'block':'none')
  if(custInp)custInp.value=t.custCat||''
  document.getElementById('todo-mtitle').textContent='✏️ Edit Task'
  document.getElementById('todo-err').style.display='none'
  document.getElementById('m-addTodo').style.display='flex'
}
async function delTodo(id){if(SB_READY&&AU_SB_ID)await sbDeleteTodo(id);S.todos=S.todos.filter(t=>t.id!==id);toast('Task deleted 🗑️');renderTodo()}

// ─── FX ───────────────────────────────────────────────────
const CATS_FX=['🐱','😺','😸','🐾','✨','🎀','💕','🌸','🐈','🌺']
function CP(e){if(!e?.clientX)return;const el=document.createElement('div');el.className='catpop';el.textContent=CATS_FX[Math.floor(Math.random()*CATS_FX.length)];el.style.left=(e.clientX+(Math.random()*20-10))+'px';el.style.top=(e.clientY-14)+'px';document.body.appendChild(el);setTimeout(()=>el.remove(),750)}
function toast(msg,icon='✅'){const el=document.createElement('div');el.className='toast';el.innerHTML=`<span>${icon}</span><span>${esc(msg)}</span>`;document.body.appendChild(el);setTimeout(()=>{el.style.transition='opacity .25s';el.style.opacity='0';setTimeout(()=>el.remove(),260)},2800)}
function showErr(id,msg){const el=document.getElementById(id);if(el){el.textContent=msg;el.style.display='block'}}

// ─── INIT ─────────────────────────────────────────────────

// ═══════════════════════════════════════════════════
//  WALLET — no-time-limit money tracker
// ═══════════════════════════════════════════════════

function openAddTxn(scope, type){
  S._ctx = scope
  document.getElementById('txn-scope').value = scope
  document.getElementById('txn-desc').value = ''
  document.getElementById('txn-amt').value = ''
  document.getElementById('txn-cat').value = ''
  document.getElementById('txn-date').value = tod()
  const errEl = document.getElementById('txn-err')
  if(errEl) errEl.style.display = 'none'
  setTxnType(type || 'income')
  document.getElementById('m-addTxn').style.display = 'flex'
  const titleEl = document.querySelector('#m-addTxn .mtitle')
  if(titleEl) titleEl.textContent = scope === 'mine' ? '💵 Add to My Wallet' : '👛 Add to Partner Wallet'
}

let _txnType = 'income'
function setTxnType(t){
  _txnType = t
  const bi = document.getElementById('txn-type-income')
  const be = document.getElementById('txn-type-expense')
  if(bi) { bi.className = t === 'income' ? 'btn btn-p' : 'btn btn-g' }
  if(be) { be.className = t === 'expense' ? 'btn btn-p' : 'btn btn-g' }
}

async function saveWalletTxn(e){
  CP(e)
  const scope = document.getElementById('txn-scope').value || 'mine'
  const uid2 = scope === 'mine' ? AU : (AU === 'u1' ? 'u2' : 'u1')
  const desc = document.getElementById('txn-desc').value.trim()
  const amt  = parseFloat(document.getElementById('txn-amt').value)
  const date = document.getElementById('txn-date').value
  const cat  = document.getElementById('txn-cat').value.trim()
  if(!desc || !amt || amt <= 0 || !date){ showErr('txn-err','Fill all required fields'); return }
  const sbUserId = uid2 === 'u1' ? AU_SB_ID : AU_PARTNER_ID
  const txn = { id: uid(), uid: uid2, desc, amt, type: _txnType, date, cat }
  // Save to Supabase
  if(SB_READY && sbUserId){
    const { data, error } = await _sb.from('wallet_transactions').insert({
      user_id: sbUserId, description: desc, amount: amt,
      type: _txnType, transaction_date: date, category: cat || null
    }).select().single()
    if(error){ showErr('txn-err','Failed to save. Check Supabase.'); return }
    if(data) txn.id = data.id
  }
  if(!S.wallet[uid2]) S.wallet[uid2] = []
  S.wallet[uid2].unshift(txn)
  cm('m-addTxn')
  toast(`Transaction saved! ${_txnType === 'income' ? '💚' : '❤️'}`)
  renderWallet(scope)
}

async function deleteWalletTxn(scope, tid){
  const uid2 = scope === 'mine' ? AU : (AU === 'u1' ? 'u2' : 'u1')
  if(!confirm('Delete this transaction?')) return
  if(SB_READY && AU_SB_ID){
    await _sb.from('wallet_transactions').delete().eq('id', tid)
  }
  S.wallet[uid2] = (S.wallet[uid2] || []).filter(t => t.id !== tid)
  toast('Transaction deleted 🗑️')
  renderWallet(scope)
}

// ── Load wallet transactions from Supabase ──────────────
async function sbLoadWalletTxns(userId){
  if(!SB_READY) return []
  const { data, error } = await _sb.from('wallet_transactions')
    .select('*').eq('user_id', userId).order('transaction_date', { ascending: false })
  if(error) throw error
  return data || []
}



// ═══════════════════════════════════════════════════
//  WALLET SUB-CATEGORIES
// ═══════════════════════════════════════════════════
let _wTxnType = 'income'
function setWTxnType(t){
  _wTxnType=t
  document.getElementById('wtxn-income').className=t==='income'?'btn btn-p':'btn btn-g'
  document.getElementById('wtxn-expense').className=t==='expense'?'btn btn-p':'btn btn-g'
}
function openAddWalletSub(){
  document.getElementById('wsub-eid').value=''
  document.getElementById('wsub-name').value=''
  document.getElementById('wsub-balance').value='0'
  document.getElementById('wsub-type').value='💵 Cash'
  const errEl=document.getElementById('wsub-err');if(errEl)errEl.style.display='none'
  const sb=document.getElementById('wsub-save-btn');if(sb)sb.textContent='Create'
  document.querySelector('#m-addWalletSub .mtitle').textContent='💵 New Wallet'
  document.getElementById('m-addWalletSub').style.display='flex'
}
function openEditWalletSub(wid){
  const w=S.walletSubs.find(x=>x.id===wid);if(!w)return
  document.getElementById('wsub-eid').value=wid
  document.getElementById('wsub-name').value=w.name
  document.getElementById('wsub-balance').value=w.openingBalance||0
  document.getElementById('wsub-type').value=w.type
  const sb=document.getElementById('wsub-save-btn');if(sb)sb.textContent='Save Changes'
  document.querySelector('#m-addWalletSub .mtitle').textContent='✏️ Edit Wallet'
  document.getElementById('m-addWalletSub').style.display='flex'
}
async function saveWalletSub(e){
  CP(e)
  const eid=document.getElementById('wsub-eid')?.value
  const name=document.getElementById('wsub-name').value.trim()
  const type=document.getElementById('wsub-type').value
  const openingBal=parseFloat(document.getElementById('wsub-balance').value)||0
  if(!name){showErr('wsub-err','Name is required');return}
  if(eid){
    const w=S.walletSubs.find(x=>x.id===eid);if(!w){showErr('wsub-err','Not found');return}
    w.name=name;w.type=type;w.openingBalance=openingBal
    if(SB_READY&&AU_SB_ID)await _sb.from('financial_accounts').update({name,account_type:type,opening_balance:openingBal}).eq('id',eid)
    cm('m-addWalletSub');toast(`"${name}" updated! ✏️`);renderWallet('mine');return
  }
  const w={id:uid(),name,type,openingBalance:openingBal,transactions:[]}
  if(SB_READY&&AU_SB_ID){
    const {data,error}=await _sb.from('financial_accounts').insert({
      user_id:AU_SB_ID,name,account_type:type,opening_balance:openingBal,account_section:'wallet'
    }).select().single()
    if(error){showErr('wsub-err','Failed to save. Run the Accounts SQL patch first.');return}
    if(data)w.id=data.id
  }
  S.walletSubs.push(w)
  cm('m-addWalletSub');toast(`"${name}" wallet created! 💵`);renderWallet('mine')
}
async function deleteWalletSub(wid){
  if(!confirm('Delete this wallet and all its transactions?'))return
  if(SB_READY&&AU_SB_ID)await _sb.from('financial_accounts').delete().eq('id',wid)
  S.walletSubs=S.walletSubs.filter(w=>w.id!==wid)
  toast('Wallet deleted 🗑️');renderWallet('mine')
}
function openAddWalletTxn(wid,type){
  document.getElementById('wtxn-wid').value=wid
  document.getElementById('wtxn-desc').value=''
  document.getElementById('wtxn-amt').value=''
  document.getElementById('wtxn-cat').value=''
  document.getElementById('wtxn-date').value=tod()
  const errEl=document.getElementById('wtxn-err');if(errEl)errEl.style.display='none'
  setWTxnType(type||'income')
  document.getElementById('m-addWalletTxn').style.display='flex'
}
async function saveWalletSubTxn(e){
  CP(e)
  const wid=document.getElementById('wtxn-wid').value
  const desc=document.getElementById('wtxn-desc').value.trim()
  const amt=parseFloat(document.getElementById('wtxn-amt').value)
  const date=document.getElementById('wtxn-date').value
  const cat=document.getElementById('wtxn-cat').value.trim()
  if(!desc||!amt||amt<=0||!date){showErr('wtxn-err','Fill all required fields');return}
  const w=S.walletSubs.find(x=>x.id===wid);if(!w){showErr('wtxn-err','Wallet not found');return}
  const txn={id:uid(),wid,desc,amt,type:_wTxnType,date,cat}
  if(SB_READY&&AU_SB_ID){
    const {data,error}=await _sb.from('account_transactions').insert({
      account_id:wid,user_id:AU_SB_ID,description:desc,amount:amt,
      type:_wTxnType,transaction_date:date,category:cat||null
    }).select().single()
    if(error){showErr('wtxn-err','Failed to save');return}
    if(data)txn.id=data.id
  }
  if(!w.transactions)w.transactions=[]
  w.transactions.unshift(txn)
  cm('m-addWalletTxn');toast(`Transaction saved! ${_wTxnType==='income'?'💚':'❤️'}`);renderWallet('mine')
}
async function deleteWalletTxn2(wid,tid){
  if(!confirm('Delete this transaction?'))return
  const w=S.walletSubs.find(x=>x.id===wid);if(!w)return
  if(SB_READY&&AU_SB_ID)await _sb.from('account_transactions').delete().eq('id',tid)
  w.transactions=(w.transactions||[]).filter(t=>t.id!==tid)
  toast('Transaction deleted 🗑️');renderWallet('mine')
}
function renderWallet(scope){
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const u=USERS[uid2]
  const el=document.getElementById(scope==='mine'?'mymoney-content':'partnermoney-content')
  const titleEl=document.getElementById(scope==='mine'?'mymoney-title':'partnermoney-title')
  if(titleEl)titleEl.textContent=`${u.name}'s Wallet 💵`
  if(!el)return
  const wallets=scope==='mine'?S.walletSubs:[]
  const grandBal=wallets.reduce((s,w)=>{
    const txns=w.transactions||[]
    const inc=txns.filter(t=>t.type==='income').reduce((x,t)=>x+t.amt,0)
    const exp=txns.filter(t=>t.type==='expense').reduce((x,t)=>x+t.amt,0)
    return s+(w.openingBalance||0)+inc-exp
  },0)
  el.innerHTML=`
    <div class="wallet-hero">
      <div class="wallet-label">Total Wallet Balance</div>
      <div class="wallet-bal">${P(grandBal)}</div>
      <div class="wallet-sub"><span>💳 ${wallets.length} wallet${wallets.length!==1?'s':''}</span></div>
    </div>
    ${wallets.length===0
      ?`<div class="card"><div class="empty"><div class="empty-ico">💵</div><div class="empty-t">No wallets yet</div><p>Tap "+ New Wallet" to create your first wallet category!</p></div></div>`
      :wallets.map(w=>{
          const txns=w.transactions||[]
          const inc=txns.filter(t=>t.type==='income').reduce((s,t)=>s+t.amt,0)
          const exp=txns.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amt,0)
          const bal=(w.openingBalance||0)+inc-exp
          const sorted=[...txns].sort((a,b)=>b.date.localeCompare(a.date))
          return `<div class="wsub-card">
            <div class="wsub-hd">
              <div class="wsub-icon" style="background:var(--pink-soft,#f5e0ea)">${w.type?.split(' ')[0]||'💵'}</div>
              <div class="wsub-info">
                <div class="wsub-name">${esc(w.name)} <span style="font-size:11px;color:var(--txt3);font-weight:400">${w.type}</span></div>
                <div class="wsub-bal" style="color:${bal>=0?'#34c759':'#ff3b30'}">${P(bal)}</div>
                <div class="wsub-meta">💚 ${P((w.openingBalance||0)+inc)} in · ❤️ ${P(exp)} out</div>
              </div>
              <div class="wsub-actions">
                <button class="btn btn-p btn-xs" onclick="openAddWalletTxn('${w.id}','income')">💚 In</button>
                <button class="btn btn-xs" style="background:rgba(255,59,48,.12);color:#ff3b30;border-color:rgba(255,59,48,.25)" onclick="openAddWalletTxn('${w.id}','expense')">❤️ Out</button>
                <button class="btn btn-xs btn-o" onclick="openEditWalletSub('${w.id}')">✏️</button>
                <button class="btn btn-xs btn-d" onclick="deleteWalletSub('${w.id}')">🗑️</button>
              </div>
            </div>
            ${sorted.length===0
              ?'<div style="text-align:center;padding:8px;font-size:12px;color:var(--txt3)">No transactions yet</div>'
              :`<div class="txn-list">${sorted.slice(0,5).map(t=>`
                <div class="txn-item">
                  <div class="txn-icon ${t.type==='income'?'inc':'exp'}">${t.type==='income'?'💚':'❤️'}</div>
                  <div class="txn-info"><div class="txn-desc">${esc(t.desc)}</div><div class="txn-meta">${fmtD(t.date)}${t.cat?' · '+esc(t.cat):''}</div></div>
                  <div class="txn-amt ${t.type==='income'?'inc':'exp'}">${t.type==='income'?'+':'-'}${P(t.amt)}</div>
                  <button class="txn-del" onclick="deleteWalletTxn2('${w.id}','${t.id}')" title="Delete">🗑️</button>
                </div>`).join('')}
              ${sorted.length>5?`<div style="text-align:center;padding:6px;font-size:11px;color:var(--txt3)">+${sorted.length-5} more</div>`:''}</div>`
            }
          </div>`
        }).join('')
    }`
}

// ═══════════════════════════════════════════════════
//  SAVINGS SUB-CATEGORIES (replaced simple savings)
// ═══════════════════════════════════════════════════

// ═══════════════════════════════════════════════════
//  SAVINGS SUB-CATEGORIES
// ═══════════════════════════════════════════════════
let _savCatColor = '#d4537e', _savEntryType = 'add'
function selectSavCatColor(c,el){
  _savCatColor=c
  document.querySelectorAll('#savcat-colors .cat-color-swatch').forEach(s=>s.classList.remove('active'))
  if(el)el.classList.add('active')
  const cp=document.getElementById('savcat-custom-color');if(cp)cp.style.outline='none'
}
function selectSavCatColorCustom(color){
  _savCatColor=color
  document.querySelectorAll('#savcat-colors .cat-color-swatch').forEach(s=>s.classList.remove('active'))
  const cp=document.getElementById('savcat-custom-color')
  if(cp)cp.style.outline='3px solid #fff'
}
function setSavEntryType(t){
  _savEntryType=t
  document.getElementById('saventry-add').className=t==='add'?'btn btn-p':'btn btn-g'
  document.getElementById('saventry-withdraw').className=t==='withdraw'?'btn btn-p':'btn btn-g'
  const lbl=document.getElementById('saventry-acct-label'),hint=document.getElementById('saventry-acct-hint')
  if(lbl)lbl.textContent=t==='add'?'Source Account (optional)':'Transfer To (optional)'
  if(hint)hint.textContent=t==='add'?'Deducts this amount from the chosen account automatically.':'Returns this amount to the chosen account automatically.'
}
function openAddSavCat(scope){
  document.getElementById('savcat-scope').value=scope
  document.getElementById('savcat-name').value=''
  document.getElementById('savcat-icon').value='🎯'
  _savCatColor='#d4537e'
  document.querySelectorAll('#savcat-colors .cat-color-swatch').forEach((s,i)=>s.classList.toggle('active',i===0))
  const cp=document.getElementById('savcat-custom-color');if(cp){cp.value='#d4537e';cp.style.outline='none'}
  const cont=document.getElementById('savcat-colors');if(cont)cont.dataset.customColor=''
  const errEl=document.getElementById('savcat-err');if(errEl)errEl.style.display='none'
  populateAcctSelect('savcat-acct')
  document.getElementById('savcat-initamt').value=''
  setSavCatConnect(false)
  document.getElementById('m-addSavCat').style.display='flex'
}
async function saveSavCat(e){
  CP(e)
  const scope=document.getElementById('savcat-scope').value||'mine'
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const name=document.getElementById('savcat-name').value.trim()
  const icon=document.getElementById('savcat-icon').value.trim()||'🎯'
  const sbUserId=uid2==='u1'?AU_SB_ID:AU_PARTNER_ID
  if(!name){showErr('savcat-err','Name is required');return}
  const connect=_savCatConnect&&(S.accounts||[]).length>0
  const acctId=connect?document.getElementById('savcat-acct')?.value:null
  const initAmt=connect?(parseFloat(document.getElementById('savcat-initamt')?.value)||0):0
  if(connect&&!acctId){showErr('savcat-err','Choose an account to connect to');return}
  const cat={id:uid(),uid:uid2,name,icon,color:_savCatColor,entries:[],connected:connect,acctId:connect?acctId:null}
  if(SB_READY&&sbUserId){
    const {data,error}=await _sb.from('personal_savings_goals').insert({
      user_id:sbUserId,title:name,icon,target_amount:0,color:_savCatColor,
      connected_to_accounts:connect,account_id:connect?acctId:null
    }).select().single()
    if(error){showErr('savcat-err',friendlyDbErr(error,'Failed to save'));return}
    if(data)cat.id=data.id
    if(connect&&initAmt>0){
      const {error:cErr}=await _sb.from('personal_savings_contributions').insert({
        goal_id:cat.id,user_id:sbUserId,amount:initAmt,note:'Initial allocation',contribution_date:tod()
      })
      if(cErr){showErr('savcat-err',friendlyDbErr(cErr,'Category created, but the initial allocation failed'));cm('m-addSavCat');await loadAllDataFromSB();return}
    }
  }
  if(!S.savingsCats[uid2])S.savingsCats[uid2]=[]
  S.savingsCats[uid2].push(cat)
  cm('m-addSavCat');toast(`"${name}" savings created! 🐱`)
  if(connect)await loadAllDataFromSB(); else renderISavings(scope)
}
async function deleteSavCat(scope,catId){
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const cat=(S.savingsCats[uid2]||[]).find(c=>c.id===catId)
  const wasConnected=cat?.connected
  if(!confirm('Delete this savings category and all its entries?'+(wasConnected?' Any connected funds will be returned to My Accounts.':'')))return
  if(SB_READY&&AU_SB_ID)await _sb.from('personal_savings_goals').delete().eq('id',catId)
  S.savingsCats[uid2]=(S.savingsCats[uid2]||[]).filter(c=>c.id!==catId)
  toast(`Category deleted 🗑️${wasConnected?' — funds returned to My Accounts 💰':''}`)
  if(wasConnected)await loadAllDataFromSB(); else renderISavings(scope)
}
function openAddSavEntry(scope,catId){
  document.getElementById('saventry-scope').value=scope
  document.getElementById('saventry-catid').value=catId
  document.getElementById('saventry-amt').value=''
  document.getElementById('saventry-note').value=''
  document.getElementById('saventry-date').value=tod()
  const errEl=document.getElementById('saventry-err');if(errEl)errEl.style.display='none'
  populateAcctSelect('saventry-acct')
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const cat=(S.savingsCats[uid2]||[]).find(c=>c.id===catId)
  document.getElementById('saventry-acct').value=(cat&&cat.connected&&cat.acctId)?cat.acctId:''
  setSavEntryType('add')
  document.getElementById('m-addSavEntry').style.display='flex'
}
async function saveSavEntry(e){
  CP(e)
  const scope=document.getElementById('saventry-scope').value||'mine'
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const catId=document.getElementById('saventry-catid').value
  const amt=parseFloat(document.getElementById('saventry-amt').value)
  const note=document.getElementById('saventry-note').value.trim()
  const date=document.getElementById('saventry-date').value
  const acctId=document.getElementById('saventry-acct')?.value||null
  const sbUserId=uid2==='u1'?AU_SB_ID:AU_PARTNER_ID
  if(!amt||amt<=0||!date){showErr('saventry-err','Enter a valid amount and date');return}
  const cat=(S.savingsCats[uid2]||[]).find(c=>c.id===catId)
  if(!cat){showErr('saventry-err','Category not found');return}
  const entry={id:uid(),catId,type:_savEntryType,amt,note,date,acctId}
  if(SB_READY&&sbUserId){
    const {data,error}=await _sb.from('personal_savings_contributions').insert({
      goal_id:catId,user_id:sbUserId,amount:_savEntryType==='add'?amt:-amt,
      note:note||null,contribution_date:date,account_id:acctId||null
    }).select().single()
    if(error){showErr('saventry-err',friendlyDbErr(error,'Failed to save'));return}
    if(data)entry.id=data.id
  }
  if(!cat.entries)cat.entries=[]
  cat.entries.unshift(entry)
  cm('m-addSavEntry');toast(_savEntryType==='add'?'Savings added! 💚':'Withdrawal recorded ❤️')
  if(acctId)await loadAllDataFromSB(); else renderISavings(scope)
}
async function deleteSavEntry2(scope,catId,entryId){
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  if(!confirm('Delete this savings entry?'))return
  const cat=(S.savingsCats[uid2]||[]).find(c=>c.id===catId)
  const entry=cat&&(cat.entries||[]).find(en=>en.id===entryId)
  const hadAcct=entry&&entry.acctId
  if(SB_READY&&AU_SB_ID){
    const {error}=await _sb.from('personal_savings_contributions').delete().eq('id',entryId)
    if(error){toast(friendlyDbErr(error,'Failed to delete entry'),'⚠️');return}
  }
  if(cat)cat.entries=(cat.entries||[]).filter(en=>en.id!==entryId)
  toast('Entry deleted 🗑️'+(hadAcct?' — funds returned to My Accounts 💰':''))
  if(hadAcct)await loadAllDataFromSB(); else renderISavings(scope)
}
function renderISavings(scope){
  const uid2=scope==='mine'?AU:(AU==='u1'?'u2':'u1')
  const u=USERS[uid2]
  const el=document.getElementById(scope==='mine'?'mysavings-content':'partnersavings-content')
  const titleEl=document.getElementById(scope==='mine'?'mysavings-title':'partnersavings-title')
  if(titleEl)titleEl.textContent=scope==='mine'?`${u.name}'s Savings 🐱`:`${u.name}'s Savings 🐈`
  if(!el)return
  // PRIVACY: Partner savings are private — only the partner can see their own savings
  if(scope==='partner'){
    el.innerHTML=`<div class="card" style="text-align:center;padding:32px 20px">
      <div style="font-size:48px;margin-bottom:12px">🔒</div>
      <div style="font-size:16px;font-weight:700;color:var(--txt);margin-bottom:8px">${u.name}'s Savings are Private</div>
      <div style="font-size:13px;color:var(--txt3)">Personal savings are only visible to the account owner.<br>Your partner can only see their own savings when they log in.</div>
    </div>`
    return
  }
  const cats=S.savingsCats[uid2]||[]
  const grandTotal=cats.reduce((s,c)=>{
    return s+(c.entries||[]).reduce((x,en)=>x+(en.type==='add'?en.amt:-en.amt),0)
  },0)
  const isOwn=scope==='mine'
  el.innerHTML=`
    <div class="isav-hero" style="background:linear-gradient(135deg,#34c759,#007aff)">
      <div class="isav-hero-label">Total Savings Balance</div>
      <div class="isav-hero-amt">${P(grandTotal)}</div>
      <div class="isav-hero-sub">across ${cats.length} categor${cats.length!==1?'ies':'y'}</div>
    </div>
    ${cats.length===0
      ?`<div class="card"><div class="empty"><div class="empty-ico">🐱</div><div class="empty-t">No savings categories yet</div><p>Tap "+ New Category" to create one!</p></div></div>`
      :cats.map(cat=>{
          const bal=(cat.entries||[]).reduce((s,en)=>s+(en.type==='add'?en.amt:-en.amt),0)
          const totalIn=(cat.entries||[]).filter(en=>en.type==='add').reduce((s,en)=>s+en.amt,0)
          const totalOut=(cat.entries||[]).filter(en=>en.type==='withdraw').reduce((s,en)=>s+en.amt,0)
          const sorted=[...(cat.entries||[])].sort((a,b)=>b.date.localeCompare(a.date))
          return `<div class="isav-goal">
            <div class="isav-goal-hd">
              <div class="isav-goal-icon" style="background:${cat.color}22;color:${cat.color}">${cat.icon}</div>
              <div class="isav-goal-info">
                <div class="isav-goal-name">${esc(cat.name)}</div>
                <div class="isav-goal-meta" style="color:${bal>=0?'#34c759':'#ff3b30'};font-weight:700">${P(bal)}</div>
                <div style="font-size:10px;color:var(--txt3)">💚 +${P(totalIn)} · ❤️ -${P(totalOut)}</div>
                <span class="badge ${cat.connected?'ba':'bn'}" style="margin-top:4px;display:inline-block">${cat.connected?'🟢 Connected':'⚪ Independent'}</span>
              </div>
              <div class="isav-goal-actions">
                ${isOwn?`<button class="btn btn-xs btn-p" onclick="openAddSavEntry('${scope}','${cat.id}')">+ Add</button>
                <button class="btn btn-xs btn-d" onclick="deleteSavCat('${scope}','${cat.id}')">🗑️</button>`:''}
              </div>
            </div>
            ${sorted.length===0
              ?'<div style="font-size:12px;color:var(--txt3);text-align:center;padding:6px">No entries yet</div>'
              :`<div class="txn-list">${sorted.slice(0,5).map(en=>{
                const acct=en.acctId?(S.accounts||[]).find(a=>a.id===en.acctId):null
                return `<div class="txn-item">
                  <div class="txn-icon ${en.type==='add'?'inc':'exp'}">${en.type==='add'?'💚':'❤️'}</div>
                  <div class="txn-info"><div class="txn-desc">${esc(en.note||'Savings entry')}${acct?` <span class="badge bi" style="font-size:9px">🔗 ${esc(acct.name)}</span>`:''}</div><div class="txn-meta">${fmtD(en.date)}</div></div>
                  <div class="txn-amt ${en.type==='add'?'inc':'exp'}">${en.type==='add'?'+':'-'}${P(en.amt)}</div>
                  ${isOwn?`<button class="txn-del" onclick="deleteSavEntry2('${scope}','${cat.id}','${en.id}')" title="Delete">🗑️</button>`:''}
                </div>`}).join('')}
              ${sorted.length>5?`<div style="text-align:center;padding:4px;font-size:11px;color:var(--txt3)">+${sorted.length-5} more</div>`:''}</div>`
            }
          </div>`
        }).join('')
    }`
}

// ═══════════════════════════════════════════════════
//  FINANCIAL ACCOUNTS — per-user, no time limit
// ═══════════════════════════════════════════════════
let _acctTxnType = 'income'
function setAcctTxnType(t){
  _acctTxnType=t
  document.getElementById('acct-txn-income').className=t==='income'?'btn btn-p':'btn btn-g'
  document.getElementById('acct-txn-expense').className=t==='expense'?'btn btn-p':'btn btn-g'
}

function toggleAcctCustomType(){
  const sel=document.getElementById('acct-type')
  const isOther=sel?.value==='💼 Others'
  const wrap=document.getElementById('acct-custom-wrap')
  if(wrap)wrap.style.display=isOther?'block':'none'
}
function getAcctType(){
  const sel=document.getElementById('acct-type')
  if(sel?.value==='💼 Others'){
    const emoji=document.getElementById('acct-custom-emoji')?.value.trim()||'💼'
    const name=document.getElementById('acct-custom-name')?.value.trim()||'Custom'
    return `${emoji} ${name}`
  }
  return sel?.value||'💵 Cash'
}
function openAddAccount(){
  document.getElementById('acct-eid').value=''
  document.getElementById('acct-name').value=''
  document.getElementById('acct-balance').value='0'
  document.getElementById('acct-type').value='💵 Cash'
  const cwrap=document.getElementById('acct-custom-wrap');if(cwrap)cwrap.style.display='none'
  const errEl=document.getElementById('acct-err');if(errEl)errEl.style.display='none'
  const sb=document.getElementById('acct-save-btn');if(sb)sb.textContent='Create'
  document.querySelector('#m-addAccount .mtitle').textContent='🏧 New Account'
  document.getElementById('m-addAccount').style.display='flex'
}

function openEditAccount(aid){
  const a=S.accounts.find(x=>x.id===aid);if(!a)return
  document.getElementById('acct-eid').value=aid
  document.getElementById('acct-name').value=a.name
  document.getElementById('acct-balance').value=a.openingBalance||0
  // Handle custom type in select
  const typeEl=document.getElementById('acct-type')
  const stdTypes=['💵 Cash','📱 GCash','🏦 Bank','💳 E-Wallet','🚨 Emergency Fund','🎯 Savings','🐷 Piggy Bank','₿ Crypto Wallet','✈️ Travel Money','💼 Others']
  if(stdTypes.includes(a.type)){
    typeEl.value=a.type
    const cwrap=document.getElementById('acct-custom-wrap');if(cwrap)cwrap.style.display='none'
  } else {
    typeEl.value='💼 Others'
    // Parse emoji and name from stored type
    const parts=a.type.split(' ')
    const emojiEl=document.getElementById('acct-custom-emoji')
    const nameEl=document.getElementById('acct-custom-name')
    if(emojiEl)emojiEl.value=parts[0]||'💼'
    if(nameEl)nameEl.value=parts.slice(1).join(' ')||''
    const cwrap=document.getElementById('acct-custom-wrap');if(cwrap)cwrap.style.display='block'
  }
  const sb=document.getElementById('acct-save-btn');if(sb)sb.textContent='Save Changes'
  document.querySelector('#m-addAccount .mtitle').textContent='✏️ Edit Account'
  document.getElementById('m-addAccount').style.display='flex'
}

async function saveAccount(e){
  CP(e)
  const eid=document.getElementById('acct-eid')?.value
  const name=document.getElementById('acct-name').value.trim()
  const type=getAcctType()
  const openingBal=parseFloat(document.getElementById('acct-balance').value)||0
  if(!name){showErr('acct-err','Account name is required');return}
  if(eid){
    // Edit existing
    const a=S.accounts.find(x=>x.id===eid);if(!a){showErr('acct-err','Not found');return}
    a.name=name;a.type=type;a.openingBalance=openingBal
    if(SB_READY&&AU_SB_ID)await _sb.from('financial_accounts').update({name,account_type:type,opening_balance:openingBal}).eq('id',eid)
    cm('m-addAccount');toast(`"${name}" updated! ✏️`);renderAccounts();return
  }
  const acct={id:uid(),uid:'u1',name,type,openingBalance:openingBal,transactions:[],createdAt:new Date().toISOString()}
  if(SB_READY&&AU_SB_ID){
    const {data,error}=await _sb.from('financial_accounts').insert({user_id:AU_SB_ID,name,account_type:type,opening_balance:openingBal}).select().single()
    if(error){showErr('acct-err','Failed to save. Run the Accounts SQL patch.');return}
    if(data){acct.id=data.id;acct.createdAt=data.created_at||acct.createdAt}
  }
  S.accounts.push(acct)
  cm('m-addAccount');toast(`"${name}" account created! 🏧`);renderAccounts()
}

async function deleteAccount(aid){
  const connectedBudgets=(S.budgets.u1||[]).filter(b=>b.connected&&b.acctId===aid)
  const connectedSavings=(S.savingsCats.u1||[]).filter(c=>c.connected&&c.acctId===aid)
  const connectedGoals=(S.goals||[]).filter(g=>g.connected&&g.acctId===aid)
  const connectedFunds=(S.dateBudget.funds||[]).filter(f=>f.connected&&f.acctId===aid)
  const totalLinked=connectedBudgets.length+connectedSavings.length+connectedGoals.length+connectedFunds.length
  let msg='Delete this account and all its transactions?'
  if(totalLinked){
    msg=`This account is connected to ${connectedBudgets.length} budget(s), ${connectedSavings.length} savings goal(s), ${connectedGoals.length} shared goal(s) and ${connectedFunds.length} date-budget fund(s). Deleting it will unlink them (their money stays where it is, but they'll no longer be tracked against this account). Continue?`
  }
  if(!confirm(msg))return
  if(SB_READY&&AU_SB_ID)await _sb.from('financial_accounts').delete().eq('id',aid)
  S.accounts=S.accounts.filter(a=>a.id!==aid)
  toast('Account deleted 🗑️')
  if(totalLinked)await Promise.all([loadAllDataFromSB(),loadDateBudgetFromSB()]); else renderAccounts()
}

function openAddAcctTxn(aid,type){
  document.getElementById('acct-txn-aid').value=aid
  document.getElementById('acct-txn-desc').value=''
  document.getElementById('acct-txn-amt').value=''
  document.getElementById('acct-txn-cat').value=''
  document.getElementById('acct-txn-date').value=tod()
  const errEl=document.getElementById('acct-txn-err');if(errEl)errEl.style.display='none'
  const linkSel=document.getElementById('acct-txn-link')
  if(linkSel){
    const budgetOpts=(S.budgets.u1||[]).map(b=>`<option value="budget:${b.id}">📋 Budget · ${esc(b.title)}</option>`).join('')
    const savOpts=(S.savingsCats.u1||[]).map(c=>`<option value="savings:${c.id}">🎯 My Savings · ${esc(c.name)}</option>`).join('')
    const goalOpts=(S.goals||[]).map(g=>`<option value="goal:${g.id}">🏦 Shared Goal · ${esc(g.title)}</option>`).join('')
    linkSel.innerHTML='<option value="">— None —</option>'+budgetOpts+savOpts+goalOpts
  }
  setAcctTxnType(type||'income')
  document.getElementById('m-addAcctTxn').style.display='flex'
}

async function saveAcctTxn(e){
  CP(e)
  const aid=document.getElementById('acct-txn-aid').value
  const desc=document.getElementById('acct-txn-desc').value.trim()
  const amt=parseFloat(document.getElementById('acct-txn-amt').value)
  const date=document.getElementById('acct-txn-date').value
  const cat=document.getElementById('acct-txn-cat').value.trim()
  const linkVal=document.getElementById('acct-txn-link')?.value||''
  const [linkType,linkId]=linkVal?linkVal.split(':'):[null,null]
  if(!desc||!amt||amt<=0||!date){showErr('acct-txn-err','Fill all required fields');return}
  const acct=S.accounts.find(a=>a.id===aid);if(!acct){showErr('acct-txn-err','Account not found');return}
  const txn={id:uid(),aid,desc,amt,type:_acctTxnType,date,cat,bid:linkType==='budget'?linkId:null,sgid:linkType==='savings'?linkId:null}
  if(SB_READY&&AU_SB_ID){
    const dbRow={
      account_id:aid,user_id:AU_SB_ID,description:desc,amount:amt,
      type:_acctTxnType,transaction_date:date,category:cat||null,
      budget_id:linkType==='budget'?linkId:null,
      savings_id:linkType==='savings'?linkId:null,
      shared_goal_id:linkType==='goal'?linkId:null
    }
    const {data,error}=await _sb.from('account_transactions').insert(dbRow).select().single()
    if(error){showErr('acct-txn-err',friendlyDbErr(error,'Failed to save'));return}
    if(data)txn.id=data.id
  }
  if(!acct.transactions)acct.transactions=[]
  acct.transactions.unshift(txn)
  cm('m-addAcctTxn');toast(`Transaction saved! ${_acctTxnType==='income'?'💚':'❤️'}`);renderAccounts()
}

async function deleteAcctTxn(aid,tid){
  if(!confirm('Delete this transaction?'))return
  const acct=S.accounts.find(a=>a.id===aid);if(!acct)return
  if(SB_READY&&AU_SB_ID)await _sb.from('account_transactions').delete().eq('id',tid)
  acct.transactions=(acct.transactions||[]).filter(t=>t.id!==tid)
  toast('Transaction deleted 🗑️');renderAccounts()
}

function renderAccounts(){
  const el=document.getElementById('myaccounts-content');if(!el)return
  const titleEl=document.getElementById('myaccounts-title')
  if(titleEl)titleEl.textContent=`${USERS[AU].name}'s Accounts 🏧`
  const accounts=S.accounts||[]
  const grandTotal=accounts.reduce((s,a)=>{
    const txns=a.transactions||[]
    const inc=txns.filter(t=>t.type==='income').reduce((x,t)=>x+t.amt,0)
    const exp=txns.filter(t=>t.type==='expense').reduce((x,t)=>x+t.amt,0)
    return s+(a.openingBalance||0)+inc-exp
  },0)

  el.innerHTML=`
    <div class="wallet-hero" style="background:linear-gradient(135deg,var(--pink),var(--purple))">
      <div class="wallet-label">Total Across All Accounts</div>
      <div class="wallet-bal">${P(grandTotal)}</div>
      <div class="wallet-sub"><span>📂 ${accounts.length} account${accounts.length!==1?'s':''}</span></div>
    </div>
    ${accounts.length===0
      ?`<div class="card"><div class="empty"><div class="empty-ico">🏧</div><div class="empty-t">No accounts yet</div><p>Create your first account to start tracking!</p></div></div>`
      :accounts.map(a=>{
          const txns=a.transactions||[]
          const inc=txns.filter(t=>t.type==='income').reduce((s,t)=>s+t.amt,0)
          const exp=txns.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amt,0)
          const bal=(a.openingBalance||0)+inc-exp
          const sorted=[...txns].sort((x,y)=>y.date.localeCompare(x.date))
          const connectedBudgets=(S.budgets.u1||[]).filter(b=>b.connected&&b.acctId===a.id)
          const connectedSavings=(S.savingsCats.u1||[]).filter(c=>c.connected&&c.acctId===a.id)
          const connectedGoals=(S.goals||[]).filter(g=>g.connected&&g.acctId===a.id)
          const connectedFunds=(S.dateBudget.funds||[]).filter(f=>f.connected&&f.acctId===a.id)
          const addedStr=a.createdAt?new Date(a.createdAt).toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'}):''
          const txnIcon=t=>{
            if(t.src==='budget_allocation')return '📤'
            if(t.src==='budget_return')return '📥'
            if(t.src==='savings_allocation')return '🐷'
            if(t.src==='savings_return')return '💸'
            if(t.src==='goal_allocation')return '🏦'
            if(t.src==='goal_return')return '💸'
            if(t.src==='date_fund_allocation')return '💕'
            if(t.src==='date_fund_return')return '💸'
            return t.type==='income'?'💚':'❤️'
          }
          return `<div class="card" style="margin-bottom:12px;padding:14px 16px">
            <div class="chd" style="margin-bottom:12px">
              <div>
                <div style="font-size:16px;font-weight:700">${a.type} ${esc(a.name)}</div>
                <div style="font-size:11px;color:var(--txt3);margin-top:2px">Balance: <strong style="color:${bal>=0?'#34c759':'#ff3b30'};font-size:14px">${P(bal)}</strong> &nbsp;·&nbsp; 💚 ${P((a.openingBalance||0)+inc)} in &nbsp;·&nbsp; ❤️ ${P(exp)} out${addedStr?` &nbsp;·&nbsp; 📅 Added: ${addedStr}`:''}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
                <button class="btn btn-p btn-xs" onclick="openAddAcctTxn('${a.id}','income')" style="background:linear-gradient(135deg,var(--teal),#27ae60);border:none">💚 Income</button>
                <button class="btn btn-xs btn-d" onclick="openAddAcctTxn('${a.id}','expense')" style="background:rgba(231,76,60,.1);color:var(--danger);border-color:rgba(231,76,60,.3)">❤️ Expense</button>
                <button class="btn btn-xs btn-o" onclick="openEditAccount('${a.id}')">✏️ Edit</button>
                <button class="btn btn-xs btn-d" onclick="deleteAccount('${a.id}')">🗑️</button>
              </div>
            </div>
            ${(connectedBudgets.length||connectedSavings.length||connectedGoals.length||connectedFunds.length)?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
              ${connectedBudgets.map(b=>`<span class="badge ba" title="Budget · ${P(b.allocated)} allocated">🔗 ${esc(b.title)}</span>`).join('')}
              ${connectedSavings.map(c=>`<span class="badge ba" title="My Savings goal">🔗 ${esc(c.name)}</span>`).join('')}
              ${connectedGoals.map(g=>`<span class="badge ba" title="Shared goal">🔗 ${esc(g.title)}</span>`).join('')}
              ${connectedFunds.length?`<span class="badge ba" title="Monthly Date Budget fund entries">🔗 Monthly Date Budget (${connectedFunds.length})</span>`:''}
            </div>`:''}
            ${sorted.length===0
              ?'<div class="empty" style="padding:12px"><p>No transactions yet</p></div>'
              :`<div class="txn-list">${sorted.slice(0,10).map(t=>`
                <div class="txn-item">
                  <div class="txn-icon ${t.type==='income'?'inc':'exp'}">${txnIcon(t)}</div>
                  <div class="txn-info"><div class="txn-desc">${esc(t.desc)}</div><div class="txn-meta">${fmtD(t.date)}${t.cat?' · '+esc(t.cat):''}</div></div>
                  <div class="txn-amt ${t.type==='income'?'inc':'exp'}">${t.type==='income'?'+':'-'}${P(t.amt)}</div>
                  <button class="txn-del" onclick="deleteAcctTxn('${a.id}','${t.id}')" title="Delete">🗑️</button>
                </div>`).join('')}
              ${sorted.length>10?`<div style="text-align:center;padding:8px;font-size:12px;color:var(--txt3)">+${sorted.length-10} more transactions</div>`:''}</div>`
            }
          </div>`
        }).join('')
    }`
}

async function sbLoadWalletSubs(){
  if(!SB_READY||!AU_SB_ID) return []
  const {data,error}=await _sb.from('financial_accounts')
    .select('*, account_transactions(*)')
    .eq('user_id',AU_SB_ID).eq('account_section','wallet')
  if(error) throw error
  return data||[]
}
async function sbLoadSavingsCats(userId){
  if(!SB_READY) return []
  const {data,error}=await _sb.from('personal_savings_goals')
    .select('*, personal_savings_contributions(*)')
    .eq('user_id',userId).order('created_at',{ascending:true})
  if(error) throw error
  return data||[]
}
async function sbLoadAccounts(){
  if(!SB_READY||!AU_SB_ID) return []
  const {data,error}=await _sb.from('financial_accounts')
    .select('*, account_transactions(*)')
    .eq('user_id',AU_SB_ID)
  if(error) throw error
  return data||[]
}

// ── Visibility listener: if the browser throttled us while in the
// background and loading didn't finish, complete it when the user
// comes back to the tab. This is the main fix for "need to switch
// tabs to make the site load" — a known browser throttling behaviour.
document.addEventListener('visibilitychange',async()=>{
  if(document.visibilityState!=='visible'||!AU_SB_ID)return
  const loader=document.getElementById('_pairlyLoader')
  const loaderVisible=loader&&loader.style.display==='flex'
  if(loaderVisible){
    // Was still loading in background — finish now that tab is active
    await loadAllDataFromSB()
    hideAuthOverlay()
  }
})

window.addEventListener('DOMContentLoaded',()=>{
  // Pre-load cached photos instantly before Supabase responds
  try{
    const p1=localStorage.getItem('pairly_photo_u1'); if(p1) USERS.u1.photo=p1
    const p2=localStorage.getItem('pairly_photo_u2'); if(p2) USERS.u2.photo=p2
  }catch(e){}
  document.getElementById('staticDate').textContent=new Date().toLocaleDateString('en-PH',{weekday:'short',month:'long',day:'numeric',year:'numeric'})
  document.getElementById('ttTrack').classList.toggle('on',!DARK)
  document.querySelectorAll('input[type=date]').forEach(i=>{if(!i.value)i.value=tod()})
  initPetals()
  // Supabase CDN is in <head> — init immediately
  _initSBClient()
  if(SB_READY){
    _startAuth()
  } else {
    // Small safety delay in case CDN loaded slightly late
    setTimeout(()=>{
      if(!SB_READY) _initSBClient()
      _startAuth()
    }, 500)
  }
})

// ─── AUTH FLOW ──────────────────────────────────────────────
function showAuthOverlay(){
  // Hide the loading screen first
  const loader=document.getElementById('_pairlyLoader')
  if(loader) loader.style.display='none'
  // Show the sign-in form
  const o=document.getElementById('authOverlay'); if(!o)return
  const card=o.querySelector('.auth-card')
  if(card) card.style.display=''
  o.style.display='flex'
  const note=document.getElementById('authLocalNote')
  if(note)note.style.display=SB_READY?'none':'block'
}
function hideAuthOverlay(){
  const o=document.getElementById('authOverlay'); if(o)o.style.display='none'
  const loader=document.getElementById('_pairlyLoader')
  if(loader) loader.style.display='none'
}
// Show a full-screen loading overlay that is COMPLETELY SEPARATE
// from #authOverlay — they can never appear at the same time.
function _getLoader(){
  let el=document.getElementById('_pairlyLoader')
  if(!el){
    el=document.createElement('div')
    el.id='_pairlyLoader'
    el.style.cssText='position:fixed;inset:0;z-index:9999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:1rem;text-align:center;background:var(--bg1,#f9f0f5)'
    el.innerHTML='<div style="font-size:3.5rem;animation:_spin 1s linear infinite;display:inline-block">🐾</div><div style="font-size:1.4rem;font-weight:600;color:var(--text-main,#1a0a2e)">Loading your data…</div><div style="font-size:0.85rem;color:#999;letter-spacing:0.08em">Just a moment ✨</div><style>@keyframes _spin{to{transform:rotate(360deg)}}</style>'
    document.body.appendChild(el)
  }
  return el
}
function showAuthLoading(){
  // Hide the sign-in form completely
  const overlay=document.getElementById('authOverlay')
  if(overlay) overlay.style.display='none'
  // Show the standalone loading screen
  const loader=_getLoader()
  loader.style.display='flex'
}
function hideAuthOverlayLocalMode(){
  hideAuthOverlay()
  // Run as local-only mode
  updateSBAv(); buildRepOptions(); renderOV()
}
function switchAuthTab(tab){
  const li=document.getElementById('authFormLogin'),re=document.getElementById('authFormRegister')
  const tl=document.getElementById('authTabLogin'),tr=document.getElementById('authTabRegister')
  if(tab==='login'){
    li.style.display='block';re.style.display='none'
    tl.style.background='#d4537e';tl.style.color='#fff'
    tr.style.background='transparent';tr.style.color='#7a4a5a'
  } else {
    li.style.display='none';re.style.display='block'
    tr.style.background='#d4537e';tr.style.color='#fff'
    tl.style.background='transparent';tl.style.color='#7a4a5a'
  }
}
async function doSignIn(){
  const email=document.getElementById('authEmail')?.value.trim()
  const pass=document.getElementById('authPassword')?.value
  const errEl=document.getElementById('authLoginErr')
  const btn=document.getElementById('btnSignIn')
  if(!email||!pass){if(errEl){errEl.textContent='Please fill in email and password';errEl.style.display='block'};return}
  if(!SB_READY){hideAuthOverlayLocalMode();return}
  btn.textContent='Signing in…';btn.disabled=true
  const {data,error}=await _sb.auth.signInWithPassword({email,password:pass})
  btn.textContent='Sign In →';btn.disabled=false
  if(error){if(errEl){errEl.textContent=error.message;errEl.style.display='block'};return}
  // Set AU_SB_ID IMMEDIATELY so visibilitychange can detect if the
  // browser throttles us while loading (user switches to another tab)
  AU_SB_ID=data.user.id
  USERS.u1.name=data.user.user_metadata?.display_name||'You'
  USERS.u1.email=data.user.email||''
  showAuthLoading()
  // Handle full load directly here instead of waiting for onAuthStateChange
  await afterSignInSafe()
  hideAuthOverlay()
}
async function doSignUp(){
  const name=document.getElementById('authName')?.value.trim()
  const email=document.getElementById('authRegEmail')?.value.trim()
  const pass=document.getElementById('authRegPassword')?.value
  const errEl=document.getElementById('authRegErr')
  const btn=document.getElementById('btnSignUp')
  if(!name||!email||!pass){if(errEl){errEl.textContent='Please fill all fields';errEl.style.display='block'};return}
  if(pass.length<6){if(errEl){errEl.textContent='Password must be at least 6 characters';errEl.style.display='block'};return}
  if(!SB_READY){hideAuthOverlayLocalMode();return}
  btn.textContent='Creating account…';btn.disabled=true
  const {data,error}=await _sb.auth.signUp({email,password:pass,options:{data:{display_name:name}}})
  btn.textContent='Create Account 🐾';btn.disabled=false
  if(error){if(errEl){errEl.textContent=error.message;errEl.style.display='block'};return}
  // Create profile row
  if(data.user){
    await _sb.from('profiles').upsert({id:data.user.id,display_name:name,email,avatar_emoji:'🐱'},{onConflict:'id'})
    // Seed default categories for new user
    await sbSeedDefaultCategories(data.user.id)
    toast('Account created! Check email to confirm, then sign in 🐾')
    switchAuthTab('login')
  }
}


async function afterSignInSafe(){
  try {await afterSignIn()}
  catch(err){console.warn('Profile load failed',err);flagLoad('profile',true)}
}
async function _startAuth(){
  if(!SB_READY){ showAuthOverlay(); return }

  _sb.auth.onAuthStateChange(async(event,session)=>{
    if(session&&(event==='SIGNED_IN'||event==='INITIAL_SESSION'||event==='TOKEN_REFRESHED')){
      const isNewLogin=AU_SB_ID!==session.user.id
      AU_SB_ID=session.user.id
      USERS.u1.name=session.user.user_metadata?.display_name||'You'
      USERS.u1.email=session.user.email||''
      if(isNewLogin){
        showAuthLoading()
        // Start queries after the auth listener has released its session lock.
        setTimeout(async()=>{
          if(AU_SB_ID!==session.user.id) return
          await afterSignInSafe()
          if(AU_SB_ID===session.user.id) hideAuthOverlay()
        },0)
      }
    } else if(event==='SIGNED_OUT'||(event==='INITIAL_SESSION'&&!session)){
      AU_SB_ID=null; AU_PARTNER_ID=null
      resetLocalData()
      showAuthOverlay()
    }
  })

  // Safety net: explicitly check session after registering the listener.
  // Handles the case where INITIAL_SESSION already fired before the listener
  // was attached (CDN timing race on hard refresh).
  try{
    const {data:{session}}=await _sb.auth.getSession()
    if(session&&!AU_SB_ID){
      AU_SB_ID=session.user.id
      USERS.u1.name=session.user.user_metadata?.display_name||'You'
      USERS.u1.email=session.user.email||''
      showAuthLoading()
      await afterSignInSafe()
      hideAuthOverlay()
    } else if(!session&&!AU_SB_ID){
      showAuthOverlay()
    }
  }catch(err){ console.warn('getSession err:',err); showAuthOverlay() }
}

async function afterSignIn(){
  // NOTE: updateSBAv() is called AFTER profile loads so the photo is set first
  const user=AU_SB_ID
  const profile=await sbCall(sbLoadProfile(user))
  if(user!==AU_SB_ID)return
  if(profile){
    USERS.u1.name    = profile.display_name  || 'You'
    USERS.u1.avatar  = profile.avatar_emoji  || '🐱'
    USERS.u1.inviteCode = profile.invite_code || 'Loading…'
    // Load photo — Supabase first, localStorage fallback
    if(profile.avatar_url){
      USERS.u1.photo = profile.avatar_url
      try{ localStorage.setItem('pairly_photo_u1', profile.avatar_url) }catch(e){}
    } else {
      try{ const lp=localStorage.getItem('pairly_photo_u1'); if(lp) USERS.u1.photo=lp }catch(e){}
    }
    AU_PARTNER_ID = profile.partner_id || null
    if(AU_PARTNER_ID){
      const pp=await sbCall(sbLoadProfile(AU_PARTNER_ID))
      if(user!==AU_SB_ID)return
      if(pp){
        USERS.u2.name   = pp.display_name  || 'Partner'
        USERS.u2.avatar = pp.avatar_emoji  || '🐈'
        USERS.u2.id     = AU_PARTNER_ID
        USERS.u2.inviteCode = pp.invite_code || ''
        if(pp.avatar_url){
          USERS.u2.photo = pp.avatar_url
          try{ localStorage.setItem('pairly_photo_u2', pp.avatar_url) }catch(e){}
        } else {
          try{ const lp=localStorage.getItem('pairly_photo_u2'); if(lp) USERS.u2.photo=lp }catch(e){}
        }
      }
    }
  }
  flagLoad('profile',false)
  updateSBAv()
  await loadAllDataFromSB()
  await loadDateBudgetFromSB()
  updateSBAv()
}

function resetLocalData(){
  currentLoad++
  loadFailures.clear()
  document.getElementById('data-error').hidden=true
  S.budgets={u1:[],u2:[]}; S.expenses={u1:[],u2:[]}; S.insts={u1:[],u2:[]}
  S.instPays=[]; S.goals=[]; S.dateBudget={cats:[],expenses:[],funds:[]}; S.todos=[]; S.wishlist={u1:[],u2:[]}; S.schedule={u1:[],u2:[]}; S.accounts=[]; S.walletSubs=[]; S.savingsCats={u1:[],u2:[]}; S.budgetHistory=[]
}

// ─── BUDGET / FUND CHANGE HISTORY (My Budget, Partner Budget, Monthly Date) ───
async function sbLoadBudgetHistory(){
  if(!SB_READY||!AU_SB_ID) return []
  const ids=[AU_SB_ID]; if(AU_PARTNER_ID) ids.push(AU_PARTNER_ID)
  const {data,error}=await _sb.from('budget_change_history').select('*').in('user_id',ids).order('created_at',{ascending:false}).limit(300)
  if(error) throw error
  return data||[]
}

const loadFailures=new Set()
let currentLoad=0
function flagLoad(section,failed){
  if(failed) loadFailures.add(section)
  else loadFailures.delete(section)
  document.getElementById('data-error').hidden=!loadFailures.size
  document.getElementById('data-error-text').textContent='Could not load '+Array.from(loadFailures).join(', ')+'. Displayed information may be incomplete.'
}
async function retryDataLoad(button){
  if(button.disabled || !AU_SB_ID) return
  button.disabled=true
  button.textContent='Retrying…'
  try {await afterSignIn();renderPage(CUR)}
  catch(err){flagLoad('profile',true);console.warn('Retry failed',err)}
  finally {button.disabled=false;button.textContent='Retry'}
}
async function sbCall(promise){
  let timer
  try {
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Data request timed out')),15000)
    })])
  } finally {clearTimeout(timer)}
}
async function loadAllDataFromSB(){
  if(!SB_READY||!AU_SB_ID)return
  const attempt=++currentLoad, owner=AU_SB_ID, partner=AU_PARTNER_ID
  const obsolete=()=>attempt!==currentLoad || owner!==AU_SB_ID || partner!==AU_PARTNER_ID
  try{
    // All fetches run in parallel — total time = slowest single call
    const [
      budgets, expenses, insts, goals, todos, wl, sched, userCats,
      pb, pe, pi, pt, pw, ps,
      walletTxns, acctRaw, walletSubsRaw, savingsCatsRaw, partnerSavingsCatsRaw, partnerWalletTxns,
      budgetHistoryRaw, payments
    ] = await Promise.all([
      sbCall(sbLoadBudgets(AU_SB_ID)),
      sbCall(sbLoadExpenses(AU_SB_ID)),
      sbCall(sbLoadInstallments(AU_SB_ID)),
      sbCall(sbLoadGoals(AU_SB_ID)),
      sbCall(sbLoadTodos(AU_SB_ID)),
      sbCall(sbLoadWishlist(AU_SB_ID)),
      sbCall(sbLoadSchedule(AU_SB_ID)),
      sbCall(sbLoadCategories(AU_SB_ID)),
      AU_PARTNER_ID ? sbCall(sbLoadBudgets(AU_PARTNER_ID))      : Promise.resolve([]),
      AU_PARTNER_ID ? sbCall(sbLoadExpenses(AU_PARTNER_ID))     : Promise.resolve([]),
      AU_PARTNER_ID ? sbCall(sbLoadInstallments(AU_PARTNER_ID)) : Promise.resolve([]),
      AU_PARTNER_ID ? sbCall(sbLoadTodos(AU_PARTNER_ID))        : Promise.resolve([]),
      AU_PARTNER_ID ? sbCall(sbLoadWishlist(AU_PARTNER_ID))     : Promise.resolve([]),
      AU_PARTNER_ID ? sbCall(sbLoadSchedule(AU_PARTNER_ID))     : Promise.resolve([]),
      sbCall(sbLoadWalletTxns(AU_SB_ID)),
      sbCall(sbLoadAccounts()),
      sbCall(sbLoadWalletSubs()),
      sbCall(sbLoadSavingsCats(AU_SB_ID)),
      AU_PARTNER_ID ? sbCall(sbLoadSavingsCats(AU_PARTNER_ID)) : Promise.resolve([]),
      AU_PARTNER_ID ? sbCall(sbLoadWalletTxns(AU_PARTNER_ID)) : Promise.resolve([]),
      sbCall(sbLoadBudgetHistory()),
      sbCall(sbLoadPaymentHistory([AU_SB_ID,AU_PARTNER_ID].filter(Boolean))),
    ])
    if (obsolete()) return
    S.instPays=payments.map(p=>{
      const owner=p.user_id===AU_SB_ID?'u1':'u2'
      return {id:p.id,iid:p.installment_id,uid:owner,uname:USERS[owner].name,amt:Number(p.amount),
        date:p.payment_date,pm:p.payment_method,autoExp:p.auto_expensed,expenseId:p.expense_id}
    })
    // Map results
    S.budgets.u1=(budgets||[]).map(b=>({id:b.id,uid:'u1',title:b.title,type:b.budget_type||'📋 General',amt:parseFloat(b.amount)||0,spent:parseFloat(b.total_spent)||0,start:b.start_date,days:b.duration_days||null,end:b.end_date||null,status:b.status,xfer:parseFloat(b.transferred)||0,notes:b.notes||'',connected:!!b.connected_to_accounts,acctId:b.account_id||null,allocated:parseFloat(b.allocated_amount)||0}))
    S.budgets.u2=(pb||[]).map(b=>({id:b.id,uid:'u2',title:b.title,type:b.budget_type||'📋 General',amt:parseFloat(b.amount)||0,spent:parseFloat(b.total_spent)||0,start:b.start_date,days:b.duration_days||null,end:b.end_date||null,status:b.status,xfer:parseFloat(b.transferred)||0,notes:b.notes||'',connected:!!b.connected_to_accounts,acctId:b.account_id||null,allocated:parseFloat(b.allocated_amount)||0}))
    S.expenses.u1=(expenses||[]).map(e=>({id:e.id,uid:'u1',bid:e.budget_id,desc:e.description,amt:parseFloat(e.amount)||0,date:e.expense_date,catId:e.category_id||'cat8',pm:e.payment_method||'cash',custCat:e.custom_category||''}))
    S.expenses.u2=(pe||[]).map(e=>({id:e.id,uid:'u2',bid:e.budget_id,desc:e.description,amt:parseFloat(e.amount)||0,date:e.expense_date,catId:e.category_id||'cat8',pm:e.payment_method||'cash',custCat:e.custom_category||''}))
    S.insts.u1=(insts||[]).map(i=>({id:i.id,uid:'u1',bid:i.budget_id||null,name:i.item_name,total:parseFloat(i.total_cost)||0,down:parseFloat(i.down_payment)||0,payAmt:parseFloat(i.payment_amount)||0,freq:i.frequency||'monthly',numPay:i.total_payments||1,paid:i.payments_made||0,nextDue:i.next_due_date,auto:i.auto_add_expense,status:i.status||'active',pm:i.payment_method||'cash'}))
    S.insts.u2=(pi||[]).map(i=>({id:i.id,uid:'u2',bid:i.budget_id||null,name:i.item_name,total:parseFloat(i.total_cost)||0,down:parseFloat(i.down_payment)||0,payAmt:parseFloat(i.payment_amount)||0,freq:i.frequency||'monthly',numPay:i.total_payments||1,paid:i.payments_made||0,nextDue:i.next_due_date,auto:i.auto_add_expense,status:i.status||'active',pm:i.payment_method||'cash'}))
    S.goals=(goals||[]).map(g=>({id:g.id,title:g.title,icon:g.icon||'🎯',target:parseFloat(g.target_amount)||0,color:g.color||'#d4537e',connected:!!g.connected_to_accounts,acctId:g.account_id||null,contributions:(g.savings_contributions||[]).map(c=>({id:c.id,uid:c.user_id===AU_SB_ID?'u1':'u2',amt:parseFloat(c.amount)||0,source:c.source||'manual',note:c.note||'',date:c.contribution_date,acctId:c.account_id||null}))}))
    S.todos=[...(todos||[]).map(t=>({id:t.id,uid:'u1',title:t.title,cat:t.category||'personal',custCat:t.custom_cat||'',pri:t.priority||'mid',due:t.due_date||'',notes:t.notes||'',done:t.is_done||false})),...(pt||[]).map(t=>({id:t.id,uid:'u2',title:t.title,cat:t.category||'personal',custCat:t.custom_cat||'',pri:t.priority||'mid',due:t.due_date||'',notes:t.notes||'',done:t.is_done||false}))]
    S.wishlist.u1=(wl||[]).map(w=>({id:w.id,uid:'u1',name:w.item_name,price:parseFloat(w.target_price)||0,notes:w.notes||'',status:w.status||'planned',url:w.url||''}))
    S.wishlist.u2=(pw||[]).map(w=>({id:w.id,uid:'u2',name:w.item_name,price:parseFloat(w.target_price)||0,notes:w.notes||'',status:w.status||'planned',url:w.url||''}))
    S.schedule.u1=(sched||[]).map(s=>({id:s.id,uid:'u1',label:s.label,day:s.day_of_week,start:s.start_time?.slice(0,5)||'',end:s.end_time?.slice(0,5)||'',room:s.location||'',type:s.sched_type||'onsite',custType:s.custom_type||''}))
    S.schedule.u2=(ps||[]).map(s=>({id:s.id,uid:'u2',label:s.label,day:s.day_of_week,start:s.start_time?.slice(0,5)||'',end:s.end_time?.slice(0,5)||'',room:s.location||'',type:s.sched_type||'onsite',custType:s.custom_type||''}))
    const userCats2=userCats||[]
    // Wallet transactions
    S.wallet.u1=(walletTxns||[]).map(t=>({id:t.id,uid:'u1',desc:t.description,amt:parseFloat(t.amount)||0,type:t.type,date:t.transaction_date,cat:t.category||''}))
    S.wallet.u2=(partnerWalletTxns||[]).map(t=>({id:t.id,uid:'u2',desc:t.description,amt:parseFloat(t.amount)||0,type:t.type,date:t.transaction_date,cat:t.category||''}))
    // Individual savings goals
    // Financial accounts (section='account')
    const allAccts=(acctRaw||[])
    S.accounts=allAccts.filter(a=>a.account_section!=='wallet').map(a=>({
      id:a.id,uid:'u1',name:a.name,type:a.account_type||'💵 Cash',
      openingBalance:parseFloat(a.opening_balance)||0,
      createdAt:a.created_at||null,
      transactions:(a.account_transactions||[]).map(t=>({
        id:t.id,aid:a.id,desc:t.description,amt:parseFloat(t.amount)||0,
        type:t.type,date:t.transaction_date,cat:t.category||'',
        src:t.txn_source||'manual',bid:t.budget_id||null,sgid:t.savings_id||null,ggid:t.shared_goal_id||null
      }))
    }))
    // Wallet sub-categories (section='wallet')
    S.walletSubs=allAccts.filter(a=>a.account_section==='wallet').map(a=>({
      id:a.id,name:a.name,type:a.account_type||'💵 Cash',
      openingBalance:parseFloat(a.opening_balance)||0,
      transactions:(a.account_transactions||[]).map(t=>({
        id:t.id,wid:a.id,desc:t.description,amt:parseFloat(t.amount)||0,
        type:t.type,date:t.transaction_date,cat:t.category||''
      }))
    }))
    // Savings sub-categories
    function mapSavCat(g,uid2){
      const entries=(g.personal_savings_contributions||[]).map(c=>({
        id:c.id,catId:g.id,type:parseFloat(c.amount)>=0?'add':'withdraw',
        amt:Math.abs(parseFloat(c.amount)||0),note:c.note||'',date:c.contribution_date,acctId:c.account_id||null
      }))
      return {id:g.id,uid:uid2,name:g.title,icon:g.icon||'🎯',color:g.color||'#d4537e',entries,connected:!!g.connected_to_accounts,acctId:g.account_id||null}
    }
    S.savingsCats.u1=(savingsCatsRaw||[]).map(g=>mapSavCat(g,'u1'))
    S.savingsCats.u2=(partnerSavingsCatsRaw||[]).map(g=>mapSavCat(g,'u2'))
    // Budget & fund change history
    S.budgetHistory=(budgetHistoryRaw||[]).map(h=>({id:h.id,uid:h.user_id===AU_SB_ID?'u1':'u2',srcType:h.source_type,srcId:h.source_id,label:h.source_label,changeType:h.change_type,prev:parseFloat(h.previous_amount)||0,next:parseFloat(h.new_amount)||0,diff:parseFloat(h.difference)||0,createdAt:h.created_at}))
    // (accounts and wallet subs already mapped above from allAccts)
    if(userCats2.length>0){
      const sbCatMap={}; userCats2.forEach(uc=>sbCatMap[uc.name]=uc.id)
      S.cats=S.cats.map(lc=>{const sbId=sbCatMap[lc.name];return sbId?{...lc,id:sbId}:lc})
      userCats2.forEach(uc=>{if(!S.cats.find(sc=>sc.id===uc.id))S.cats.push({id:uc.id,name:uc.name,icon:uc.icon||'🏷️',color:uc.color||'#95a5a6'})})
    }
    flagLoad('financial records',false)
  }catch(err){if(!obsolete()){console.warn('Load error:',err);flagLoad('financial records',true)}return}
  // Re-render the active page + overview regardless of success/fail or timing
  try{
    buildRepOptions()
    renderOV()
    renderPage(CUR)
  }catch(renderErr){ console.warn('Post-load render error:',renderErr) }
}


// ═══════════════════════════════════════════════════════════
//  🔌 SUPABASE CONFIGURATION — REPLACE THESE TWO VALUES
// ═══════════════════════════════════════════════════════════
function initPetals(){
  const canvas=document.getElementById('petalsCanvas')
  if(!canvas)return
  const isDark=document.documentElement.getAttribute('data-theme')==='dark'
  // Petal shapes — mix of flower petals, sakura, hearts, sparkles
  const shapes=['🌸','🌺','🍀','💮','🌷','✨','🌼','💕','🐾','⭐']
  const count=window.innerWidth<600?8:16
  canvas.innerHTML=''
  for(let i=0;i<count;i++){
    const el=document.createElement('div')
    el.className='petal'
    el.textContent=shapes[i%shapes.length]
    // Randomise position, size, speed, delay
    const left  = Math.random()*100
    const delay = Math.random()*18
    const dur   = 10+Math.random()*18
    const size  = 11+Math.random()*10
    el.style.cssText=`left:${left}%;font-size:${size}px;animation-delay:${delay}s;animation-duration:${dur}s;opacity:0`
    canvas.appendChild(el)
  }
}
// Re-init petals when theme toggles (already called via toggleTheme → renderPage)
const _origToggleTheme=toggleTheme
// Note: toggleTheme is already defined above; petals reinit on re-render handled inline
