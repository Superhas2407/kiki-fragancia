-- REVIEW AND APPLY ONLY IN AN ISOLATED SUPABASE TEST PROJECT FIRST.
-- The policy starts disabled. No reward value, discount or redemption is configured.
begin;

create table public.kiki_rewards_policy (
  id integer primary key check (id = 1),
  enabled boolean not null default false,
  points_per_usd integer check (points_per_usd between 1 and 100),
  check (not enabled or points_per_usd is not null)
);
insert into public.kiki_rewards_policy (id) values (1);

-- Provision staff by verified auth.users UUID via a database administrator.
-- Never use client-editable user_metadata or the existing Kiki Desk route as authority.
create table public.kiki_rewards_staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.kiki_rewards_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  code text unique not null default ('KF-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,16))),
  joined_at timestamptz not null default now()
);
create table public.kiki_rewards_sales (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.kiki_rewards_members(id),
  receipt_ref text unique not null check (receipt_ref ~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$'),
  channel text not null check (channel in ('store','web')),
  amount_usd_cents integer not null check (amount_usd_cents between 1 and 10000000),
  points integer not null check (points >= 0),
  rate_applied integer not null check (rate_applied between 1 and 100),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz not null default now(),
  reversed_at timestamptz,
  reversed_by uuid references auth.users(id) on delete set null,
  reversal_reason text,
  check (points = (amount_usd_cents::bigint * rate_applied / 100)),
  check ((reversed_at is null and reversal_reason is null) or (reversed_at is not null and reversal_reason is not null))
);
create index kiki_rewards_sales_member_idx on public.kiki_rewards_sales(member_id,verified_at desc);

alter table public.kiki_rewards_policy enable row level security;
alter table public.kiki_rewards_staff enable row level security;
alter table public.kiki_rewards_members enable row level security;
alter table public.kiki_rewards_sales enable row level security;
-- No client table policies; the only allowed API is the narrowly scoped RPCs below.
revoke all on public.kiki_rewards_policy,public.kiki_rewards_staff,public.kiki_rewards_members,public.kiki_rewards_sales from public,anon,authenticated;

create function public.kiki_rewards_my_status() returns jsonb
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
  select * into v_member from public.kiki_rewards_members where user_id=v_user;
  if not found then
    return jsonb_build_object('enabled',v_policy.enabled,'member',null,'pointsPerUsd',v_policy.points_per_usd);
  end if;
  select coalesce(sum(points) filter(where reversed_at is null),0) into v_balance
    from public.kiki_rewards_sales where member_id=v_member.id;
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'channel',s.channel,'points',s.points,'date',s.verified_at,'reversed',s.reversed_at is not null) order by s.verified_at desc),'[]'::jsonb)
    into v_history from (select * from public.kiki_rewards_sales where member_id=v_member.id order by verified_at desc,id desc limit 20) s;
  return jsonb_build_object('enabled',v_policy.enabled,'pointsPerUsd',v_policy.points_per_usd,'member',jsonb_build_object('code',v_member.code,'balance',v_balance,'history',v_history));
end $$;

create function public.kiki_rewards_join() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_enabled boolean;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
  if not v_enabled then raise exception 'Rewards disabled' using errcode='55000'; end if;
  insert into public.kiki_rewards_members(user_id) values(v_user) on conflict(user_id) do nothing;
  return public.kiki_rewards_my_status();
end $$;

create function public.kiki_rewards_staff_status() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_policy public.kiki_rewards_policy%rowtype;
begin
  if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid()) then
    return jsonb_build_object('authorized',false,'enabled',false);
  end if;
  select * into strict v_policy from public.kiki_rewards_policy where id=1;
  return jsonb_build_object('authorized',true,'enabled',v_policy.enabled,'pointsPerUsd',v_policy.points_per_usd);
end $$;

-- The trusted staff member checks the paid invoice against the real sales system
-- before submission; this records that manual verification, not payment processing.
create function public.kiki_rewards_record_sale(p_code text,p_receipt text,p_channel text,p_amount_cents integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_policy public.kiki_rewards_policy%rowtype;
  v_member uuid;
  v_receipt text := upper(trim(p_receipt));
  v_sale public.kiki_rewards_sales%rowtype;
begin
  if v_user is null or not exists(select 1 from public.kiki_rewards_staff where user_id=v_user) then raise exception 'Not authorized' using errcode='42501'; end if;
  select * into strict v_policy from public.kiki_rewards_policy where id=1 for share;
  if not v_policy.enabled then raise exception 'Rewards disabled' using errcode='55000'; end if;
  if v_receipt is null or v_receipt !~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$'
    or p_channel is null or p_channel not in ('store','web')
    or p_amount_cents is null or p_amount_cents not between 1 and 10000000 then raise exception 'Invalid sale' using errcode='22023'; end if;
  select id into v_member from public.kiki_rewards_members where code=upper(trim(p_code)) and user_id is not null;
  if not found then raise exception 'Invalid member' using errcode='22023'; end if;
  insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by)
    values(v_member,v_receipt,p_channel,p_amount_cents,(p_amount_cents::bigint*v_policy.points_per_usd/100)::integer,v_policy.points_per_usd,v_user)
    on conflict(receipt_ref) do nothing returning * into v_sale;
  if not found then
    select * into strict v_sale from public.kiki_rewards_sales where receipt_ref=v_receipt;
    if v_sale.member_id<>v_member or v_sale.channel<>p_channel or v_sale.amount_usd_cents<>p_amount_cents or v_sale.reversed_at is not null then
      raise exception 'Receipt already registered' using errcode='23505';
    end if;
    return jsonb_build_object('recorded',false,'points',v_sale.points);
  end if;
  return jsonb_build_object('recorded',true,'points',v_sale.points);
end $$;

-- Full refund/cancellation only. Retains original transaction and audit trail.
create function public.kiki_rewards_reverse_sale(p_receipt text,p_reason text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid(); v_ref text := upper(trim(p_receipt)); v_reason text := trim(p_reason);
begin
  if v_user is null or not exists(select 1 from public.kiki_rewards_staff where user_id=v_user) then raise exception 'Not authorized' using errcode='42501'; end if;
  if v_ref is null or v_ref !~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$' or v_reason is null or length(v_reason) not between 3 and 180 then raise exception 'Invalid reversal' using errcode='22023'; end if;
  update public.kiki_rewards_sales set reversed_at=now(),reversed_by=v_user,reversal_reason=v_reason
    where receipt_ref=v_ref and reversed_at is null;
  return found;
end $$;

revoke all on function public.kiki_rewards_my_status() from public,anon,authenticated;
revoke all on function public.kiki_rewards_join() from public,anon,authenticated;
revoke all on function public.kiki_rewards_staff_status() from public,anon,authenticated;
revoke all on function public.kiki_rewards_record_sale(text,text,text,integer) from public,anon,authenticated;
revoke all on function public.kiki_rewards_reverse_sale(text,text) from public,anon,authenticated;
grant execute on function public.kiki_rewards_my_status(),public.kiki_rewards_join(),public.kiki_rewards_staff_status(),public.kiki_rewards_record_sale(text,text,text,integer),public.kiki_rewards_reverse_sale(text,text) to authenticated;
commit;
