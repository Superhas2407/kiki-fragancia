-- Phase 4: approved tier economics; staged, NOT automatic migration.
-- Apply only after phases 1-3 in an isolated Supabase test project.
-- No activation, redemption, discount codes, or permission expansion.
begin;
do $$
begin
 if exists(select 1 from public.kiki_rewards_policy where enabled or points_per_usd is not null)
    or exists(select 1 from public.kiki_rewards_sales where points<>0 or rate_applied is not null) then
   raise exception 'Legacy rewards have been configured or awarded; reconcile explicitly before phase 4';
 end if;
end $$;
alter table public.kiki_rewards_policy add column tiered_enabled boolean not null default false;
alter table public.kiki_rewards_policy add constraint kiki_rewards_legacy_disabled check(not enabled and points_per_usd is null);
alter table public.kiki_rewards_policy add constraint kiki_rewards_tiered_requires_purchases check(not tiered_enabled or purchase_history_enabled);
alter table public.kiki_rewards_sales add column earned_units bigint;
alter table public.kiki_rewards_sales add column earned_tier text;
alter table public.kiki_rewards_sales drop constraint kiki_rewards_sales_zero_without_rate;
-- Legacy rate remains NULL; no conversion of old balances.
-- 6000 units per point, cost in cents 2000 / 1500 / 1200 / 1000.
alter table public.kiki_rewards_sales add constraint kiki_rewards_tier_award_exact check(
 rate_applied is null and (
 (earned_units is null and earned_tier is null and points=0) or
 (earned_units is not null and earned_tier is not null and earned_tier in('classic','gold','black','prive') and
 earned_units=amount_usd_cents::bigint*case earned_tier when 'classic' then 3 when 'gold' then 4 when 'black' then 5 when 'prive' then 6 end
 and points=earned_units/6000)
 ));
-- Internal helpers do not grant customers the ability to query another member.
create function public.kiki_rewards_tier(p_cents bigint) returns text language sql immutable set search_path='' as $$
 select case when p_cents>=75000 then 'prive' when p_cents>=40000 then 'black' when p_cents>=15000 then 'gold' else 'classic' end
$$;
create function public.kiki_rewards_qualifying_cents(p_member uuid) returns bigint language sql stable set search_path='' as $$
 select coalesce(sum(amount_usd_cents),0)::bigint from public.kiki_rewards_sales
 where member_id=p_member and reversed_at is null and verified_at>now()-interval '12 months'
$$;
revoke all on function public.kiki_rewards_tier(bigint),public.kiki_rewards_qualifying_cents(uuid) from public,anon,authenticated;

create or replace function public.kiki_rewards_my_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_policy public.kiki_rewards_policy%rowtype; v_member public.kiki_rewards_members%rowtype;
 v_spend bigint; v_units bigint; v_history jsonb; v_result jsonb;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into strict v_policy from public.kiki_rewards_policy where id=1;
 select * into v_member from public.kiki_rewards_members where user_id=v_user and rewards_opted_in=true;
 v_result:=jsonb_build_object('enabled',v_policy.tiered_enabled,'policyVersion',2,'redemptionEnabled',false,'member',null);
 if not found then return v_result; end if;
 v_spend:=public.kiki_rewards_qualifying_cents(v_member.id);
 select coalesce(sum(earned_units),0)::bigint into v_units from public.kiki_rewards_sales
 where member_id=v_member.id and reversed_at is null and verified_at>now()-interval '12 months';
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'channel',s.channel,'points',s.points,'date',s.verified_at,'reversed',s.reversed_at is not null,'earnedUnits',s.earned_units,'earnedTier',s.earned_tier) order by s.verified_at desc,s.id desc),'[]'::jsonb)
 into v_history from (select * from public.kiki_rewards_sales where member_id=v_member.id and earned_units is not null order by verified_at desc,id desc limit 20) s;
 return v_result||jsonb_build_object('member',jsonb_build_object('code',v_member.code,'balance',v_units/6000,'balanceUnits',v_units,'qualifyingCents',v_spend,'tier',public.kiki_rewards_tier(v_spend),'history',v_history));
end $$;
create or replace function public.kiki_rewards_join() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_enabled boolean;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select tiered_enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
 if not v_enabled then raise exception 'Rewards disabled' using errcode='55000'; end if;
 insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(v_user,true) on conflict(user_id) do update set rewards_opted_in=true;
 return public.kiki_rewards_my_status();
