const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {PGlite}=require('@electric-sql/pglite')

test('reservations, spending, transfer retries and recurring month ends reconcile',async()=>{
  const db=new PGlite()
  const uuid=n=>'00000000-0000-4000-a000-'+String(n).padStart(12,'0')
  const [owner,a,b,budget,transfer,rule,other,c]=Array.from({length:8},(_,i)=>uuid(i+1))
  const balance=async id=>Number((await db.query('select get_account_balance($1) as balance',[id])).rows[0].balance)
  try{
    await db.exec(`
      create role anon; create role authenticated; create schema auth;
      create function auth.uid() returns uuid language sql as 'select ''${owner}''::uuid';
      create table profiles(id uuid primary key);
      create table financial_accounts(id uuid primary key,user_id uuid,account_section text,opening_balance numeric);
      create table budgets(id uuid primary key,user_id uuid,title text,amount numeric,total_spent numeric default 0,
        end_date date,status text default 'active',transferred numeric default 0,connected_to_accounts boolean,account_id uuid,allocated_amount numeric);
      create table account_transactions(id uuid default gen_random_uuid() primary key,user_id uuid,account_id uuid,amount numeric,
        type text,description text,transaction_date date,category text,txn_source text default 'manual',created_at timestamptz default now(),budget_id uuid);
      create table expenses(id uuid default gen_random_uuid(),user_id uuid,budget_id uuid references budgets on delete set null,amount numeric,created_at timestamptz default now());
      create table budget_change_history(user_id uuid,source_type text,source_id uuid,source_label text,change_type text,previous_amount numeric,new_amount numeric,difference numeric);
      create function sync_budget_spent() returns trigger language plpgsql as $$ begin
        update budgets set total_spent=(select coalesce(sum(amount),0) from expenses where budget_id=new.budget_id) where id=new.budget_id;
        return null; end $$;
      create trigger trg_sync_budget_spent after insert or update on expenses for each row execute function sync_budget_spent();
      insert into profiles values('${owner}'),('${other}');
      insert into financial_accounts values('${a}','${owner}','account',1000),('${b}','${owner}','account',0),('${c}','${other}','account',300);
      insert into budgets(id,user_id,title,amount,connected_to_accounts,account_id) values('${budget}','${owner}','Food',400,true,'${a}');
      insert into expenses(user_id,budget_id,amount) values('${owner}','${budget}',50);
      insert into account_transactions(account_id,user_id,type,amount,txn_source,budget_id) values('${a}','${owner}','expense',400,'budget_allocation','${budget}');
    `)
    await db.exec(readFileSync(join(__dirname,'../supabase/migrations/202612170002_unified_finance.sql'),'utf8'))
    await db.exec(`create trigger trg_budget_validate_connection before insert or update on budgets for each row execute function budget_validate_connection();
      create trigger trg_budget_sync_account_txn after insert or update or delete on budgets for each row execute function budget_sync_account_txn();`)
    assert.equal(await balance(a),600)
    await db.query('insert into expenses(user_id,budget_id,amount) values($1,$2,100)',[owner,budget])
    assert.equal(await balance(a),600)
    const archive=uuid(9)
    await db.query("insert into budgets(id,user_id,title,amount,connected_to_accounts,account_id) values($1,$2,'Old goal',25,true,$3)",[archive,owner,a])
    await db.query("update budgets set status='auto-transferred',transferred=25 where id=$1",[archive])
    await db.query('delete from budgets where id=$1',[archive])
    assert.equal(await balance(a),575)
    await db.query("insert into account_transactions(account_id,user_id,type,amount) values($1,$2,'income',25)",[a,owner])
    const send=(to,amt,id=transfer)=>db.query('select record_account_transfer($1,$2,$3,$4,current_date)',[id,a,to,amt])
    await assert.rejects(send(c,10))
    await assert.rejects(send(a,10))
    await assert.rejects(send(b,601))
    await send(b,125.25);await send(b,125.25)
    await assert.rejects(send(b,100))
    assert.equal(await balance(a),474.75)
    assert.equal(await balance(b),125.25)
    await db.query('update budgets set connected_to_accounts=false where id=$1',[budget])
    assert.equal(await balance(a),724.75)
    await db.query('insert into expenses(user_id,budget_id,amount) values($1,$2,30)',[owner,budget])
    assert.equal(await balance(a),724.75)
    await db.query('delete from budgets where id=$1',[budget])
    assert.equal(await balance(a),724.75)
    await db.query("insert into recurring_payments values($1,$2,$3,'Rent',20,'expense','monthly','2024-01-31','2024-01-31',true)",[rule,owner,b])
    const post=date=>db.query('select post_recurring_payment($1,$2)',[rule,date])
    await post('2024-01-31');await post('2024-01-31')
    assert.equal(await balance(b),105.25)
    await post('2024-02-29')
    assert.equal((await db.query('select next_due::text from recurring_payments')).rows[0].next_due,'2024-03-31')
    await db.exec('update recurring_payments set active=false')
    await assert.rejects(post('2024-03-31'))
    await db.exec('update recurring_payments set active=true,amount=500')
    await assert.rejects(post('2024-03-31'))
    assert.equal(await balance(b),85.25)
  }finally{await db.close()}
})
