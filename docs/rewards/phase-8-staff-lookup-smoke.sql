-- Isolated database only; phases 1-4, 7 and 8 applied, all flags disabled.
begin;
do $$
declare u uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); n uuid:=gen_random_uuid();
 member_id1 uuid; code1 text; code2 text; r jsonb; failed boolean;
begin
 if (select tiered_enabled or redemption_enabled or purchase_history_enabled from public.kiki_rewards_policy where id=1)
 then raise exception 'Requires disabled isolated policy'; end if;
 if has_function_privilege('anon','public.kiki_rewards_staff_member(text)','EXECUTE')
 or has_function_privilege('authenticated','public.kiki_rewards_staff_member(text)','EXECUTE')
 then raise exception 'Unexpected client grant'; end if;
 insert into auth.users(id) values(u),(s),(n);
 insert into public.kiki_rewards_staff(user_id) values(s);
 insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(u,true) returning id,code into member_id1,code1;
 insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(n,false) returning code into code2;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text)::text,true);
 failed:=false;
 begin perform public.kiki_rewards_staff_member(code1); exception when sqlstate '42501' then failed:=true; end;
 if not failed then raise exception 'Nonstaff lookup allowed'; end if;
 perform set_config('request.jwt.claim.sub',s::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',s::text)::text,true);
 failed:=false;
 begin perform public.kiki_rewards_staff_member(code1); exception when sqlstate '55000' then failed:=true; end;
 if not failed then raise exception 'Disabled lookup allowed'; end if;
 update public.kiki_rewards_policy set purchase_history_enabled=true,tiered_enabled=true where id=1;
 insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier,verified_at)
 values(member_id1,'TEST-LOOKUP-'||upper(u::text),'store',20000,10,null,s,60000,'classic',clock_timestamp()-interval '1 day');
 r:=public.kiki_rewards_staff_member(code1);
 if r is distinct from jsonb_build_object('code',code1,'optedIn',true,'tier','gold','balance',10,'balanceUnits',60000,'qualifyingCents',20000,'reviewHold',false)
 then raise exception 'Incorrect or extra lookup fields: %',r; end if;
 r:=public.kiki_rewards_staff_member(code2);
 if r is distinct from jsonb_build_object('code',code2,'optedIn',false,'tier',null,'balance',null,'balanceUnits',null,'qualifyingCents',null,'reviewHold',false)
 then raise exception 'Nonmember lookup incorrectly exposes rewards'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_member('bad'); exception when sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Invalid code accepted'; end if;
 if not public.kiki_rewards_reverse_sale('TEST-LOOKUP-'||upper(u::text),'Test full reversal') then raise exception 'Fixture reversal failed'; end if;
 r:=public.kiki_rewards_staff_member(code1);
 if r->>'tier'<>'classic' or (r->>'balance')::integer<>0 then raise exception 'Reversal not reflected'; end if;
 raise notice 'Phase 8 staff lookup checks passed';
end $$;
rollback;
