const iconPaths = {
  home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  accounts:'M20 8V6H5a2 2 0 0 1 0-4h12v4M3 4v14a2 2 0 0 0 2 2h15V9H5m15 3h-4a2 2 0 0 0 0 4h4',
  budget:'M20.8 13A9 9 0 1 1 11 3v10zM14 2v8h8a9 9 0 0 0-8-8Z',
  save:'M5 9Q7 5 12 5h3l4-2v5l2 2h1v5h-3l-2 3v3h-3v-2H9v2H6l-.5-4Q1 14 5 9ZM4 11q-3 1-3-2m9 0h3m4 2v.5',
  heart:'M12 21 4 13C-3 6 6-1 12 6c6-7 15 0 8 7Z',
  bar:'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z',
  line:'M3 3v17h18M6 14l5-6 4 4 6-7',
  calendar:'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM7 3v4m10-4v4M3 10h18m-13 5h1m4 0h2',
  settings:'M10 3h4l.5 2 2 1 2-.5 2 3-1.5 2v3l1.5 2-2 3-2-.5-2 1-.5 2h-4l-.5-2-2-1-2 .5-2-3 1.5-2v-3l-1.5-2 2-3 2 .5 2-1ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  switch:'M3 7h17l-4-4m5 14H4l4 4',
  logout:'M11 3H4v18h7m-1-9h11l-5-5m5 5-5 5',
  plus:'M12 5v14M5 12h14',close:'M6 6l12 12M18 6 6 18',
  menu:'M3 6h18M3 12h18M3 18h18',arrow:'M4 12h16l-6-6m6 6-6 6',
  down:'m6 9 6 6 6-6',next:'m10 6 6 6-6 6',income:'M18 6 6 18m0-10v10h10',
  eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden:'M3 3l18 18M6 7Q3 9 2 12q6 9 14 6m-6-13Q17 4 22 12l-3 4',
  moon:'M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  expense:'M5 3h14v18l-4-2-3 2-3-2-4 2ZM9 8h6m-6 4h6'
}

function pawIcon(name) {
  const art = name === 'paw'
    ? '<g fill="currentColor" stroke="none"><ellipse cx="4" cy="10" rx="2.5" ry="3.5" transform="rotate(-28 4 10)"/><ellipse cx="9" cy="5" rx="2.6" ry="3.6"/><ellipse cx="16" cy="5.5" rx="2.6" ry="3.6"/><ellipse cx="21" cy="11" rx="2.4" ry="3.4" transform="rotate(25 21 11)"/><path d="M5 17Q12 4 19 17C22 23 16 23 12 21C8 23 2 23 5 17"/></g>'
    : '<path d="'+iconPaths[name]+'"/>'
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>'
}

const navGroups = [
  {title:'Dashboard',icon:'home',pages:{overview:'Dashboard'}},
  {title:'Accounts',icon:'accounts',pages:{myaccounts:'Accounts',transactions:'Transactions'}},
  {title:'Budgets',icon:'budget',pages:{mine:'Mine',partner:'Partner'}},
  {title:'Savings',icon:'save',pages:{mysavings:'Mine',partnersavings:'Partner'}},
  {title:'Reports',icon:'bar',pages:{reports:'Reports & history'}},
  {title:'Together',icon:'heart',pages:{shared:'Shared goals',datebudget:'Monthly date'}},
  {title:'Planner',icon:'calendar',pages:{todo:'Tasks & schedule',wishlist:'Wishlist'}},
  {title:'Settings',icon:'settings',pages:{profile:'Profile',categories:'Categories'}}
]

function initNavigation() {
  initPetals()
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=pawIcon(el.dataset.icon))
  const links=document.getElementById('main-links')
  for (const group of navGroups.slice(0,-1)) {
    const page=Object.keys(group.pages)[0]
    const button=document.createElement('button')
    button.className='paw-link'
    button.dataset.page=page
    button.onclick=()=>gp(page)
    button.innerHTML=pawIcon(group.icon)+group.title
    links.append(button)
  }
  const monthPicker=document.getElementById('dash-month')
  const now=new Date()
  for(let offset=0;offset<12;offset++){
    const date=new Date(now.getFullYear(),now.getMonth()-offset,1)
    monthPicker.add(new Option(date.toLocaleDateString('en-PH',{month:'long',year:'numeric'}),localDate(date).slice(0,7)))
  }
  let dark=false
  try {dark=localStorage.getItem('paw-theme')==='dark'} catch {}
  applyTheme(dark)
  try {document.documentElement.classList.toggle('menu-collapsed',localStorage.getItem('paw-menu')==='collapsed')} catch {}
  showNavigation('overview')
  closeMobMenu()
}

