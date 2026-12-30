-- Run ONLY in a fresh isolated database with phases 1-4,7,8,9 applied.
begin;
do $$
declare
 u uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); other_user uuid:=gen_random_uuid();
 mid uuid; mc text; other_code text; rc text; result jsonb; failed boolean;
 ref text:='P9-'||upper(gen_random_uuid()::text);
 items jsonb:='[{"productId":1,"name":"Fictitious perfume","house":"Test","ml":100,"quantity":1}]';
begin
 if (select redemption_enabled or tiered_enabled or purchase_history_enabled from public.kiki_rewards_policy where id=1)
 then raise exception 'Requires disabled policy'; end if;
 if has_function_privilege('authenticated','public.kiki_rewards_staff_redemption(text,text)','EXECUTE')
 or has_function_privilege('authenticated','public.kiki_rewards_staff_record_redemption(text,text,text,integer,jsonb,text,integer,boolean,boolean)','EXECUTE')
 or has_function_privilege('anon','public.kiki_rewards_staff_redemption(text,text)','EXECUTE')
 or has_function_privilege('anon','public.kiki_rewards_staff_record_redemption(text,text,text,integer,jsonb,text,integer,boolean,boolean)','EXECUTE')
 then raise exception 'Unexpected grant'; end if;
 insert into auth.users(id) values(u),(staff),(other_user);
 insert into public.kiki_rewards_staff(user_id) values(staff);
 insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(u,true) returning id,code into mid,mc;
 insert into public.kiki_rewards_members(user_id,rewards_opted_in) values(other_user,true) returning code into other_code;
 perform set_config('request.jwt.claim.sub',staff::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',staff::text)::text,true);
 failed:=false;
 begin perform public.kiki_rewards_staff_redemption(mc,'KFR-'||repeat('A',32)); exception when sqlstate '55000' then failed:=true; end;
 if not failed then raise exception 'Disabled lookup allowed'; end if;
 update public.kiki_rewards_policy set purchase_history_enabled=true,tiered_enabled=true,redemption_enabled=true where id=1;
 insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier,verified_at)
 values(mid,ref||'-F','store',50000,25,null,staff,150000,'classic',clock_timestamp()-interval '1 day');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text)::text,true);
 rc:=(public.kiki_rewards_reserve_redemption(25,gen_random_uuid())->>'code');
 failed:=false;
 begin perform public.kiki_rewards_staff_redemption(mc,rc); exception when sqlstate '42501' then failed:=true; end;
 if not failed then raise exception 'Nonstaff looked up'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref,'store',3200,items,rc,3500,false,false); exception when sqlstate '42501' then failed:=true; end;
 if not failed then raise exception 'Nonstaff recorded'; end if;
 perform set_config('request.jwt.claim.sub',staff::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',staff::text)::text,true);
 result:=public.kiki_rewards_staff_redemption(mc,rc);
 if result->>'status'<>'reserved' or result->>'memberCode'<>mc or (result->>'discountCents')::integer<>300 or result->>'receipt' is not null
 then raise exception 'Invalid lookup result'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_redemption(other_code,rc); exception when sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Cross-member lookup accepted'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref,'web',3200,items,rc,3500,false,false); exception when sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Web redemption accepted'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref,'store',3500,items,rc,3500,false,false); exception when sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Wrong net amount accepted'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref,'store',3200,items,rc,3500,true,false); exception when sqlstate '22023' then failed:=true; end;
 if not failed then raise exception 'Other promo accepted'; end if;
 -- Under this single rollback transaction, sale's default timestamp is transaction start,
 -- earlier than the reservation. Confirmation must reject AFTER inserting the sale.
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref,'store',3200,items,rc,3500,false,false); exception when sqlstate '22023' then failed:=true; end;
 if not failed or exists(select 1 from public.kiki_rewards_sales where receipt_ref=ref)
 or (select status from public.kiki_rewards_redemptions where code=rc)<>'reserved'
 then raise exception 'Failed confirmation did not roll back purchase'; end if;
 -- Adjust only test fixture to simulate the reservation already existing before the purchase transaction.
 update public.kiki_rewards_redemptions set created_at=transaction_timestamp()-interval '1 second' where code=rc;
 -- Existing independent receipt is not eligible for the atomic wrapper.
 perform public.kiki_purchase_record_sale(mc,ref||'-OLD','store',3200,items);
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref||'-OLD','store',3200,items,rc,3500,false,false); exception when sqlstate '23505' then failed:=true; end;
 if not failed then raise exception 'Independent existing receipt consumed code'; end if;
 result:=public.kiki_rewards_staff_record_redemption(mc,ref,'store',3200,items,rc,3500,false,false);
 if result->'sale'->>'recorded'<>'true' or result->'redemption'->>'status'<>'consumed' or (result->'sale'->>'earnedUnits')::integer<>16000
 then raise exception 'Atomic record incorrect: %',result; end if;
 result:=public.kiki_rewards_staff_record_redemption(mc,ref,'store',3200,items,rc,3500,false,false);
 if result->'sale'->>'recorded'<>'false' or result->'redemption'->>'status'<>'consumed'
 or (select count(*) from public.kiki_rewards_sales where receipt_ref=ref)<>1 then raise exception 'Retry duplicated sale'; end if;
 failed:=false;
 begin perform public.kiki_rewards_staff_record_redemption(mc,ref||'-NEW','store',3200,items,rc,3500,false,false); exception when sqlstate '23505' then failed:=true; end;
 if not failed or exists(select 1 from public.kiki_rewards_sales where receipt_ref=ref||'-NEW') then raise exception 'Reused code accepted'; end if;
 result:=public.kiki_rewards_staff_redemption(mc,rc);
 if result->>'status'<>'consumed' or result->>'receipt'<>ref then raise exception 'Consumed receipt not returned'; end if;
 if not public.kiki_rewards_reverse_sale(ref,'Test complete refund') then raise exception 'Refund failed'; end if;
 result:=public.kiki_rewards_staff_redemption(mc,rc);
 if result->>'status'<>'refunded' or public.kiki_rewards_available_units(mid,statement_timestamp())<>166000
 then raise exception 'Refund did not restore original valid units'; end if;
 raise notice 'Phase 9 staff redemption smoke checks passed';
end $$;
rollback;
