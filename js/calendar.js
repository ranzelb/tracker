// An empty selection follows the device's local calendar across midnight.
let dashboardSelection=''
let calendarMonth=''
const calendarEl=id=>document.getElementById('calendar-'+id)
const calendarDate=iso=>new Date(iso+'T12:00:00')
const calendarISO=date=>localDate(date).padStart(10,'0')

function dashboardPeriod(){
  const today=tod()
  const selected=dashboardSelection||today
  const daily=selected.length===10
  const month=selected.slice(0,7)
  const last=calendarDate(month+'-01')
  last.setMonth(last.getMonth()+1,0)
  const end=daily?selected:month===today.slice(0,7)?today:calendarISO(last)
  const start=daily?selected:month+'-01'
  const label=daily?fmtD(selected):monthName(start)
  return {daily,start,end,month,label,historical:end<today,days:daily?1:Number(end.slice(-2)),
    includes:row=>row.date>=start&&row.date<=end}
}

function closeDashboardCalendar(restoreFocus=false){
  document.getElementById('dashboard-calendar').hidden=true
  calendarEl('toggle').setAttribute('aria-expanded','false')
  if(restoreFocus)calendarEl('toggle').focus()
}

function updateCalendarLabel(){
  const {label}=dashboardPeriod()
  calendarEl('label').textContent=label
  calendarEl('toggle').setAttribute('aria-label','Choose dashboard date, '+label)
}

function selectDashboardDate(value){
  dashboardSelection=value===tod()?'':value
  updateCalendarLabel()
  closeDashboardCalendar(true)
  renderOV()
}

function drawCalendar(){
  const today=tod(),month=calendarEl('month')
  month.max=today.slice(0,7)
  month.value=calendarMonth
  calendarEl('prev').disabled=calendarMonth==='0001-01'
  calendarEl('next').disabled=calendarMonth>=month.max
  const first=calendarDate(calendarMonth+'-01')
  const last=calendarDate(calendarMonth+'-01')
  last.setMonth(last.getMonth()+1,0)
  const days=calendarEl('days')
  days.replaceChildren()
  for(let day=1;day<=last.getDate();day++){
    const iso=calendarMonth+'-'+String(day).padStart(2,'0')
    const button=document.createElement('button')
    button.type='button'
    button.textContent=day
    button.setAttribute('aria-label',fmtD(iso))
    button.setAttribute('aria-pressed',String(iso===(dashboardSelection||today)))
    if(day===1)button.style.gridColumnStart=first.getDay()+1
    if(iso===today)button.setAttribute('aria-current','date')
    button.disabled=iso>today
    button.onclick=()=>selectDashboardDate(iso)
    days.append(button)
  }
}

function initDashboardCalendar(){
  const panel=document.getElementById('dashboard-calendar')
  const toggle=calendarEl('toggle'),month=calendarEl('month')
  updateCalendarLabel()
  toggle.onclick=()=>{
    if(!panel.hidden){closeDashboardCalendar();return}
    calendarMonth=dashboardPeriod().month
    drawCalendar()
    panel.hidden=false
    toggle.setAttribute('aria-expanded','true')
    ;(calendarEl('days').querySelector('[aria-pressed="true"]')||month).focus()
  }
  const move=offset=>{
    const first=calendarDate(calendarMonth+'-01')
    first.setMonth(first.getMonth()+offset)
    calendarMonth=calendarISO(first).slice(0,7)
    drawCalendar()
  }
  calendarEl('prev').onclick=()=>move(-1)
  calendarEl('next').onclick=()=>move(1)
  month.onchange=()=>{
    if(/^\d{4}-(0[1-9]|1[0-2])$/.test(month.value)&&month.value>=month.min&&month.value<=month.max)calendarMonth=month.value
    drawCalendar()
  }
  calendarEl('today').onclick=()=>selectDashboardDate(tod())
  calendarEl('whole').onclick=()=>selectDashboardDate(calendarMonth)
  document.addEventListener('click',e=>{
    if(!panel.hidden&&!document.getElementById('month-filter').contains(e.target))closeDashboardCalendar()
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){e.preventDefault();closeDashboardCalendar(true)}
  })
  let lastToday=tod(),timer
  function refreshClock(){
    clearTimeout(timer)
    const now=new Date(),today=localDate(now)
    if(today!==lastToday){
      if(!dashboardSelection&&calendarMonth===lastToday.slice(0,7))calendarMonth=today.slice(0,7)
      lastToday=today
      updateCalendarLabel()
      if(!panel.hidden)drawCalendar()
      if(CUR==='overview')renderOV()
    }
    const midnight=new Date(now)
    midnight.setHours(24,0,0,0)
    timer=setTimeout(refreshClock,midnight-now+50)
  }
  refreshClock()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshClock()})
  window.addEventListener('pageshow',refreshClock)
}
