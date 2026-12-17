// Run with @electric-sql/pglite available on NODE_PATH. All tables are in memory.
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {PGlite} = require('@electric-sql/pglite')

test('record, replay, undo and rollback use one PostgreSQL transaction', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      create schema auth;
      create role anon; create role authenticated;
      create function auth.uid() returns integer language sql as 'select 1';
      create table budgets(id int primary key, user_id int);
      create table installments(id int primary key, user_id int, payments_made int, total_payments int,
        status text, payment_amount numeric, auto_add_expense boolean, budget_id int, item_name text, payment_method text);
      create table expenses(id serial primary key, user_id int, budget_id int, description text,
        amount numeric, expense_date date, category_id int, payment_method text);
      create table installment_payments(id serial primary key, user_id int, installment_id int,
        amount numeric, payment_date date, payment_method text, auto_expensed boolean, expense_id int references expenses);
      insert into budgets values(1,1);
      insert into installments values(1,1,0,2,'active',50,true,1,'Laptop','cash');
    `)
    await db.exec(readFileSync(join(__dirname,'../supabase/migrations/202612170001_installment_payments.sql'),'utf8'))
    const record=(expected, token)=>db.query(
      'select record_installment_payment(1,current_date,$1,$2,1,4)',
      [expected, '00000000-0000-4000-a000-'+String(token).padStart(12,'0')])
    const undo=id=>db.query('select undo_installment_payment(1,$1)',[id])
    const state=async()=>(await db.query(`select payments_made,status,
      (select count(*)::int from expenses) as expenses,
      (select count(*)::int from installment_payments) as payments from installments`)).rows[0]
    await record(0,1)
    await record(0,1)
    await assert.rejects(record(0,2))
    await record(1,2)
    assert.deepEqual(await state(),{payments_made:2,status:'completed',expenses:2,payments:2})
    await undo(1)
    await undo(1)
    assert.deepEqual((await db.query('select id from expenses')).rows,[{id:2}])
    await db.exec("alter table installments add check(payments_made<2)")
    await assert.rejects(record(1,3))
    assert.deepEqual(await state(),{payments_made:1,status:'active',expenses:1,payments:1})
    await db.exec("alter table installments add check(payments_made>0)")
    await assert.rejects(undo(2))
    assert.deepEqual(await state(),{payments_made:1,status:'active',expenses:1,payments:1})
  } finally { await db.close() }
})
