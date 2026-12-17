const SUPABASE_URL  = 'https://zyjpztblmkjjqgovmgpx.supabase.co'
const SUPABASE_KEY  = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp5anB6dGJsbWtqanFnb3ZtZ3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwMzQ0MzksImV4cCI6MjA5NTYxMDQzOX0.BYxsU_Dko_YT69Yi781RbKWE5kfsZfnRCqnne-iO5Vk'

let _sb = null
let SB_READY = false
let AU_SB_ID = null          // Real Supabase user ID after login
let AU_PARTNER_ID = null     // Partner's Supabase user ID

function _initSBClient(){
  try{
    const sbLib = window.supabase || window.Supabase
    if(sbLib && typeof sbLib.createClient === 'function' && SUPABASE_URL && SUPABASE_URL !== 'YOUR_SUPABASE_URL_HERE'){
      _sb = sbLib.createClient(SUPABASE_URL, SUPABASE_KEY)
      SB_READY = true
      console.log('✅ Supabase connected to:', SUPABASE_URL)
    } else if(!SUPABASE_URL || SUPABASE_URL === 'YOUR_SUPABASE_URL_HERE'){
      console.warn('⚠️ Supabase URL not set')
    } else if(!sbLib){
      console.error('❌ Supabase library not loaded. window.supabase =', window.supabase)
    }
  }catch(err){
    console.error('❌ Supabase init error:',err)
  }
}

// ── AUTH HELPERS ───────────────────────────────────────────
async function sbSignUp(email, password, name) {
  if (!SB_READY) { toast('⚠️ Supabase not configured yet'); return null }
  const { data, error } = await _sb.auth.signUp({ email, password })
  if (error) { toast('Sign up failed: ' + error.message, '❌'); return null }
  // Create profile row
  await _sb.from('profiles').insert({
    id: data.user.id,
    display_name: name || 'User',
    email: email,
  })
  toast('Account created! Welcome to RK Paw Budget 🐾')
  return data.user
}

async function sbSignIn(email, password) {
  if (!SB_READY) { toast('⚠️ Supabase not configured yet'); return null }
  const { data, error } = await _sb.auth.signInWithPassword({ email, password })
  if (error) { toast('Sign in failed: ' + error.message, '❌'); return null }
  toast('Welcome back! 🐾')
  return data.user
}

async function sbSignOut() {
  if (!SB_READY) return
  await _sb.auth.signOut()
}

async function sbGetUser() {
  if (!SB_READY) return null
  const { data } = await _sb.auth.getUser()
  return data?.user || null
}

// ── PROFILE HELPERS ────────────────────────────────────────
async function sbLoadProfile(userId) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

async function sbSaveProfile(userId, updates) {
  if (!SB_READY) return
  const { error } = await _sb.from('profiles').update(updates).eq('id', userId)
  if (error) console.error('Profile save error:', error)
}

async function sbUploadAvatar(userId, file) {
  if (!SB_READY) return null
  const ext  = file.name.split('.').pop()
  const path = `${userId}/avatar.${ext}`
  const { error } = await _sb.storage.from('avatars').upload(path, file, { upsert: true })
  if (error) { console.error('Avatar upload error:', error); return null }
  const { data } = _sb.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}

// sbLinkPartner is now handled via the link_partner RPC (see linkPartner() above)
// This stub is kept for backwards compatibility
async function sbLinkPartner(myId, partnerCode) {
  if (!SB_READY) return false
  try{
    const {data,error}=await _sb.rpc('link_partner',{my_id:myId,partner_code:partnerCode.toUpperCase()})
    return !error && data!==false
  }catch(err){ console.error('sbLinkPartner error:',err); return false }
}

// ── BUDGET HELPERS ─────────────────────────────────────────
async function sbReadAll(buildQuery) {
  const rows=[]
  const size=250
  for(let offset=0;;offset+=size){
    const {data,error}=await buildQuery().order('id').range(offset,offset+size-1)
    if(error)throw error
    rows.push(...data)
    if(data.length<size)return rows
  }
}

