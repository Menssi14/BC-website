-- Additive, server-only document store. No legacy storage is read or modified.
-- Seed explicitly from a verified backup during a controlled cutover.
begin;
create table if not exists public.bc_workspace_documents (
  document text primary key check (document in ('orders','invoices')),
  revision bigint not null check (revision > 0),
  body jsonb not null,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(body)='object'),
  check (
    (document='orders' and jsonb_typeof(body->'orders') is not distinct from 'array')
    or (document='invoices' and jsonb_typeof(body->'invoices') is not distinct from 'array')
  )
);
alter table public.bc_workspace_documents enable row level security;
revoke all on public.bc_workspace_documents from public, anon, authenticated;
grant select, insert, update on public.bc_workspace_documents to service_role;

-- Every mutation is conditional on the revision that was read. The same
-- transaction returns the new revision; a conflicting write changes nothing.
create or replace function public.bc_workspace_document(
  p_action text, p_document text, p_expected bigint default null, p_body jsonb default null
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  current_doc public.bc_workspace_documents%rowtype;
  next_doc public.bc_workspace_documents%rowtype;
begin
  if p_document is null or p_document not in ('orders','invoices') then raise exception 'Unknown document'; end if;
  if p_action='read' then
    select * into current_doc from public.bc_workspace_documents where document=p_document;
    if not found then return jsonb_build_object('missing',true,'revision',0); end if;
    return jsonb_build_object('revision',current_doc.revision,'body',current_doc.body);
  end if;
  if p_action='meta' then
    select * into current_doc from public.bc_workspace_documents where document=p_document;
    if not found then return jsonb_build_object('missing',true,'revision',0); end if;
    return jsonb_build_object('revision',current_doc.revision,'updatedAt',current_doc.updated_at);
  end if;
  -- Serializes initial inserts, conditional updates, and public order intake.
  perform pg_catalog.pg_advisory_xact_lock(813021, case when p_document='orders' then 2 else 3 end);
  select * into current_doc from public.bc_workspace_documents where document=p_document;
  if p_action='write' then
    if p_expected is null or p_expected<0 or p_body is null then raise exception 'Missing revision or records'; end if;
    if not found then
      if p_expected<>0 then return jsonb_build_object('conflict',true,'revision',0); end if;
      insert into public.bc_workspace_documents(document,revision,body) values(p_document,1,p_body) returning * into next_doc;
    else
      if p_expected<>current_doc.revision then return jsonb_build_object('conflict',true,'revision',current_doc.revision); end if;
      update public.bc_workspace_documents set body=p_body, revision=revision+1, updated_at=now()
        where document=p_document and revision=p_expected returning * into next_doc;
    end if;
    return jsonb_build_object('revision',next_doc.revision);
  end if;
  if p_action='appendOrder' and p_document='orders' then
    if not found then return jsonb_build_object('missing',true,'revision',0); end if;
    if jsonb_typeof(p_body) is distinct from 'object' or coalesce(p_body->>'id','')='' then raise exception 'Invalid order'; end if;
    -- Keep public intake unassigned. Only a reviewed staff action may link it.
    p_body := p_body || jsonb_build_object('customerId','');
    if exists(select 1 from jsonb_array_elements(current_doc.body->'orders') o
      where o->>'id'=p_body->>'id' or (coalesce(p_body->>'paymentId','')<>'' and o->>'paymentId'=p_body->>'paymentId')) then
      return jsonb_build_object('revision',current_doc.revision,'duplicate',true);
    end if;
    update public.bc_workspace_documents set body=jsonb_set(body,'{orders}',(body->'orders') || jsonb_build_array(p_body)),
      revision=revision+1,updated_at=now() where document='orders' returning * into next_doc;
    return jsonb_build_object('revision',next_doc.revision);
  end if;
  raise exception 'Unknown action';
end;
$$;
revoke all on function public.bc_workspace_document(text,text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.bc_workspace_document(text,text,bigint,jsonb) to service_role;
commit;
