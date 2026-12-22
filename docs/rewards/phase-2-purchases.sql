-- Apply ONLY after phase-1.sql in an isolated test database; not an automatic migration.
begin;
alter table public.kiki_rewards_policy add column purchase_history_enabled boolean not null default false;
alter table public.kiki_rewards_members add column rewards_opted_in boolean not null default true;
alter table public.kiki_rewards_members alter column rewards_opted_in set default false;
alter table public.kiki_rewards_sales alter column rate_applied drop not null;
alter table public.kiki_rewards_sales add constraint kiki_rewards_sales_zero_without_rate check(rate_applied is not null or points=0);
create table public.kiki_purchase_items (
  sale_id uuid not null references public.kiki_rewards_sales(id) on delete cascade,
  product_id bigint not null check(product_id between 1 and 9007199254740991),
  house text not null check(length(house) between 1 and 80),
  name text not null check(length(name) between 1 and 140),
  ml integer check(ml between 1 and 1000),
  quantity integer not null check(quantity between 1 and 50),
  primary key(sale_id,product_id)
);
alter table public.kiki_purchase_items enable row level security;
revoke all on public.kiki_purchase_items from public,anon,authenticated;
-- Reuse one identity and ledger even when rewards points are not enabled.
create or replace function public.kiki_rewards_my_status() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_policy public.kiki_rewards_policy%rowtype;
  v_member public.kiki_rewards_members%rowtype;
  v_balance bigint;
  v_history jsonb;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into strict v_policy from public.kiki_rewards_policy where id=1;
  select * into v_member from public.kiki_rewards_members where user_id=v_user and rewards_opted_in=true;
  if not found then
    return jsonb_build_object('enabled',v_policy.enabled,'member',null,'pointsPerUsd',v_policy.points_per_usd);
  end if;
  select coalesce(sum(points) filter(where reversed_at is null),0) into v_balance
    from public.kiki_rewards_sales where member_id=v_member.id;
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'channel',s.channel,'points',s.points,'date',s.verified_at,'reversed',s.reversed_at is not null) order by s.verified_at desc),'[]'::jsonb)
    into v_history from (select * from public.kiki_rewards_sales where member_id=v_member.id and rate_applied is not null order by verified_at desc,id desc limit 20) s;
  return jsonb_build_object('enabled',v_policy.enabled,'pointsPerUsd',v_policy.points_per_usd,'member',jsonb_build_object('code',v_member.code,'balance',v_balance,'history',v_history));
end $$;
create or replace function public.kiki_rewards_join() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_enabled boolean;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
  if not v_enabled then raise exception 'Rewards disabled' using errcode='55000'; end if;
  insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(v_user,true) on conflict(user_id) do update set rewards_opted_in=true;
  return public.kiki_rewards_my_status();
end $$;
create or replace function public.kiki_rewards_staff_status() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_policy public.kiki_rewards_policy%rowtype;
begin
  if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid()) then
    return jsonb_build_object('authorized',false,'enabled',false);
  end if;
  select * into strict v_policy from public.kiki_rewards_policy where id=1;
  return jsonb_build_object('authorized',true,'enabled',v_policy.enabled,'pointsPerUsd',v_policy.points_per_usd,'purchaseEnabled',v_policy.purchase_history_enabled);
end $$;

create function public.kiki_purchase_my_status(p_before_date timestamptz default null,p_before_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_member public.kiki_rewards_members%rowtype; v_enabled boolean; v_rows jsonb; v_more boolean;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if (p_before_date is null)<>(p_before_id is null) then raise exception 'Invalid cursor' using errcode='22023'; end if;
  select purchase_history_enabled into strict v_enabled from public.kiki_rewards_policy where id=1;
  select * into v_member from public.kiki_rewards_members where user_id=v_user;
  if not found then return jsonb_build_object('enabled',v_enabled,'code',null,'purchases','[]'::jsonb,'hasMore',false); end if;
  with page as (
    select s.* from public.kiki_rewards_sales s where s.member_id=v_member.id and (p_before_date is null or (s.verified_at,s.id)<(p_before_date,p_before_id))
    order by s.verified_at desc,s.id desc limit 21
  ), visible as (select * from page order by verified_at desc,id desc limit 20)
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'receipt',s.receipt_ref,'channel',s.channel,'amountCents',s.amount_usd_cents,'points',s.points,'date',s.verified_at,'reversed',s.reversed_at is not null,
    'items',coalesce((select jsonb_agg(jsonb_build_object('productId',i.product_id,'house',i.house,'name',i.name,'ml',i.ml,'quantity',i.quantity) order by i.product_id) from public.kiki_purchase_items i where i.sale_id=s.id),'[]'::jsonb)) order by s.verified_at desc,s.id desc),'[]'::jsonb),
    (select count(*)>20 from page)
  into v_rows,v_more from visible s;
  return jsonb_build_object('enabled',v_enabled,'code',v_member.code,'purchases',v_rows,'hasMore',v_more);
end $$;

create function public.kiki_purchase_activate() returns jsonb
language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_enabled boolean;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select purchase_history_enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
  if not v_enabled then raise exception 'Purchase history disabled' using errcode='55000'; end if;
  insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(v_user,false) on conflict(user_id) do nothing;
  return public.kiki_purchase_my_status();