async function sbLoadBudgets(userId) {
  if (!SB_READY) return []
  return sbReadAll(()=>_sb.from('budgets').select('*').eq('user_id',userId).order('start_date',{ascending:false}))
}

async function sbCreateBudget(budget) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('budgets').insert(budget).select().single()
  if (error) { console.error('Budget create error:', error); return null }
  return data
}

async function sbUpdateBudget(id, updates) {
  if (!SB_READY) return
  const { error } = await _sb.from('budgets').update(updates).eq('id', id)
  if (error) console.error('Budget update error:', error)
}

async function sbDeleteBudget(id) {
  if (!SB_READY) return
  const { error } = await _sb.from('budgets').delete().eq('id', id).select('id').single()
  if (error) throw error
}

// ── EXPENSE HELPERS ────────────────────────────────────────
async function sbLoadExpenses(userId) {
  if (!SB_READY) return []
  return sbReadAll(()=>_sb.from('expenses').select('*').eq('user_id',userId).order('expense_date',{ascending:false}))
}

async function sbCreateExpense(expense) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('expenses').insert(expense).select().single()
  if (error) { console.error('Expense create error:', error); return null }
  return data
}

async function sbUpdateExpense(id, updates) {
  if (!SB_READY) return
  const { data, error } = await _sb.from('expenses').update(updates).eq('id', id).select('id').single()
  return !error && data?.id === id
}

async function sbDeleteExpense(id) {
  if (!SB_READY) return
  const { data, error } = await _sb.from('expenses').delete().eq('id', id).select('id').single()
  return !error && data?.id === id
}

// ── INSTALLMENT HELPERS ────────────────────────────────────
async function sbLoadInstallments(userId) {
  if (!SB_READY) return []
  const { data, error } = await _sb.from('installments')
    .select('*').eq('user_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  return data
}

async function sbCreateInstallment(inst) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('installments').insert(inst).select().single()
  if (error) { console.error('Installment create error:', error); return null }
  return data
}

async function sbDeleteInstallment(id) {
  if (!SB_READY) return
  const { error } = await _sb.from('installments').delete().eq('id', id)
  if (error) console.error('Installment delete error:', error)
}

async function sbLoadPaymentHistory(userIds) {
  return sbReadAll(()=>_sb.from('installment_payments').select('*').in('user_id',userIds))
}

// ── SAVINGS GOAL HELPERS ───────────────────────────────────
async function sbLoadGoals(userId) {
  if (!SB_READY) return []
  // Load goals owned by this user OR partner (shared savings)
  const ids=[userId]
  if(AU_PARTNER_ID&&AU_PARTNER_ID!==userId)ids.push(AU_PARTNER_ID)
  const { data, error } = await _sb.from('savings_goals')
    .select('*, savings_contributions(*)')
    .in('owner_id', ids)
  if (error) throw error
  return data||[]
}

async function sbCreateGoal(goal) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('savings_goals').insert(goal).select().single()
  if (error) { console.error('Goal create error:', error); return null }
  return data
}

async function sbDeleteGoal(id) {
  if (!SB_READY) return
  const { error } = await _sb.from('savings_goals').delete().eq('id', id)
  if (error) console.error('Goal delete error:', error)
}

async function sbAddContribution(contribution) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('savings_contributions').insert(contribution).select().single()
  if (error) { console.error('Contribution error:', error); return null }
  return data
}

// ── CATEGORY HELPERS ───────────────────────────────────────
async function sbLoadCategories(userId) {
  if (!SB_READY) return []
  const { data, error } = await _sb.from('categories').select('*').eq('user_id', userId)
  if (error) throw error
  return data
}

