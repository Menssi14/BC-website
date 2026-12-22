-- Additive migration. Execute once in the Supabase SQL editor, in staging first.
-- Does not read, delete or rewrite any existing files or customer records.
begin;
create table if not exists public.bc_card_attempts (
  attempt_id uuid primary key,
  amount_cents integer not null check (amount_cents >= 50),
  customer_id text not null default '',
  created_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  status text not null check (status in ('SUBMITTING','UNCERTAIN','PENDING','APPROVED','COMPLETED','FAILED','CANCELED','REVIEWED_NO_PAYMENT')),
  payment_id text not null default '',
  result jsonb not null default '{}'::jsonb,
  -- A single unresolved staff-entered card charge across all employees.
  active_slot integer generated always as
    (case when status in ('SUBMITTING','UNCERTAIN','PENDING','APPROVED') then 1 else null end) stored
);
create unique index if not exists bc_one_unresolved_card on public.bc_card_attempts(active_slot)
  where active_slot is not null;
alter table public.bc_card_attempts enable row level security;
revoke all on public.bc_card_attempts from PUBLIC, anon, authenticated;
grant select, insert, update on public.bc_card_attempts to service_role;

-- Transaction-scoped lock serializes all ledger requests, including reads.
-- Never persist a card token, bank details, or payment note.
create or replace function public.bc_card_ledger(
  p_action text,
  p_attempt uuid default null,
  p_amount integer default null,
  p_customer text default '',
  p_result jsonb default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  row_data public.bc_card_attempts%rowtype;
  current_status text;
begin
  perform pg_catalog.pg_advisory_xact_lock(813021, 1);
  if p_action = 'active' then
    select * into row_data from public.bc_card_attempts where active_slot=1;
    return jsonb_build_object('active', case when found then to_jsonb(row_data) else null end);
  end if;
  if p_attempt is null then raise exception 'Missing attempt'; end if;
  select * into row_data from public.bc_card_attempts where attempt_id=p_attempt;
  if p_action = 'reserve' then
    if found then
      if row_data.amount_cents<>p_amount or row_data.customer_id<>coalesce(p_customer,'') then
        raise exception 'Attempt details differ';
      end if;
      return jsonb_build_object('existing',to_jsonb(row_data));
    end if;
    select * into row_data from public.bc_card_attempts where active_slot=1;
    if found then return jsonb_build_object('blocked',to_jsonb(row_data)); end if;
    insert into public.bc_card_attempts(attempt_id,amount_cents,customer_id,status)
      values(p_attempt,p_amount,coalesce(p_customer,''),'SUBMITTING') returning * into row_data;
    return jsonb_build_object('reserved',to_jsonb(row_data));
  end if;
  if not found then
    if p_action='readOrCancel' then
      -- Atomically prevent a late-arriving charge request for an attempt that
      -- was never reserved. A racing reservation wins or this tombstone wins.
      insert into public.bc_card_attempts(attempt_id,amount_cents,customer_id,status,result)
      values(p_attempt,p_amount,coalesce(p_customer,''),'FAILED',
        '{"status":"FAILED","ok":false,"uncertain":false,"notSubmitted":true}'::jsonb)
      returning * into row_data;
      return jsonb_build_object('attempt',to_jsonb(row_data));
    end if;
    return jsonb_build_object('missing',true);
  end if;
  if p_action in ('read','readOrCancel') then return jsonb_build_object('attempt',to_jsonb(row_data)); end if;
  if p_action = 'update' then
    current_status := p_result->>'status';
    if current_status not in ('UNCERTAIN','PENDING','APPROVED','COMPLETED','FAILED','CANCELED','REVIEWED_NO_PAYMENT') or current_status is null then
      raise exception 'Invalid status';
    end if;
    -- Never roll a terminal result backwards or replace a known provider result
    -- with UNCERTAIN. A staff review cannot release an in-flight submission.
    if row_data.active_slot is null
       or (current_status='UNCERTAIN' and row_data.status in ('PENDING','APPROVED'))
       or (current_status='REVIEWED_NO_PAYMENT' and
           (row_data.status in ('PENDING','APPROVED') or row_data.created_at > now()-interval '3 minutes')) then
      return jsonb_build_object('attempt',to_jsonb(row_data));
    end if;
    update public.bc_card_attempts set status=current_status, changed_at=now(),
      payment_id=coalesce(nullif(p_result->>'id',''),payment_id), result=p_result
      where attempt_id=p_attempt returning * into row_data;
    return jsonb_build_object('attempt',to_jsonb(row_data));
  end if;
  raise exception 'Unknown action';
end;
$$;
revoke all on function public.bc_card_ledger(text,uuid,integer,text,jsonb) from PUBLIC, anon, authenticated;
grant execute on function public.bc_card_ledger(text,uuid,integer,text,jsonb) to service_role;
commit;
