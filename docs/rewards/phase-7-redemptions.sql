-- Phase 7: staged redemption transaction protocol. NOT an automatic migration.
-- Only apply to an isolated database after phases 1-4. No production activation or coupon checkout.
begin;
alter table public.kiki_rewards_policy add column redemption_enabled boolean not null default false;
alter table public.kiki_rewards_policy add constraint kiki_redemption_needs_tiers check(not redemption_enabled or tiered_enabled);

-- The point prices are approved; purchase minimums and restrictions remain proposals.
create table public.kiki_rewards_redemption_catalog (
 points integer primary key check(points>0),
 label text not null, kind text not null check(kind in('gift','discount')),
 minimum_cents integer not null check(minimum_cents>0),
 discount_cents integer not null check(discount_cents>=0 and discount_cents<=minimum_cents/10),
 check((kind='gift' and discount_cents=0) or (kind='discount' and discount_cents>0))
);
insert into public.kiki_rewards_redemption_catalog values
 (10,'Muestra seleccionada','gift',3500,0),(25,'Descuento de $3','discount',3500,300),
 (40,'Descuento de $5','discount',6000,500),(60,'Decant seleccionado','gift',7000,0),
 (80,'Descuento de $10','discount',10000,1000),(120,'Descuento de $15','discount',15000,1500),
 (160,'Descuento de $20','discount',20000,2000);

create table public.kiki_rewards_redemptions (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.kiki_rewards_members(id),
 request_key uuid not null,
 code text unique not null default ('KFR-'||upper(replace(gen_random_uuid()::text,'-',''))),
 reward_points integer not null references public.kiki_rewards_redemption_catalog(points),
 reward_kind text not null check(reward_kind in('gift','discount')),
 minimum_cents integer not null check(minimum_cents>0),
 discount_cents integer not null check(discount_cents>=0 and discount_cents<=minimum_cents/10),
 status text not null default 'reserved' check(status in('reserved','consumed','cancelled','expired','refunded')),
 created_at timestamptz not null, expires_at timestamptz not null,
 consumed_sale_id uuid unique references public.kiki_rewards_sales(id),
 consumed_at timestamptz, confirmed_by uuid references auth.users(id) on delete set null,
 eligible_subtotal_cents integer, closed_at timestamptz,
 unique(member_id,request_key),
 check(code ~ '^KFR-[A-F0-9]{32}$'),
 check(expires_at>created_at),
 check((reward_kind='gift' and discount_cents=0) or (reward_kind='discount' and discount_cents>0)),
 check((status in('consumed','refunded') and consumed_sale_id is not null and consumed_at is not null and eligible_subtotal_cents is not null)
    or (status not in('consumed','refunded') and consumed_sale_id is null and consumed_at is null and eligible_subtotal_cents is null)),
 check((status in('cancelled','expired','refunded'))=(closed_at is not null))
);
create unique index kiki_one_open_redemption_per_member on public.kiki_rewards_redemptions(member_id) where status='reserved';
create index kiki_redemptions_member_idx on public.kiki_rewards_redemptions(member_id,created_at desc);
create table public.kiki_rewards_redemption_allocations (
 redemption_id uuid not null references public.kiki_rewards_redemptions(id),
 award_id uuid not null references public.kiki_rewards_sales(id),
 units bigint not null check(units>0),
 primary key(redemption_id,award_id)
);
create index kiki_redemption_allocation_award_idx on public.kiki_rewards_redemption_allocations(award_id);
alter table public.kiki_rewards_redemption_catalog enable row level security;
alter table public.kiki_rewards_redemptions enable row level security;
alter table public.kiki_rewards_redemption_allocations enable row level security;
revoke all on public.kiki_rewards_redemption_catalog,public.kiki_rewards_redemptions,public.kiki_rewards_redemption_allocations from public,anon,authenticated;

-- FIFO award-level accounting: reservations and completed redemptions consume award units.
-- Explicit timestamp avoids stale transaction start time after waiting for the member lock.
create function public.kiki_rewards_free_awards(p_member uuid,p_at timestamptz)
returns table(award_id uuid,expires_at timestamptz,free_units bigint)
language sql stable set search_path='' as $$
 select s.id,s.verified_at+interval '12 months',
   greatest(s.earned_units-coalesce((
    select sum(a.units)::bigint from public.kiki_rewards_redemption_allocations a
    join public.kiki_rewards_redemptions r on r.id=a.redemption_id
    where a.award_id=s.id and r.member_id=p_member
      and (r.status='consumed' or (r.status='reserved' and r.expires_at>p_at))
   ),0),0)::bigint
 from public.kiki_rewards_sales s
 where s.member_id=p_member and s.reversed_at is null and s.earned_units is not null
   and s.verified_at<=p_at and s.verified_at+interval '12 months'>p_at
 order by s.verified_at,s.id
