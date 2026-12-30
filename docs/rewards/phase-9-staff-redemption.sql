-- Experimental in-store redemption integration, after phases 1-4, 7 and 8.
-- No client EXECUTE grants, no real payment, inventory or policy changes.
begin;

-- Lookup reveals only the exact reservation belonging to the specified active member.
create function public.kiki_rewards_staff_redemption(p_member_code text,p_redemption_code text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_member uuid; v_row public.kiki_rewards_redemptions%rowtype; v_ref text;
begin
 if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid())
 then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_member_code is null or p_member_code !~ '^KF-[A-F0-9]{16}$'
 or p_redemption_code is null or p_redemption_code !~ '^KFR-[A-F0-9]{32}$'
 then raise exception 'Invalid code' using errcode='22023'; end if;
 if not exists(select 1 from public.kiki_rewards_policy where id=1 and redemption_enabled and tiered_enabled and purchase_history_enabled)
 then raise exception 'Redemption disabled' using errcode='55000'; end if;
 select id into v_member from public.kiki_rewards_members where code=p_member_code and user_id is not null and rewards_opted_in;
 if not found then raise exception 'Invalid reservation' using errcode='22023'; end if;
 select * into v_row from public.kiki_rewards_redemptions where member_id=v_member and code=p_redemption_code;
 if not found then raise exception 'Invalid reservation' using errcode='22023'; end if;
 if v_row.consumed_sale_id is not null then
  select receipt_ref into v_ref from public.kiki_rewards_sales where id=v_row.consumed_sale_id and member_id=v_member;
 end if;
 return public.kiki_rewards_redemption_json(v_row,statement_timestamp())||
 jsonb_build_object('memberCode',p_member_code,'reviewHold',public.kiki_rewards_has_redemption_hold(v_member),'receipt',v_ref);
end $$;

-- Atomic verified purchase + reserved reward. Any exception rolls back BOTH operations.
-- The employee must verify the actual payment and full eligible subtotal externally.
create function public.kiki_rewards_staff_record_redemption(
 p_code text,p_receipt text,p_channel text,p_amount_cents integer,p_items jsonb,
 p_redemption_code text,p_subtotal_cents integer,p_other_offer boolean,p_gift_available boolean
) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare v_enabled boolean; v_member uuid; v_row public.kiki_rewards_redemptions%rowtype;
 v_sale_result jsonb; v_redemption_result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid())
 then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^KF-[A-F0-9]{16}$'
 or p_redemption_code is null or p_redemption_code !~ '^KFR-[A-F0-9]{32}$'
 or p_receipt is null or p_receipt !~ '^[A-Z0-9][A-Z0-9._/-]{2,79}$'
 or p_channel is distinct from 'store' or p_amount_cents is null or p_amount_cents not between 1 and 10000000
 or p_subtotal_cents is null or p_subtotal_cents not between 1 and 10000000
 or p_other_offer is distinct from false or p_gift_available is null
 then raise exception 'Invalid in-store redemption' using errcode='22023'; end if;
 select redemption_enabled and tiered_enabled and purchase_history_enabled into strict v_enabled
 from public.kiki_rewards_policy where id=1 for share;
 if not v_enabled then raise exception 'Redemption disabled' using errcode='55000'; end if;
 -- Match existing phase 7 lock order: policy then member. Never lock a sale before its member.
 select id into v_member from public.kiki_rewards_members where code=p_code and user_id is not null and rewards_opted_in for update;
 if not found then raise exception 'Invalid member' using errcode='22023'; end if;
 select * into v_row from public.kiki_rewards_redemptions where member_id=v_member and code=p_redemption_code;
 if not found then raise exception 'Invalid reservation' using errcode='22023'; end if;
 if v_row.status='consumed' then
  if not exists(select 1 from public.kiki_rewards_sales where id=v_row.consumed_sale_id and member_id=v_member and receipt_ref=p_receipt and reversed_at is null)
  then raise exception 'Code already used' using errcode='23505'; end if;
 elsif v_row.status<>'reserved' or v_row.expires_at<=clock_timestamp() then
  raise exception 'Reservation unavailable' using errcode='55000';
 end if;
 if p_subtotal_cents<v_row.minimum_cents or v_row.discount_cents>p_subtotal_cents/10
 or p_amount_cents<>p_subtotal_cents-v_row.discount_cents or (v_row.reward_kind='gift' and not p_gift_available)
 then raise exception 'Purchase does not meet reward conditions' using errcode='22023'; end if;
 -- The purchase function validates product lines, duplicate receipt, ownership and amount.
 v_sale_result:=public.kiki_purchase_record_sale(p_code,p_receipt,p_channel,p_amount_cents,p_items);
 if v_row.status='reserved' and not (v_sale_result->>'recorded')::boolean then
  raise exception 'Receipt already registered outside this redemption' using errcode='23505';
 end if;
 -- Recheck allocation, expiry, hold, verified net amount and uniqueness under the same lock.
 v_redemption_result:=public.kiki_rewards_confirm_redemption(p_redemption_code,p_code,p_receipt,p_subtotal_cents,p_other_offer,p_gift_available);
 return jsonb_build_object('sale',v_sale_result,'redemption',v_redemption_result);
end $$;
revoke all on function public.kiki_rewards_staff_redemption(text,text),
 public.kiki_rewards_staff_record_redemption(text,text,text,integer,jsonb,text,integer,boolean,boolean)
 from public,anon,authenticated;
commit;
