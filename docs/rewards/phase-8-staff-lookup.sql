-- Experimental read-only staff lookup. Apply only after phases 1-4 and 7 in isolation.
-- No activation, no client grants, no sale or redemption mutation.
begin;
create function public.kiki_rewards_staff_member(p_code text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 v_member public.kiki_rewards_members%rowtype;
 v_policy public.kiki_rewards_policy%rowtype;
 v_spend bigint;
 v_units bigint;
begin
 if auth.uid() is null or not exists(select 1 from public.kiki_rewards_staff where user_id=auth.uid())
 then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^KF-[A-F0-9]{16}$'
 then raise exception 'Invalid code' using errcode='22023'; end if;
 select * into strict v_policy from public.kiki_rewards_policy where id=1;
 if not v_policy.tiered_enabled or not v_policy.purchase_history_enabled
 then raise exception 'Lookup disabled' using errcode='55000'; end if;
 select * into v_member from public.kiki_rewards_members where code=p_code and user_id is not null;
 if not found then raise exception 'Unknown code' using errcode='22023'; end if;
 if not v_member.rewards_opted_in then
  return jsonb_build_object('code',v_member.code,'optedIn',false,'tier',null,'balance',null,
   'balanceUnits',null,'qualifyingCents',null,'reviewHold',false);
 end if;
 v_spend:=public.kiki_rewards_qualifying_cents(v_member.id);
 v_units:=public.kiki_rewards_available_units(v_member.id,statement_timestamp());
 return jsonb_build_object('code',v_member.code,'optedIn',true,'tier',public.kiki_rewards_tier(v_spend),
  'balance',v_units/6000,'balanceUnits',v_units,'qualifyingCents',v_spend,
  'reviewHold',public.kiki_rewards_has_redemption_hold(v_member.id));
end $$;
revoke all on function public.kiki_rewards_staff_member(text) from public,anon,authenticated;
commit;