$$;

-- A reversed funding award with an already used reward creates a review hold.
-- It does not prevent the refund. No future redemption while a spent source is reversed.
create function public.kiki_rewards_has_redemption_hold(p_member uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from public.kiki_rewards_redemptions r
 join public.kiki_rewards_redemption_allocations a on a.redemption_id=r.id
 join public.kiki_rewards_sales s on s.id=a.award_id
 where r.member_id=p_member and r.status='consumed' and s.reversed_at is not null)
$$;
create function public.kiki_rewards_available_units(p_member uuid,p_at timestamptz) returns bigint
language sql stable set search_path='' as $$
 select coalesce((select sum(free_units)::bigint from public.kiki_rewards_free_awards(p_member,p_at)),0)
$$;

create function public.kiki_rewards_redemption_json(p_row public.kiki_rewards_redemptions,p_at timestamptz) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('code',(p_row).code,'rewardPoints',(p_row).reward_points,'kind',(p_row).reward_kind,
 'minimumCents',(p_row).minimum_cents,'discountCents',(p_row).discount_cents,
 'status',case when (p_row).status='reserved' and (p_row).expires_at<=p_at then 'expired' else (p_row).status end,
 'createdAt',(p_row).created_at,'expiresAt',(p_row).expires_at)
$$;

