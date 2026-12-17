-- Apply before publishing the matching frontend.
create table public.account_transfers (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_account uuid not null references public.financial_accounts(id),
  to_account uuid not null references public.financial_accounts(id),
  amount numeric not null check (amount > 0 and amount < 'Infinity'::numeric and amount = round(amount,2)),
  posted_on date not null,
  check (from_account <> to_account)
);
create index on public.account_transfers(from_account);
create index on public.account_transfers(to_account);
alter table public.account_transfers enable row level security;
revoke all on public.account_transfers from public, anon, authenticated;
grant select on public.account_transfers to authenticated;
create policy read_transfers on public.account_transfers for select to authenticated using (user_id = auth.uid());

create table public.recurring_payments (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  account_id uuid not null references public.financial_accounts(id),
  description text not null check (length(trim(description)) between 1 and 150),
  amount numeric not null check (amount > 0 and amount < 'Infinity'::numeric and amount = round(amount,2)),
  kind text not null check (kind in ('income','expense')),
  frequency text not null check (frequency in ('weekly','monthly')),
  starts_on date not null,
  next_due date not null,
  active boolean not null default true
);
create index on public.recurring_payments(user_id,next_due);
alter table public.recurring_payments enable row level security;
revoke all on public.recurring_payments from public, anon, authenticated;
grant select, insert on public.recurring_payments to authenticated;
grant update(active) on public.recurring_payments to authenticated;
create policy read_rules on public.recurring_payments for select to authenticated using (user_id = auth.uid());
create policy add_rules on public.recurring_payments for insert to authenticated with check (
  user_id=auth.uid() and starts_on=next_due and exists(select 1 from public.financial_accounts a
    where a.id=account_id and a.user_id=auth.uid() and a.account_section is distinct from 'wallet')
);
create policy pause_rules on public.recurring_payments for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
alter table public.account_transactions add column recurring_id uuid references public.recurring_payments(id);
create unique index recurring_occurrence on public.account_transactions(recurring_id,transaction_date) where recurring_id is not null;

alter table public.expenses add column funding_account_id uuid references public.financial_accounts(id) on delete set null;
alter table public.expenses disable trigger trg_sync_budget_spent;
-- Reconstruct the funding at entry time, including budgets subsequently unlinked
-- or moved. Expenses without an identifiable historical allocation stay unassigned.
with funded_accounts as (
  select e.id,t.account_id from public.expenses e join public.account_transactions t
    on t.budget_id=e.budget_id and t.created_at<=e.created_at
  where t.txn_source in ('budget_allocation','budget_return') and t.account_id is not null
  group by e.id,t.account_id
  having sum(case when t.txn_source='budget_allocation' then t.amount else -t.amount end)>0
), unambiguous as (
  select id,min(account_id::text)::uuid as account_id from funded_accounts group by id having count(*)=1
)
update public.expenses e set funding_account_id=f.account_id from unambiguous f where e.id=f.id;
alter table public.expenses enable trigger trg_sync_budget_spent;
create index on public.expenses(funding_account_id);

-- Historical allocation rows remain available for auditing. Reservations are now
-- calculated from the remaining budget rather than from allocation ledger rows.
create or replace function public.get_account_balance(p_account_id uuid) returns numeric
language sql stable set search_path = '' as $$
  select coalesce(a.opening_balance,0)
    + coalesce((select sum(case when t.type='income' then t.amount else -t.amount end)
        from public.account_transactions t where t.account_id=a.id
        and coalesce(t.txn_source,'manual') not in ('budget_allocation','budget_return')),0)
    + coalesce((select sum(amount) from public.account_transfers where to_account=a.id),0)
    - coalesce((select sum(amount) from public.account_transfers where from_account=a.id),0)
    - coalesce((select sum(amount) from public.expenses where funding_account_id=a.id),0)
    - coalesce((select sum(case when status='active' then greatest(amount-coalesce(total_spent,0),0)
                   else 0 end)
        from public.budgets where account_id=a.id and connected_to_accounts),0)
  from public.financial_accounts a where a.id=p_account_id
$$;

create or replace function public.budget_validate_connection() returns trigger language plpgsql security definer set search_path='' as $$
declare needed numeric; prior numeric:=0;
begin
  if not coalesce(new.connected_to_accounts,false) then
    new.account_id:=null; new.allocated_amount:=0; return new;
  end if;
  perform 1 from public.financial_accounts where id=new.account_id and user_id=new.user_id for update;
  if not found then raise exception 'Choose an account belonging to the budget owner'; end if;
  needed:=case when new.status='active' then greatest(new.amount-coalesce(new.total_spent,0),0) else 0 end;
  if tg_op='UPDATE' and old.account_id=new.account_id and old.connected_to_accounts then
    prior:=case when old.status='active' then greatest(old.amount-coalesce(old.total_spent,0),0) else 0 end;
  end if;
  if needed>prior and needed-prior>public.get_account_balance(new.account_id) then
    raise exception 'Insufficient available funds to reserve this budget';
  end if;
  new.allocated_amount:=needed;
  return new;
