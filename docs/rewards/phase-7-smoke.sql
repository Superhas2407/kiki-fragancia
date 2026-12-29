-- Run only on an isolated Supabase project with phases 1-4 and phase-7-redemptions applied.
-- This transaction creates fictitious auth users/sales, exercises RPCs and rolls back.
-- It does not grant any RPC to authenticated or alter production policy permanently.
begin;
do $$
declare u uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 v_member_id uuid; v_member_code text; first_sale uuid; second_sale uuid; request uuid:=gen_random_uuid();
 r jsonb; v_code text; first_code text; second_code text; failed boolean; at_time timestamptz;
begin
 if (select redemption_enabled from public.kiki_rewards_policy where id=1) then raise exception 'Test requires disabled policy'; end if;
 if has_function_privilege('authenticated','public.kiki_rewards_reserve_redemption(integer,uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.kiki_rewards_confirm_redemption(text,text,text,integer,boolean,boolean)','EXECUTE')
 or has_table_privilege('authenticated','public.kiki_rewards_redemptions','INSERT')
 or has_table_privilege('anon','public.kiki_rewards_redemption_allocations','SELECT') then raise exception 'Unexpected permission'; end if;
 if (select count(*) from public.kiki_rewards_redemption_catalog)<>7 then raise exception 'Catalog mismatch'; end if;
 insert into auth.users(id) values(u),(staff),(outsider);
 insert into public.kiki_rewards_staff(user_id) values(staff);
 insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(u,true) returning id,code into v_member_id,v_member_code;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text)::text,true);
 failed:=false;
 begin perform public.kiki_rewards_reserve_redemption(10,request); exception when sqlstate '55000' then failed:=true; end;
 if not failed then raise exception 'Disabled reserve accepted'; end if;
 update public.kiki_rewards_policy set purchase_history_enabled=true,tiered_enabled=true,redemption_enabled=true where id=1;
 insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier,verified_at)
 values(v_member_id,'TEST-A-'||upper(u::text),'store',10000,5,null,staff,30000,'classic',clock_timestamp()-interval '2 days') returning id into first_sale;
 insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier,verified_at)
 values(v_member_id,'TEST-B-'||upper(u::text),'store',10000,5,null,staff,30000,'classic',clock_timestamp()-interval '1 day') returning id into second_sale;
 r:=public.kiki_rewards_reserve_redemption(10,request); first_code:=r->>'code';
 if first_code is null or r->>'status'<>'reserved' or public.kiki_rewards_available_units(v_member_id,clock_timestamp())<>0 then raise exception 'Reservation failed'; end if;
 if (public.kiki_rewards_reserve_redemption(10,request)->>'code')<>first_code then raise exception 'Retry duplicated reservation'; end if;
 if (select count(*) from public.kiki_rewards_redemption_allocations a join public.kiki_rewards_redemptions q on a.redemption_id=q.id where q.code=first_code)<>2 then raise exception 'Allocation failed'; end if;
 failed:=false;
 begin perform public.kiki_rewards_reserve_redemption(10,gen_random_uuid()); exception when sqlstate '55000' then failed:=true; end;
 if not failed then raise exception 'Concurrent reservation allowed in sequential fixture'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider::text)::text,true);
 failed:=false;
 begin perform public.kiki_rewards_cancel_redemption(first_code); exception when sqlstate '42501' or sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Outsider cancelled code'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text)::text,true);
 if public.kiki_rewards_cancel_redemption(first_code)->>'status'<>'cancelled' then raise exception 'Cancel failed'; end if;
 if public.kiki_rewards_available_units(v_member_id,clock_timestamp())<>60000 then raise exception 'Release failed'; end if;
 r:=public.kiki_rewards_reserve_redemption(10,gen_random_uuid()); v_code:=r->>'code';
 -- Create verified receipt after reservation, as a test fixture, not a real payment.
 insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier,verified_at)
 values(v_member_id,'TEST-C-'||upper(u::text),'store',3500,2,null,staff,14000,'gold',clock_timestamp());
 failed:=false;
 begin perform public.kiki_rewards_confirm_redemption(v_code,v_member_code,'TEST-C-'||upper(u::text),3500,false,true); exception when sqlstate '42501' then failed:=true; end;
 if not failed then raise exception 'Nonstaff confirmed redemption'; end if;
 perform set_config('request.jwt.claim.sub',staff::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',staff::text)::text,true);
 failed:=false;
 begin perform public.kiki_rewards_confirm_redemption(v_code,v_member_code,'TEST-C-'||upper(u::text),3500,false,false); exception when sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Missing gift availability was accepted'; end if;
 r:=public.kiki_rewards_confirm_redemption(v_code,v_member_code,'TEST-C-'||upper(u::text),3500,false,true);
 if r->>'status'<>'consumed' then raise exception 'First confirmation failed'; end if;
 if (public.kiki_rewards_confirm_redemption(v_code,v_member_code,'TEST-C-'||upper(u::text),3500,false,true)->>'status')<>'consumed' then raise exception 'Retry failed'; end if;
 if public.kiki_rewards_available_units(v_member_id,clock_timestamp())<>14000 then raise exception 'Consumed balance wrong'; end if;
 if not public.kiki_rewards_reverse_sale('TEST-C-'||upper(u::text),'Test refund') then raise exception 'Refund failed'; end if;
 if public.kiki_rewards_available_units(v_member_id,clock_timestamp())<>60000 then raise exception 'Refund did not restore valid funding'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text)::text,true);
 r:=public.kiki_rewards_reserve_redemption(10,gen_random_uuid()); second_code:=r->>'code';
 if second_code=v_code or second_code=first_code then raise exception 'Code reuse'; end if;
 -- Expiry is checked by the helper at the supplied future timestamp; no manipulation of clock or real data.
 at_time:=(r->>'expiresAt')::timestamptz;
 if public.kiki_rewards_available_units(v_member_id,at_time)<>60000 then raise exception 'Expiry release failed'; end if;
 -- Reversing a funding sale cancels a pending reservation automatically.
 perform set_config('request.jwt.claim.sub',staff::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',staff::text)::text,true);
 if not public.kiki_rewards_reverse_sale('TEST-A-'||upper(u::text),'Test funding refund') then raise exception 'Funding refund failed'; end if;
 if (select status from public.kiki_rewards_redemptions where kiki_rewards_redemptions.code=second_code)<>'cancelled' then raise exception 'Funding refund did not cancel'; end if;
 if public.kiki_rewards_available_units(v_member_id,clock_timestamp())<>30000 then raise exception 'Funding reversal balance incorrect'; end if;
 raise notice 'Phase 7 isolated sequential smoke checks passed';
end $$;
rollback;
