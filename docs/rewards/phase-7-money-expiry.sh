#!/usr/bin/env bash
# Disposable PostgreSQL cluster ONLY. Run after phase-7-concurrency.sh in same scratch cluster.
set -euo pipefail
: "${KIKI_REWARDS_ISOLATED_TEST:?Set to 1 only in disposable cluster}"
[[ "$KIKI_REWARDS_ISOLATED_TEST" = 1 && "$PGHOST" = /* ]] || exit 2
P=(psql -X -qAt -v ON_ERROR_STOP=1)
admin(){ "${P[@]}" -c "$1"; }
assert_eq(){ [[ "$1" = "$2" ]] || { echo "FAIL $3 expected $2 got $1"; exit 1; }; echo "PASS $3"; }
u=00000000-0000-4000-8000-000000000104
staff=00000000-0000-4000-8000-000000000102
u2=00000000-0000-4000-8000-000000000105
key=00000000-0000-4000-8000-000000000211
key2=00000000-0000-4000-8000-000000000212
user_sql(){ "${P[@]}" -c "set role authenticated; set request.jwt.claim.sub='$1'; $2"; }
cleanup(){ admin "revoke all on function public.kiki_rewards_reserve_redemption(integer,uuid),public.kiki_rewards_cancel_redemption(text),public.kiki_rewards_confirm_redemption(text,text,text,integer,boolean,boolean),public.kiki_rewards_my_redemptions() from authenticated; update public.kiki_rewards_policy set redemption_enabled=false,tiered_enabled=false,purchase_history_enabled=false where id=1;" >/dev/null || true; }
assert_eq "$(admin "select redemption_enabled from public.kiki_rewards_policy")" f "disabled policy before monetary fixture"
# Require expected exact fixture identities from preceding disposable-cluster test.
assert_eq "$(admin "select count(*) from auth.users")" 3 "only preceding fictitious auth users"
assert_eq "$(admin "select count(*) from public.kiki_rewards_members")" 1 "only preceding fictitious member"
trap cleanup EXIT
admin "insert into auth.users(id) values('$u'),('$u2'); update public.kiki_rewards_policy set purchase_history_enabled=true,tiered_enabled=true,redemption_enabled=true where id=1; grant execute on function public.kiki_rewards_reserve_redemption(integer,uuid),public.kiki_rewards_cancel_redemption(text),public.kiki_rewards_confirm_redemption(text,text,text,integer,boolean,boolean),public.kiki_rewards_my_redemptions() to authenticated;" >/dev/null
member=$(user_sql "$u" "select public.kiki_rewards_join()->'member'->>'code';")
mid=$(admin "select id from public.kiki_rewards_members where user_id='$u'")
sale(){ user_sql "$staff" "select public.kiki_purchase_record_sale('$member','$1','store',$2,'[{\"productId\":2,\"house\":\"Test\",\"name\":\"Test fragrance\",\"ml\":100,\"quantity\":1}]'::jsonb)->>'earnedTier';"; }
assert_eq "$(sale RWTEST-M1 50000)" classic "500 USD qualifying purchase earns 25 points"
assert_eq "$(user_sql "$u" "select public.kiki_rewards_my_status()->'member'->>'balance';")" 25 "verified balance"
code=$(user_sql "$u" "select public.kiki_rewards_reserve_redemption(25,'$key')->>'code';")
[[ "$code" =~ ^KFR-[A-F0-9]{32}$ ]]
assert_eq "$(sale RWTEST-M2 3200)" black "net paid amount earns at Black"
tmp=$(mktemp)
expect_denied(){ if user_sql "$staff" "$1" >"$tmp" 2>&1; then echo "FAIL $2"; exit 1; else grep -qi "Purchase does not meet reward conditions" "$tmp" || { cat "$tmp"; exit 1; }; echo "PASS $2"; fi; }
expect_denied "select public.kiki_rewards_confirm_redemption('$code','$member','RWTEST-M2',3499,false,false);" "minimum 35 USD enforced"
expect_denied "select public.kiki_rewards_confirm_redemption('$code','$member','RWTEST-M2',3500,true,false);" "other promo stacking denied"
expect_denied "select public.kiki_rewards_confirm_redemption('$code','$member','RWTEST-M2',3600,false,false);" "receipt net paid amount mismatch denied"
assert_eq "$(user_sql "$staff" "select public.kiki_rewards_confirm_redemption('$code','$member','RWTEST-M2',3500,false,false)->>'status';")" consumed "35 USD less 3 USD matches verified 32 USD receipt"
assert_eq "$(admin "select public.kiki_rewards_available_units('$mid',clock_timestamp())")" 16000 "exact fraction earned on net payment"
assert_eq "$(user_sql "$staff" "select public.kiki_rewards_reverse_sale('RWTEST-M2','Test refund');")" t "discount transaction refund"
assert_eq "$(admin "select public.kiki_rewards_available_units('$mid',clock_timestamp())")" 150000 "restores 25 points on refund, removes paid award"
# Expiry bounded by original award; seed a synthetic near-expiry award in separate test member.
member2=$(user_sql "$u2" "select public.kiki_rewards_join()->'member'->>'code';")
mid2=$(admin "select id from public.kiki_rewards_members where user_id='$u2'")
admin "insert into public.kiki_rewards_sales(member_id,receipt_ref,channel,amount_usd_cents,points,rate_applied,verified_by,earned_units,earned_tier,verified_at) values('$mid2','RWTEST-EXP','store',20000,10,null,'$staff',60000,'classic',clock_timestamp()-interval '12 months'+interval '4 seconds');" >/dev/null
exp_code=$(user_sql "$u2" "select public.kiki_rewards_reserve_redemption(10,'$key2')->>'code';")
assert_eq "$(admin "select (expires_at-created_at<interval '5 seconds') from public.kiki_rewards_redemptions where code='$exp_code'")" t "reservation expires at supporting award deadline"
sleep 5
assert_eq "$(user_sql "$u2" "select public.kiki_rewards_my_redemptions()->'redemptions'->0->>'status';")" expired "expired by real clock"
assert_eq "$(admin "select public.kiki_rewards_available_units('$mid2',clock_timestamp())")" 0 "expired awards do not return points"
assert_eq "$(user_sql "$u2" "select public.kiki_rewards_cancel_redemption('$exp_code')->>'status';")" expired "expired code remains expired"
echo 'ALL MONETARY AND EXPIRY POSTGRES TESTS PASSED'