end $$;
create or replace function public.kiki_rewards_staff_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_policy public.kiki_rewards_policy%rowtype;
begin
 if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid()) then return jsonb_build_object('authorized',false,'enabled',false); end if;
 select * into strict v_policy from public.kiki_rewards_policy where id=1;
 return jsonb_build_object('authorized',true,'enabled',v_policy.tiered_enabled,'policyVersion',2,'redemptionEnabled',false,'purchaseEnabled',v_policy.purchase_history_enabled);
end $$;

create or replace function public.kiki_purchase_record_sale(p_code text,p_receipt text,p_channel text,p_amount_cents integer,p_items jsonb) returns jsonb
language plpgsql security definer set search_path=''
as $$
declare
  v_user uuid:=auth.uid(); v_policy public.kiki_rewards_policy%rowtype; v_member public.kiki_rewards_members%rowtype;
  v_receipt text:=upper(trim(p_receipt)); v_sale public.kiki_rewards_sales%rowtype; v_tier text; v_units bigint; v_spend bigint; v_cost integer;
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
  select * into v_member from public.kiki_rewards_members where code=upper(trim(p_code)) and user_id is not null for update;
  if not found then raise exception 'Invalid member' using errcode='22023'; end if;
  if v_policy.tiered_enabled and v_member.rewards_opted_in then
    v_spend:=public.kiki_rewards_qualifying_cents(v_member.id);
    v_tier:=public.kiki_rewards_tier(v_spend);
    v_cost:=case v_tier when 'prive' then 1000 when 'black' then 1200 when 'gold' then 1500 else 2000 end;
    v_units:=p_amount_cents::bigint*(6000/v_cost);
  end if;
  insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier)
    values(v_member.id,v_receipt,p_channel,p_amount_cents,coalesce((v_units/6000)::integer,0),null,v_user,v_units,v_tier)
    on conflict(receipt_ref) do nothing returning * into v_sale;
  if not found then
    select * into strict v_sale from public.kiki_rewards_sales where receipt_ref=v_receipt;
    select coalesce(jsonb_agg(jsonb_build_object('productId',product_id,'house',house,'name',name,'ml',ml,'quantity',quantity) order by product_id),'[]'::jsonb) into v_previous from public.kiki_purchase_items where sale_id=v_sale.id;
    if v_sale.member_id<>v_member.id or v_sale.channel<>p_channel or v_sale.amount_usd_cents<>p_amount_cents or v_sale.reversed_at is not null or v_previous<>v_canonical then
      raise exception 'Receipt already registered with different details' using errcode='23505'; end if;
    return jsonb_build_object('recorded',false,'points',v_sale.points,'earnedUnits',v_sale.earned_units,'earnedTier',v_sale.earned_tier);
  end if;
  insert into public.kiki_purchase_items(sale_id,product_id,house,name,ml,quantity)
    select v_sale.id,(j->>'productId')::bigint,j->>'house',j->>'name',(j->>'ml')::integer,(j->>'quantity')::integer from jsonb_array_elements(v_canonical) j;
  return jsonb_build_object('recorded',true,'points',v_sale.points,'earnedUnits',v_sale.earned_units,'earnedTier',v_sale.earned_tier);
end $$;

-- Serialize reversals against new awards/tier qualification for the same member.
create or replace function public.kiki_rewards_reverse_sale(p_receipt text,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_ref text:=upper(trim(p_receipt)); v_reason text:=trim(p_reason); v_member uuid;
begin
 if v_user is null or not exists(select 1 from public.kiki_rewards_staff where user_id=v_user) then raise exception 'Not authorized' using errcode='42501'; end if;
 if v_ref is null or v_ref !~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$' or v_reason is null or length(v_reason) not between 3 and 180 then raise exception 'Invalid reversal' using errcode='22023'; end if;
 select member_id into v_member from public.kiki_rewards_sales where receipt_ref=v_ref;
 if not found then return false; end if;
 perform 1 from public.kiki_rewards_members where id=v_member for update;
 update public.kiki_rewards_sales set reversed_at=now(),reversed_by=v_user,reversal_reason=v_reason where receipt_ref=v_ref and reversed_at is null;
 return found;
end $$;
-- Explicitly retain the existing RPC boundary and authenticated-only grants.
revoke all on function public.kiki_rewards_my_status(),public.kiki_rewards_join(),public.kiki_rewards_staff_status(),public.kiki_purchase_record_sale(text,text,text,integer,jsonb),public.kiki_rewards_reverse_sale(text,text) from public,anon,authenticated;
grant execute on function public.kiki_rewards_my_status(),public.kiki_rewards_join(),public.kiki_rewards_staff_status(),public.kiki_purchase_record_sale(text,text,text,integer,jsonb),public.kiki_rewards_reverse_sale(text,text) to authenticated;
commit;