end $$;
create or replace function public.budget_sync_account_txn() returns trigger language plpgsql security definer set search_path='' as $$
declare saved numeric:=0; prior_saved numeric:=0; funding uuid;
begin
  -- Once moved to savings the money stays spent, even if its budget is deleted.
  if tg_op<>'DELETE' then
    funding:=new.account_id;
    if new.status<>'active' then saved:=coalesce(new.transferred,0); end if;
    if tg_op='UPDATE' and old.status<>'active' then
      prior_saved:=coalesce(old.transferred,0);
      funding:=coalesce(old.account_id,funding);
    end if;
    if funding is not null and saved<>prior_saved then
      insert into public.account_transactions(account_id,user_id,description,amount,type,transaction_date,category,txn_source)
        values(funding,new.user_id,'Budget savings: '||new.title,abs(saved-prior_saved),
          case when saved>prior_saved then 'expense' else 'income' end,current_date,'Budget savings',
          case when saved>prior_saved then 'savings_allocation' else 'savings_return' end);
    end if;
  end if;
  if tg_op='UPDATE' and old.amount is distinct from new.amount then
    insert into public.budget_change_history(user_id,source_type,source_id,source_label,change_type,previous_amount,new_amount,difference)
    values(new.user_id,'budget',new.id,new.title,case when new.amount>old.amount then 'increased' else 'decreased' end,old.amount,new.amount,new.amount-old.amount);
  end if;
  return null;
end $$;

insert into public.account_transactions(account_id,user_id,description,amount,type,transaction_date,category,txn_source)
select account_id,user_id,'Budget savings: '||title,transferred,'expense',coalesce(end_date,current_date),'Budget savings','savings_allocation'
from public.budgets where connected_to_accounts and account_id is not null and status<>'active' and transferred>0;

create function public.assign_expense_account() returns trigger language plpgsql security definer set search_path='' as $$
declare funding uuid; remaining numeric:=0; previous numeric:=0;
begin
  if new.budget_id is not null then
    select case when connected_to_accounts then account_id end,
      case when status='active' then greatest(amount-total_spent,0) else 0 end into funding,remaining
      from public.budgets where id=new.budget_id for update;
  end if;
  if tg_op='INSERT' or (new.budget_id is not null and new.budget_id is distinct from old.budget_id) then
    new.funding_account_id:=funding;
  else
    new.funding_account_id:=old.funding_account_id;
    -- Foreign key action on account deletion.
    if not exists(select 1 from public.financial_accounts where id=new.funding_account_id) then new.funding_account_id:=null; end if;
  end if;
  if new.funding_account_id is not null then
    perform 1 from public.financial_accounts where id=new.funding_account_id for update;
    if tg_op='UPDATE' and old.funding_account_id=new.funding_account_id then previous:=old.amount; end if;
    if funding is distinct from new.funding_account_id then remaining:=0; end if;
    if new.amount>previous and new.amount-previous > greatest(public.get_account_balance(new.funding_account_id),0)+remaining then
      raise exception 'Insufficient funds for this expense';
    end if;
  end if;
  return new;
end $$;
create trigger assign_expense_funding before insert or update on public.expenses for each row execute function public.assign_expense_account();

create function public.record_account_transfer(p_id uuid,p_from uuid,p_to uuid,p_amount numeric,p_date date)
returns void language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid(); prior public.account_transfers;
begin
  if owner_id is null or p_from=p_to or p_date>(now() at time zone 'Asia/Manila')::date then raise exception 'Invalid transfer'; end if;
  perform 1 from public.financial_accounts where id in (p_from,p_to) and user_id=owner_id and account_section is distinct from 'wallet' order by id for update;
  if (select count(*) from public.financial_accounts where id in (p_from,p_to) and user_id=owner_id and account_section is distinct from 'wallet')<>2 then raise exception 'Choose two of your accounts'; end if;
  select * into prior from public.account_transfers where id=p_id;
  if found then
    if (prior.user_id,prior.from_account,prior.to_account,prior.amount,prior.posted_on) is distinct from (owner_id,p_from,p_to,p_amount,p_date)
    then raise exception 'Transfer reference already used'; end if;
    return;
  end if;
  if p_amount>public.get_account_balance(p_from) then raise exception 'Insufficient available funds'; end if;
  insert into public.account_transfers values(p_id,owner_id,p_from,p_to,p_amount,p_date);
end $$;

create function public.post_recurring_payment(p_id uuid,p_due date) returns void language plpgsql security definer set search_path='' as $$
declare r public.recurring_payments; next_month date;
begin
  select * into r from public.recurring_payments where id=p_id and user_id=auth.uid() for update;
  if not found then raise exception 'Schedule unavailable'; end if;
  if exists(select 1 from public.account_transactions where recurring_id=p_id and transaction_date=p_due) then return; end if;
  if not r.active or p_due is distinct from r.next_due or p_due>(now() at time zone 'Asia/Manila')::date then raise exception 'Payment is not due'; end if;
  perform 1 from public.financial_accounts where id=r.account_id and user_id=r.user_id for update;
  if not found then raise exception 'Account unavailable'; end if;
  insert into public.account_transactions(user_id,account_id,amount,type,description,transaction_date,category,recurring_id)
    values(r.user_id,r.account_id,r.amount,r.kind,r.description,p_due,'Recurring',r.id);
  next_month:=(date_trunc('month',p_due)+interval '1 month')::date;
  update public.recurring_payments set next_due=case when r.frequency='weekly' then p_due+7 else
    least((next_month+interval '1 month')::date-1,next_month+(extract(day from r.starts_on)::int-1)) end where id=p_id;
end $$;

create function public.check_account_outflow() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.financial_accounts where id=new.account_id and user_id=new.user_id for update;
  if not found then raise exception 'Account unavailable'; end if;
  if new.type='expense' and new.amount>public.get_account_balance(new.account_id) then raise exception 'Insufficient available funds'; end if;
  return new;
end $$;
create trigger check_account_outflow before insert on public.account_transactions for each row execute function public.check_account_outflow();
revoke all on function public.record_account_transfer(uuid,uuid,uuid,numeric,date), public.post_recurring_payment(uuid,date) from public, anon;
grant execute on function public.record_account_transfer(uuid,uuid,uuid,numeric,date), public.post_recurring_payment(uuid,date) to authenticated;
