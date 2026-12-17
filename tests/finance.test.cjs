const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function load(script, context = {}) {
  const source = fs.readFileSync(path.join(__dirname, '../js', script), 'utf8')
  return vm.runInNewContext(source, context)
}

test('dates follow the local calendar across midnight and month boundaries', () => {
  const context = {}
  load('finance.js', context)
  assert.equal(context.localDate(new Date(2026, 11, 5, 1, 30)), '2026-12-05')
  assert.equal(vm.runInNewContext("addD('2026-12-31', 1)", context), '2027-01-01')
})

test('account balance includes opening funds, income and expenses', () => {
  const context = {}
  load('finance.js', context)
  assert.equal(context.acctBalance({openingBalance: 100, transactions: [
    {type:'income', amt:50}, {type:'expense', amt:25}
  ]}), 125)
})

test('expense mutations require confirmation for the exact saved row', async () => {
  let reply
  const query = {
    update() { return this }, delete() { return this }, eq() { return this },
    select() { return this }, async single() { return reply }
  }
  const context = { client: { from: () => query } }
  load('supabase.js', context)
  vm.runInNewContext('_sb = client; SB_READY = true', context)
  for (const mutate of [context.sbUpdateExpense, context.sbDeleteExpense]) {
    reply = {data:null, error:{message:'Unavailable'}}
    assert.equal(await mutate('expense1', {}), false)
    reply = {data:null, error:null}
    assert.equal(await mutate('expense1', {}), false)
    reply = {data:{id:'expense1'}, error:null}
    assert.equal(await mutate('expense1', {}), true)
  }
})