function initPetals(){
  const layer=document.getElementById('petalsCanvas')
  const setting=document.getElementById('flower-motion')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const flowers=['🌸','🌺','🍀','💮','🌷','✨','🌼','💕','🐾','⭐']
  // The outer trails stay visible in the gutters beside the cards.
  const positions=['0%','50%','100%','27%','72%','0%','100%','54%','35%','85%','13%','67%','96%','0%','100%','54%']
  positions.forEach((left,index)=>{
    const petal=document.createElement('span')
    petal.className='petal'
    petal.textContent=flowers[index%flowers.length]
    const duration=12+Math.random()*15
    const progress=(index*0.38+0.08)%1
    if(left==='100%') petal.style.right='0'
    else petal.style.left=left
    petal.style.fontSize=(13+Math.random()*8)+'px'
    petal.style.animationDuration=duration+'s'
    petal.style.animationDelay=(-progress*duration)+'s'
    layer.append(petal)
  })
  function update(){
    let enabled=true
    try {enabled=localStorage.getItem('paw-flowers')!=='paused'} catch {}
    setting.checked=enabled&&!reduced.matches
    setting.disabled=reduced.matches
    layer.classList.toggle('paused',!setting.checked)
  }
  setting.addEventListener('change',()=>{
    layer.classList.toggle('paused',!setting.checked)
    try {localStorage.setItem('paw-flowers',setting.checked?'moving':'paused')} catch {}
  })
  reduced.addEventListener('change',update)
  update()
}

function showNavigation(page){
  const group=navGroups.find(section=>Object.hasOwn(section.pages,page))
  if(!group) return
  const mainPage=Object.keys(group.pages)[0]
  document.querySelectorAll('[data-page]').forEach(button=>{
    if(button.dataset.page===mainPage) button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  })
  document.getElementById('more-links').classList.toggle('selected',!['overview','mine','mysavings'].includes(mainPage))
  document.getElementById('tpTitle').textContent=group.title
  document.getElementById('month-filter').hidden=page!=='overview'
  const tabs=document.getElementById('section-tabs')
  tabs.replaceChildren()
  tabs.hidden=Object.keys(group.pages).length===1
  if(!tabs.hidden){
    for(const [key,label] of Object.entries(group.pages)){
      const button=document.createElement('button')
      button.textContent=label
      button.setAttribute('aria-pressed',String(page===key))
      button.onclick=()=>gp(key)
      tabs.append(button)
    }
  }
}

function gp(page){
  const target=document.getElementById('page-'+page)
  if (!target) return
  CUR=page
  document.querySelector('.page.active')?.classList.remove('active')
  target.classList.add('active')
  showNavigation(page)
  closeMobMenu()
  renderPage(page)
  window.scrollTo(0,0)
  document.getElementById('tpTitle').focus({preventScroll:true})
}

function applyTheme(dark){
  document.documentElement.dataset.theme=dark?'dark':'light'
  const button=document.getElementById('theme-button')
  button.innerHTML=pawIcon(dark?'sun':'moon')
  button.setAttribute('aria-label',dark?'Use light mode':'Use dark mode')
}

function toggleTheme(){
  const dark=document.documentElement.dataset.theme!=='dark'
  applyTheme(dark)
  try {localStorage.setItem('paw-theme',dark?'dark':'light')} catch {}
  renderPage(CUR)
}

const compactMenu=matchMedia('(max-width: 980px)')
let drawerOpener
function setDesktopCollapsed(collapsed){
  document.documentElement.classList.toggle('menu-collapsed',collapsed)
  try {localStorage.setItem('paw-menu',collapsed?'collapsed':'expanded')} catch {}
}
function setDrawer(open){
  const drawer=document.getElementById('SB')
  const expanded=compactMenu.matches?open:!document.documentElement.classList.contains('menu-collapsed')
  drawer.classList.toggle('mob-open',open)
  drawer.inert=!expanded
  document.getElementById('mobBd').classList.toggle('show',open)
  document.getElementById('MC').inert=open
  document.querySelector('.phone-tabs').inert=open
  for(const id of ['hamBtn','more-links','menu-emblem']) document.getElementById(id).setAttribute('aria-expanded',String(expanded))
  document.body.style.overflow=open?'hidden':''
}
function openMobMenu(opener){
  drawerOpener=opener
  if(!compactMenu.matches)setDesktopCollapsed(false)
  setDrawer(compactMenu.matches)
  document.getElementById('menu-emblem').focus()
}
function closeMobMenu(){
  const wasOpen=document.getElementById('SB').classList.contains('mob-open')
  setDrawer(false)
  if(wasOpen&&drawerOpener?.getClientRects().length)drawerOpener.focus()
}
function collapseMenu(){
  if(compactMenu.matches){closeMobMenu();return}
  setDesktopCollapsed(true)
  setDrawer(false)
  document.getElementById('hamBtn').focus()
}
compactMenu.addEventListener('change',closeMobMenu)
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && document.getElementById('SB').classList.contains('mob-open')){
    closeMobMenu()
  }
})