-- RPC intended for authenticated customers in a future approved release; grants remain withheld.
create function public.kiki_rewards_reserve_redemption(p_points integer,p_request uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_member public.kiki_rewards_members%rowtype; v_enabled boolean;
 v_reward public.kiki_rewards_redemption_catalog%rowtype; v_row public.kiki_rewards_redemptions%rowtype;
 v_now timestamptz; v_expires timestamptz; v_need bigint; v_take bigint; v_award record;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_request is null or p_points is null then raise exception 'Invalid request' using errcode='22023'; end if;
 select redemption_enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
 if not v_enabled then raise exception 'Redemption disabled' using errcode='55000'; end if;
 select * into v_member from public.kiki_rewards_members where user_id=v_user and rewards_opted_in for update;
 if not found then raise exception 'Membership required' using errcode='42501'; end if;
 v_now:=clock_timestamp();
 update public.kiki_rewards_redemptions set status='expired',closed_at=v_now where member_id=v_member.id and status='reserved' and expires_at<=v_now;
 select * into v_row from public.kiki_rewards_redemptions where member_id=v_member.id and request_key=p_request;
 if found then
  if v_row.reward_points<>p_points then raise exception 'Request already used for another reward' using errcode='23505'; end if;
  return public.kiki_rewards_redemption_json(v_row,v_now);
 end if;
 if public.kiki_rewards_has_redemption_hold(v_member.id) then raise exception 'Rewards review required' using errcode='55000'; end if;
 if exists(select 1 from public.kiki_rewards_redemptions where member_id=v_member.id and status='reserved') then
  raise exception 'Cancel or finish your existing reservation first' using errcode='55000'; end if;
 select * into v_reward from public.kiki_rewards_redemption_catalog where points=p_points;
 if not found then raise exception 'Unknown reward' using errcode='22023'; end if;
 v_need:=v_reward.points::bigint*6000;
 if public.kiki_rewards_available_units(v_member.id,v_now)<v_need then raise exception 'Insufficient points' using errcode='22023'; end if;
 v_expires:=v_now+interval '30 minutes';
 insert into public.kiki_rewards_redemptions(member_id,request_key,reward_points,reward_kind,minimum_cents,discount_cents,created_at,expires_at)
 values(v_member.id,p_request,v_reward.points,v_reward.kind,v_reward.minimum_cents,v_reward.discount_cents,v_now,v_expires) returning * into v_row;
 for v_award in select * from public.kiki_rewards_free_awards(v_member.id,v_now) where free_units>0 order by expires_at,award_id loop
  v_take:=least(v_need,v_award.free_units);
  exit when v_take=0;
  insert into public.kiki_rewards_redemption_allocations(redemption_id,award_id,units) values(v_row.id,v_award.award_id,v_take);
  v_need:=v_need-v_take;
  v_expires:=least(v_expires,v_award.expires_at);
  exit when v_need=0;
 end loop;
 if v_need<>0 then raise exception 'Insufficient allocation' using errcode='22023'; end if;
 update public.kiki_rewards_redemptions set expires_at=v_expires where id=v_row.id returning * into v_row;
 return public.kiki_rewards_redemption_json(v_row,v_now);
end $$;

-- Owner-only cancellation (available even after the feature flag is turned off).
create function public.kiki_rewards_cancel_redemption(p_code text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_member uuid; v_row public.kiki_rewards_redemptions%rowtype; v_now timestamptz;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^KFR-[A-F0-9]{32}$' then raise exception 'Invalid code' using errcode='22023'; end if;
 select id into v_member from public.kiki_rewards_members where user_id=v_user for update;
 if not found then raise exception 'Membership required' using errcode='42501'; end if;
 v_now:=clock_timestamp();
 select * into v_row from public.kiki_rewards_redemptions where member_id=v_member and code=p_code;
 if not found then raise exception 'Unknown code' using errcode='22023'; end if;
 if v_row.status='reserved' then
  update public.kiki_rewards_redemptions set status=case when expires_at<=v_now then 'expired' else 'cancelled' end,closed_at=v_now
  where id=v_row.id returning * into v_row;
 end if;
 return public.kiki_rewards_redemption_json(v_row,v_now);
end $$;

-- Staff confirmation is bound to a verified paid receipt, whole eligible sale and one redemption.
-- No automatic financial transaction, stock update or checkout credit occurs here.
create function public.kiki_rewards_confirm_redemption(p_code text,p_member_code text,p_receipt text,p_subtotal_cents integer,p_other_offer boolean,p_gift_available boolean) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_member uuid; v_enabled boolean; v_row public.kiki_rewards_redemptions%rowtype; v_sale public.kiki_rewards_sales%rowtype; v_now timestamptz; v_allocated bigint;
begin
 if v_user is null or not exists(select 1 from public.kiki_rewards_staff where user_id=v_user) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^KFR-[A-F0-9]{32}$' or p_member_code is null or p_member_code !~ '^KF-[A-F0-9]{16}$'
 or p_receipt is null or p_receipt !~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$' or p_subtotal_cents is null or p_subtotal_cents not between 1 and 10000000
 or p_other_offer is null or p_gift_available is null then raise exception 'Invalid confirmation' using errcode='22023'; end if;
 select redemption_enabled into strict v_enabled from public.kiki_rewards_policy where id=1 for share;
 if not v_enabled then raise exception 'Redemption disabled' using errcode='55000'; end if;
 select id into v_member from public.kiki_rewards_members where code=p_member_code and user_id is not null and rewards_opted_in for update;
 if not found then raise exception 'Invalid member' using errcode='22023'; end if;
 v_now:=clock_timestamp();
 select * into v_row from public.kiki_rewards_redemptions where member_id=v_member and code=p_code;
 if not found then raise exception 'Unknown code' using errcode='22023'; end if;
 select * into v_sale from public.kiki_rewards_sales where member_id=v_member and receipt_ref=p_receipt and reversed_at is null;
 if not found then raise exception 'Verified purchase required' using errcode='22023'; end if;
 if v_row.status='consumed' then
  if v_row.consumed_sale_id=v_sale.id and v_row.eligible_subtotal_cents=p_subtotal_cents and not p_other_offer and (v_row.reward_kind<>'gift' or p_gift_available) then return public.kiki_rewards_redemption_json(v_row,v_now); end if;
  raise exception 'Code already used' using errcode='23505';
 end if;
 if v_row.status<>'reserved' or v_row.expires_at<=v_now then raise exception 'Reservation unavailable' using errcode='55000'; end if;
 if public.kiki_rewards_has_redemption_hold(v_member) then raise exception 'Rewards review required' using errcode='55000'; end if;
 if p_subtotal_cents<v_row.minimum_cents or p_other_offer or v_row.discount_cents>p_subtotal_cents/10
 or (v_row.reward_kind='gift' and not p_gift_available) or v_sale.amount_usd_cents<>p_subtotal_cents-v_row.discount_cents
 or v_sale.verified_at<v_row.created_at then raise exception 'Purchase does not meet reward conditions' using errcode='22023'; end if;
 select coalesce(sum(a.units),0)::bigint into v_allocated from public.kiki_rewards_redemption_allocations a
 join public.kiki_rewards_sales s on s.id=a.award_id
 where a.redemption_id=v_row.id and s.member_id=v_member and s.reversed_at is null
 and s.verified_at+interval '12 months'>v_now and s.id<>v_sale.id;
 if v_allocated<>v_row.reward_points::bigint*6000 then raise exception 'Point reservation no longer valid' using errcode='55000'; end if;
 update public.kiki_rewards_redemptions set status='consumed',consumed_sale_id=v_sale.id,consumed_at=v_now,confirmed_by=v_user,eligible_subtotal_cents=p_subtotal_cents
 where id=v_row.id returning * into v_row;
 return public.kiki_rewards_redemption_json(v_row,v_now);
end $$;

-- Reversal of a source cancels pending reservations; reversal of a redeemed receipt restores only unexpired funding awards.
-- A used redemption funded by a reversed sale stays in the ledger and blocks further redemptions for review.
-- Existing reversal RPC serializes on member before updating a sale. Trigger is transactional.
create function public.kiki_rewards_redemption_on_reverse() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.reversed_at is null and new.reversed_at is not null then
  perform 1 from public.kiki_rewards_members where id=new.member_id for update;
  update public.kiki_rewards_redemptions set status='refunded',closed_at=new.reversed_at where consumed_sale_id=new.id and status='consumed';
  update public.kiki_rewards_redemptions r set status='cancelled',closed_at=new.reversed_at
  where r.member_id=new.member_id and r.status='reserved' and exists (
   select 1 from public.kiki_rewards_redemption_allocations a where a.redemption_id=r.id and a.award_id=new.id);
  if public.kiki_rewards_has_redemption_hold(new.member_id) then
   update public.kiki_rewards_redemptions set status='cancelled',closed_at=new.reversed_at
   where member_id=new.member_id and status='reserved';
  end if;
 end if;
 return new;
end $$;
create trigger kiki_rewards_redemption_reversal after update of reversed_at on public.kiki_rewards_sales
for each row execute function public.kiki_rewards_redemption_on_reverse();

create function public.kiki_rewards_my_redemptions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_member uuid; v_result jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select id into v_member from public.kiki_rewards_members where user_id=auth.uid();
 if not found then return jsonb_build_object('hold',false,'redemptions','[]'::jsonb); end if;
 select coalesce(jsonb_agg(public.kiki_rewards_redemption_json(r,statement_timestamp()) order by r.created_at desc,r.id desc),'[]'::jsonb) into v_result
 from (select * from public.kiki_rewards_redemptions where member_id=v_member order by created_at desc,id desc limit 20) r;
 return jsonb_build_object('hold',public.kiki_rewards_has_redemption_hold(v_member),'redemptions',v_result);
end $$;

create or replace function public.kiki_rewards_my_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_policy public.kiki_rewards_policy%rowtype; v_member public.kiki_rewards_members%rowtype;
 v_spend bigint; v_units bigint; v_history jsonb; v_result jsonb;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into strict v_policy from public.kiki_rewards_policy where id=1;
 select * into v_member from public.kiki_rewards_members where user_id=v_user and rewards_opted_in=true;
 v_result:=jsonb_build_object('enabled',v_policy.tiered_enabled,'policyVersion',2,'redemptionEnabled',v_policy.redemption_enabled,'member',null);
 if not found then return v_result; end if;
 v_spend:=public.kiki_rewards_qualifying_cents(v_member.id);
 v_units:=public.kiki_rewards_available_units(v_member.id,statement_timestamp());
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'channel',s.channel,'points',s.points,'date',s.verified_at,'reversed',s.reversed_at is not null,'earnedUnits',s.earned_units,'earnedTier',s.earned_tier) order by s.verified_at desc,s.id desc),'[]'::jsonb)
 into v_history from (select * from public.kiki_rewards_sales where member_id=v_member.id and earned_units is not null order by verified_at desc,id desc limit 20) s;
 return v_result||jsonb_build_object('member',jsonb_build_object('code',v_member.code,'balance',v_units/6000,'balanceUnits',v_units,'qualifyingCents',v_spend,'tier',public.kiki_rewards_tier(v_spend),'history',v_history));