end $$;

-- The previous receipt-only writer is intentionally retired. No parallel ledger.
drop function public.kiki_rewards_record_sale(text,text,text,integer);
create function public.kiki_purchase_record_sale(p_code text,p_receipt text,p_channel text,p_amount_cents integer,p_items jsonb) returns jsonb
language plpgsql security definer set search_path=''
as $$
declare
  v_user uuid:=auth.uid(); v_policy public.kiki_rewards_policy%rowtype; v_member public.kiki_rewards_members%rowtype;
  v_receipt text:=upper(trim(p_receipt)); v_sale public.kiki_rewards_sales%rowtype; v_rate integer;
  v_canonical jsonb; v_previous jsonb; v_count integer; v_distinct integer;
begin
  if v_user is null or not exists(select 1 from public.kiki_rewards_staff where user_id=v_user) then raise exception 'Not authorized' using errcode='42501'; end if;
  select * into strict v_policy from public.kiki_rewards_policy where id=1 for share;
  if not v_policy.purchase_history_enabled then raise exception 'Purchase history disabled' using errcode='55000'; end if;
  if v_receipt is null or v_receipt !~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$' or p_channel is null or p_channel not in('store','web')
    or p_amount_cents is null or p_amount_cents not between 1 and 10000000 then raise exception 'Invalid sale' using errcode='22023'; end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' then raise exception 'Invalid items' using errcode='22023'; end if;
  if jsonb_array_length(p_items) not between 1 and 30 or octet_length(p_items::text)>24000 then raise exception 'Invalid items' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(p_items) j where jsonb_typeof(j)<>'object' or
    coalesce(jsonb_typeof(j->'productId'),'')<>'number' or coalesce(jsonb_typeof(j->'quantity'),'')<>'number' or
    coalesce(jsonb_typeof(j->'name'),'')<>'string' or coalesce(jsonb_typeof(j->'house'),'')<>'string' or
    (j->>'productId') !~ '^[0-9]{1,16}$' or (j->>'quantity') !~ '^[0-9]{1,2}$' or
    length(trim(j->>'name')) not between 1 and 140 or length(trim(j->>'house')) not between 1 and 80 or
    (j->'ml' is not null and j->'ml'<>'null'::jsonb and (jsonb_typeof(j->'ml')<>'number' or (j->>'ml') !~ '^[0-9]{1,4}$')))
    then raise exception 'Invalid item structure' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(p_items) j where (j->>'productId')::bigint not between 1 and 9007199254740991
    or (j->>'quantity')::integer not between 1 and 50 or ((j->>'ml') is not null and (j->>'ml')::integer not between 1 and 1000))
    then raise exception 'Invalid item values' using errcode='22023'; end if;
  select count(*),count(distinct (j->>'productId')::bigint),
    jsonb_agg(jsonb_build_object('productId',(j->>'productId')::bigint,'house',trim(j->>'house'),'name',trim(j->>'name'),'ml',(j->>'ml')::integer,'quantity',(j->>'quantity')::integer) order by (j->>'productId')::bigint)
    into v_count,v_distinct,v_canonical from jsonb_array_elements(p_items) j;
  if v_count<>v_distinct then raise exception 'Duplicate product lines' using errcode='22023'; end if;
  select * into v_member from public.kiki_rewards_members where code=upper(trim(p_code)) and user_id is not null for share;
  if not found then raise exception 'Invalid member' using errcode='22023'; end if;
  if v_policy.enabled and v_member.rewards_opted_in then v_rate:=v_policy.points_per_usd; end if;
  insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by)
    values(v_member.id,v_receipt,p_channel,p_amount_cents,coalesce((p_amount_cents::bigint*v_rate/100)::integer,0),v_rate,v_user)
    on conflict(receipt_ref) do nothing returning * into v_sale;
  if not found then
    select * into strict v_sale from public.kiki_rewards_sales where receipt_ref=v_receipt;
    select coalesce(jsonb_agg(jsonb_build_object('productId',product_id,'house',house,'name',name,'ml',ml,'quantity',quantity) order by product_id),'[]'::jsonb) into v_previous from public.kiki_purchase_items where sale_id=v_sale.id;
    if v_sale.member_id<>v_member.id or v_sale.channel<>p_channel or v_sale.amount_usd_cents<>p_amount_cents or v_sale.reversed_at is not null or v_previous<>v_canonical then
      raise exception 'Receipt already registered with different details' using errcode='23505'; end if;
    return jsonb_build_object('recorded',false,'points',v_sale.points);
  end if;
  insert into public.kiki_purchase_items(sale_id,product_id,house,name,ml,quantity)
    select v_sale.id,(j->>'productId')::bigint,j->>'house',j->>'name',(j->>'ml')::integer,(j->>'quantity')::integer from jsonb_array_elements(v_canonical) j;
  return jsonb_build_object('recorded',true,'points',v_sale.points);
end $$;
revoke all on function public.kiki_purchase_my_status(timestamptz,uuid),public.kiki_purchase_activate(),public.kiki_purchase_record_sale(text,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.kiki_purchase_my_status(timestamptz,uuid),public.kiki_purchase_activate(),public.kiki_purchase_record_sale(text,text,text,integer,jsonb) to authenticated;
commit;