async function sbSeedDefaultCategories(userId) {
  // Call once on first sign-up to create default categories for the user
  if (!SB_READY) return
  const defaults = [
    { user_id: userId, name: 'Food & Dining',  icon: '🍜', color: '#d4537e', is_default: true },
    { user_id: userId, name: 'Groceries',      icon: '🛒', color: '#e07e3a', is_default: true },
    { user_id: userId, name: 'Transport',      icon: '🚗', color: '#3aaa7e', is_default: true },
    { user_id: userId, name: 'Bills',          icon: '📱', color: '#6b7bdb', is_default: true },
    { user_id: userId, name: 'Entertainment',  icon: '🎮', color: '#9b59b6', is_default: true },
    { user_id: userId, name: 'Health',         icon: '💊', color: '#e74c3c', is_default: true },
    { user_id: userId, name: 'Shopping',       icon: '🛍️', color: '#f39c12', is_default: true },
    { user_id: userId, name: 'Other',          icon: '✨', color: '#95a5a6', is_default: true },
  ]
  await _sb.from('categories').insert(defaults)
}

// ── TODO HELPERS ───────────────────────────────────────────
async function sbLoadTodos(userId) {
  if (!SB_READY) return []
  const { data, error } = await _sb.from('todos')
    .select('*').eq('user_id', userId).order('due_date', { ascending: true })
  if (error) throw error
  return data
}

async function sbCreateTodo(todo) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('todos').insert(todo).select().single()
  if (error) { console.error('Todo create error:', error); return null }
  return data
}

async function sbUpdateTodo(id, updates) {
  if (!SB_READY) return
  await _sb.from('todos').update(updates).eq('id', id)
}

async function sbDeleteTodo(id) {
  if (!SB_READY) return
  await _sb.from('todos').delete().eq('id', id)
}

// ── SCHEDULE HELPERS ───────────────────────────────────────
async function sbLoadSchedule(userId) {
  if (!SB_READY) return []
  const { data, error } = await _sb.from('schedules')
    .select('*').eq('user_id', userId).order('start_time')
  if (error) throw error
  return data
}

async function sbCreateScheduleEntry(entry) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('schedules').insert(entry).select().single()
  if (error) { console.error('Schedule create error:', error); return null }
  return data
}

async function sbDeleteScheduleEntry(id) {
  if (!SB_READY) return
  await _sb.from('schedules').delete().eq('id', id)
}

// ── WISHLIST HELPERS ───────────────────────────────────────
async function sbLoadWishlist(userId) {
  if (!SB_READY) return []
  const { data, error } = await _sb.from('wishlist')
    .select('*').eq('user_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  return data
}

async function sbCreateWishItem(item) {
  if (!SB_READY) return null
  const { data, error } = await _sb.from('wishlist').insert(item).select().single()
  if (error) { console.error('Wishlist create error:', error); return null }
  return data
}

async function sbUpdateWishItem(id, updates) {
  if (!SB_READY) return
  await _sb.from('wishlist').update(updates).eq('id', id)
}

async function sbDeleteWishItem(id) {
  if (!SB_READY) return
  await _sb.from('wishlist').delete().eq('id', id)
}

// ── REALTIME SUBSCRIPTION ──────────────────────────────────
// Uncomment and call subscribeRealtime() after user signs in
// to automatically refresh UI when partner makes changes.
/*
function subscribeRealtime(onUpdate) {
  if (!SB_READY) return
  _sb.channel('pairly-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses'       }, onUpdate)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'budgets'        }, onUpdate)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_contributions' }, onUpdate)
    .subscribe()
}
*/

// ── RECEIPT UPLOAD ─────────────────────────────────────────
async function sbUploadReceipt(userId, file) {
  if (!SB_READY) return null
  const ext  = file.name.split('.').pop()
  const path = `${userId}/${Date.now()}.${ext}`
  const { error } = await _sb.storage.from('receipts').upload(path, file)
  if (error) { console.error('Receipt upload error:', error); return null }
  const { data } = _sb.storage.from('receipts').getPublicUrl(path)
  return data.publicUrl
}