end $$;

create or replace function public.kiki_rewards_staff_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_policy public.kiki_rewards_policy%rowtype;
begin
 if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid()) then return jsonb_build_object('authorized',false,'enabled',false); end if;
 select * into strict v_policy from public.kiki_rewards_policy where id=1;
 return jsonb_build_object('authorized',true,'enabled',v_policy.tiered_enabled,'policyVersion',2,'redemptionEnabled',v_policy.redemption_enabled,'purchaseEnabled',v_policy.purchase_history_enabled);
end $$;


-- New RPC grants are deliberately withheld pending integration testing and explicit activation.
revoke all on function public.kiki_rewards_free_awards(uuid,timestamptz),public.kiki_rewards_has_redemption_hold(uuid),
 public.kiki_rewards_available_units(uuid,timestamptz),public.kiki_rewards_redemption_json(public.kiki_rewards_redemptions,timestamptz),
 public.kiki_rewards_reserve_redemption(integer,uuid),public.kiki_rewards_cancel_redemption(text),
 public.kiki_rewards_confirm_redemption(text,text,text,integer,boolean,boolean),public.kiki_rewards_my_redemptions(),
 public.kiki_rewards_redemption_on_reverse() from public,anon,authenticated;
-- No GRANT and no UPDATE redemption_enabled here.
commit;
