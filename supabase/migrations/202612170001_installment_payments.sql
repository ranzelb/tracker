begin;

alter table public.installment_payments add column if not exists request_id uuid;
create unique index if not exists installment_payment_request_idx
  on public.installment_payments(user_id, request_id) where request_id is not null;

create or replace function public.record_installment_payment(
  p_installment public.installments.id%type, p_date date, p_expected integer,
  p_request uuid, p_budget public.budgets.id%type, p_category public.expenses.category_id%type
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  plan public.installments%rowtype;
  target public.budgets.id%type;
  linked public.expenses.id%type;
begin
  select * into strict plan from public.installments
    where id=p_installment and user_id=auth.uid() for update;
  if p_request is null or p_date is null then raise exception 'Missing payment details'; end if;
  if exists (select 1 from public.installment_payments
      where user_id=auth.uid() and installment_id=plan.id and request_id=p_request) then return; end if;
  if p_expected is distinct from coalesce(plan.payments_made,0)
      or plan.status='completed' or p_expected >= plan.total_payments then
    raise exception 'Payment count changed. Refresh before recording another payment.';
  end if;
  if plan.payment_amount is null or plan.payment_amount <= 0 then raise exception 'Invalid payment amount'; end if;
  if plan.auto_add_expense then
    select id into strict target from public.budgets
      where id=coalesce(plan.budget_id,p_budget) and user_id=auth.uid();
    insert into public.expenses(user_id,budget_id,description,amount,expense_date,category_id,payment_method)
      values(auth.uid(),target,'Installment: ' || plan.item_name,plan.payment_amount,p_date,p_category,plan.payment_method)
      returning id into linked;
  end if;
  insert into public.installment_payments(user_id,installment_id,amount,payment_date,payment_method,auto_expensed,expense_id,request_id)
    values(auth.uid(),plan.id,plan.payment_amount,p_date,plan.payment_method,linked is not null,linked,p_request);
  update public.installments set payments_made=p_expected+1,
    status=case when p_expected+1 >= total_payments then 'completed' else 'active' end
    where id=plan.id and user_id=auth.uid();
  if not found then raise exception 'Installment update was denied'; end if;
end $$;

create or replace function public.undo_installment_payment(
  p_installment public.installments.id%type, p_payment public.installment_payments.id%type
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  plan public.installments%rowtype;
  payment public.installment_payments%rowtype;
begin
  select * into strict plan from public.installments
    where id=p_installment and user_id=auth.uid() for update;
  delete from public.installment_payments where id=p_payment and installment_id=plan.id
    and user_id=auth.uid() returning * into payment;
  if not found then
    if exists (select 1 from public.installment_payments where id=p_payment and installment_id=plan.id and user_id=auth.uid())
      then raise exception 'Payment deletion was denied'; end if;
    return;
  end if;
  if payment.expense_id is not null then
    delete from public.expenses where id=payment.expense_id and user_id=auth.uid();
    if not found then raise exception 'Could not reverse the linked expense'; end if;
  end if;
  update public.installments set payments_made=greatest(0,payments_made-1),
    status=case when payments_made-1 >= total_payments then 'completed' else 'active' end
    where id=plan.id and user_id=auth.uid();
  if not found then raise exception 'Installment update was denied'; end if;
end $$;

revoke all on function public.record_installment_payment from public, anon;
revoke all on function public.undo_installment_payment from public, anon;
grant execute on function public.record_installment_payment to authenticated;
grant execute on function public.undo_installment_payment to authenticated;
commit;
