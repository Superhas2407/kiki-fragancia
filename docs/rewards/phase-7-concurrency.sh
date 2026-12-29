#!/usr/bin/env bash
# Disposable PostgreSQL cluster ONLY. No remote database, no production data.
set -euo pipefail
: "${KIKI_REWARDS_ISOLATED_TEST:?Set to 1 only in disposable cluster}"
[[ "$KIKI_REWARDS_ISOLATED_TEST" = 1 && "$PGHOST" = /* ]] || { echo 'Requires explicit test flag and local Unix socket'; exit 2; }
PSQL=(psql -X -qAt -v ON_ERROR_STOP=1)
admin(){ "${PSQL[@]}" -c "$1"; }
assert_eq(){ if [[ "$1" != "$2" ]]; then echo "FAIL $3: expected $2 got $1" >&2; exit 1; fi; echo "PASS $3"; }
u=00000000-0000-4000-8000-000000000101
staff=00000000-0000-4000-8000-000000000102
outsider=00000000-0000-4000-8000-000000000103
key1=00000000-0000-4000-8000-000000000201
key2=00000000-0000-4000-8000-000000000202
key3=00000000-0000-4000-8000-000000000203
key4=00000000-0000-4000-8000-000000000204
key5=00000000-0000-4000-8000-000000000205
user_sql(){ "${PSQL[@]}" -c "set role authenticated; set request.jwt.claim.sub='$1'; $2"; }
cleanup(){
  admin "revoke all on function public.kiki_rewards_reserve_redemption(integer,uuid),public.kiki_rewards_cancel_redemption(text),public.kiki_rewards_confirm_redemption(text,text,text,integer,boolean,boolean),public.kiki_rewards_my_redemptions() from authenticated; update public.kiki_rewards_policy set redemption_enabled=false,tiered_enabled=false,purchase_history_enabled=false where id=1;" >/dev/null || true
}
assert_eq "$(admin "select count(*) from public.kiki_rewards_members")" "0" "empty isolated cluster"
assert_eq "$(admin "select redemption_enabled from public.kiki_rewards_policy")" "f" "disabled policy before fixture"
trap cleanup EXIT
admin "insert into auth.users(id) values('$u'),('$staff'),('$outsider'); insert into public.kiki_rewards_staff(user_id) values('$staff'); update public.kiki_rewards_policy set purchase_history_enabled=true,tiered_enabled=true,redemption_enabled=true where id=1; grant execute on function public.kiki_rewards_reserve_redemption(integer,uuid),public.kiki_rewards_cancel_redemption(text),public.kiki_rewards_confirm_redemption(text,text,text,integer,boolean,boolean),public.kiki_rewards_my_redemptions() to authenticated;" >/dev/null
# Temporary grants only in this database. Verify join and real purchase RPCs under authenticated role.
member_code=$(user_sql "$u" "select public.kiki_rewards_join()->'member'->>'code';")
[[ "$member_code" =~ ^KF-[A-F0-9]{16}$ ]] || { echo 'Membership join failed'; exit 1; }
member_id=$(admin "select id from public.kiki_rewards_members where user_id='$u'")
sale(){ user_sql "$staff" "select public.kiki_purchase_record_sale('$member_code','$1','store',$2,'[{\"productId\":1,\"house\":\"Test\",\"name\":\"Test fragrance\",\"ml\":100,\"quantity\":1}]'::jsonb)->>'earnedTier';"; }
assert_eq "$(sale 'RWTEST-A' 10000)" classic "first verified purchase"
assert_eq "$(sale 'RWTEST-B' 10000)" classic "crossing sale earns at previous tier"
assert_eq "$(user_sql "$u" "select public.kiki_rewards_my_status()->'member'->>'tier';")" gold "level upgraded to Gold"
assert_eq "$(user_sql "$u" "select public.kiki_rewards_my_status()->'member'->>'balanceUnits';")" 60000 "two verified awards total exact units"
# Same key, two concurrent sessions. Both requests must return same code, one ledger entry.
tmp=$(mktemp -d)
# sandbox disposable; no recursive delete; temporary files disappear with sandbox.
(user_sql "$u" "select public.kiki_rewards_reserve_redemption(10,'$key1')->>'code';" >"$tmp/same1" 2>"$tmp/same1err") & a=$!
(user_sql "$u" "select public.kiki_rewards_reserve_redemption(10,'$key1')->>'code';" >"$tmp/same2" 2>"$tmp/same2err") & b=$!
wait "$a"; wait "$b"
code1=$(cat "$tmp/same1")
[[ "$code1" =~ ^KFR-[A-F0-9]{32}$ ]]
assert_eq "$code1" "$(cat "$tmp/same2")" "concurrent same key is idempotent"
assert_eq "$(admin "select count(*) from public.kiki_rewards_redemptions where member_id='$member_id'")" 1 "one reservation row"
assert_eq "$(admin "select public.kiki_rewards_available_units('$member_id',clock_timestamp())")" 0 "points reserved once"
# Verify permissions with actual roles, including a grant for future RPC testing.
if user_sql "$outsider" "select public.kiki_rewards_cancel_redemption('$code1');" >"$tmp/denied" 2>&1; then echo 'FAIL cross-user cancel'; exit 1; else echo 'PASS cross-user cancel denied'; fi
if user_sql "$u" "select * from public.kiki_rewards_redemptions;" >"$tmp/denied" 2>&1; then echo 'FAIL direct read'; exit 1; else grep -qi 'permission denied' "$tmp/denied"; echo 'PASS authenticated direct access denied'; fi
if "${PSQL[@]}" -c "set role anon; select public.kiki_rewards_reserve_redemption(10,'$key2');" >"$tmp/denied" 2>&1; then echo 'FAIL anonymous RPC'; exit 1; else grep -qi 'permission denied' "$tmp/denied"; echo 'PASS anon RPC denied'; fi
assert_eq "$(user_sql "$u" "select public.kiki_rewards_cancel_redemption('$code1')->>'status';")" cancelled "customer cancellation"
# Different keys racing: exactly one succeeds, one rejected, no negative availability.
set +e
(user_sql "$u" "select public.kiki_rewards_reserve_redemption(10,'$key2')->>'code';" >"$tmp/diff1" 2>"$tmp/diff1err") & a=$!
(user_sql "$u" "select public.kiki_rewards_reserve_redemption(10,'$key3')->>'code';" >"$tmp/diff2" 2>"$tmp/diff2err") & b=$!
wait "$a"; ea=$?; wait "$b"; eb=$?
set -e
[[ "$ea" -eq 0 && "$eb" -ne 0 || "$ea" -ne 0 && "$eb" -eq 0 ]] || { echo 'FAIL concurrent different keys'; cat "$tmp/diff1err" "$tmp/diff2err"; exit 1; }
echo 'PASS concurrent different keys: one accepted'
code2=$(cat "$tmp/diff1" "$tmp/diff2")
[[ "$code2" =~ ^KFR-[A-F0-9]{32}$ ]]
assert_eq "$(admin "select count(*) from public.kiki_rewards_redemptions where member_id='$member_id' and status='reserved'")" 1 "one open reservation remains"
assert_eq "$(sale 'RWTEST-C' 3500)" gold "gift receipt earns Gold fraction"
if user_sql "$u" "select public.kiki_rewards_confirm_redemption('$code2','$member_code','RWTEST-C',3500,false,true);" >"$tmp/denied" 2>&1; then echo 'FAIL nonstaff confirmation'; exit 1; else grep -qi 'Not authorized' "$tmp/denied"; echo 'PASS nonstaff confirmation denied'; fi
# Two confirmations, same code and verified paid receipt. Both report consumed without a second spend.
(user_sql "$staff" "select public.kiki_rewards_confirm_redemption('$code2','$member_code','RWTEST-C',3500,false,true)->>'status';" >"$tmp/conf1" 2>"$tmp/conf1err") & a=$!
(user_sql "$staff" "select public.kiki_rewards_confirm_redemption('$code2','$member_code','RWTEST-C',3500,false,true)->>'status';" >"$tmp/conf2" 2>"$tmp/conf2err") & b=$!
wait "$a"; wait "$b"
assert_eq "$(cat "$tmp/conf1")" consumed "concurrent confirmation 1"
assert_eq "$(cat "$tmp/conf2")" consumed "concurrent confirmation 2 idempotent"
assert_eq "$(admin "select public.kiki_rewards_available_units('$member_id',clock_timestamp())")" 14000 "remaining fraction exact"
assert_eq "$(user_sql "$staff" "select public.kiki_rewards_reverse_sale('RWTEST-C','Test refund');")" t "refund confirmed redemption"
assert_eq "$(admin "select public.kiki_rewards_available_units('$member_id',clock_timestamp())")" 60000 "refund restores original valid units"
# Race confirmation vs refund of its funding receipt. PostgreSQL must serialize and never double-spend.
code3=$(user_sql "$u" "select public.kiki_rewards_reserve_redemption(10,'$key4')->>'code';")
sale 'RWTEST-D' 3500 >/dev/null
set +e
(user_sql "$staff" "select public.kiki_rewards_confirm_redemption('$code3','$member_code','RWTEST-D',3500,false,true)->>'status';" >"$tmp/race1" 2>"$tmp/race1err") & a=$!
(user_sql "$staff" "select public.kiki_rewards_reverse_sale('RWTEST-A','Test funding refund');" >"$tmp/race2" 2>"$tmp/race2err") & b=$!
wait "$a"; ea=$?; wait "$b"; eb=$?
set -e
[[ "$eb" = 0 && "$(cat "$tmp/race2")" = t ]] || { echo 'FAIL funding refund race'; cat "$tmp/race2err"; exit 1; }
rs=$(admin "select status from public.kiki_rewards_redemptions where code='$code3'")
if [[ "$rs" = consumed ]]; then
 assert_eq "$ea" 0 "confirmation won race"
 assert_eq "$(admin "select public.kiki_rewards_has_redemption_hold('$member_id')")" t "funding refund places hold without blocking refund"
 assert_eq "$(admin "select public.kiki_rewards_available_units('$member_id',clock_timestamp())")" 14000 "held redemption does not duplicate available units"
elif [[ "$rs" = cancelled ]]; then
 [[ "$ea" -ne 0 ]] || { echo 'FAIL refund won but confirm succeeded'; exit 1; }
 assert_eq "$(admin "select public.kiki_rewards_has_redemption_hold('$member_id')")" f "refund won and cancelled reservation"
 assert_eq "$(admin "select public.kiki_rewards_available_units('$member_id',clock_timestamp())")" 44000 "other award released, new purchase remains"
else
 echo "FAIL unexpected race result $rs"; exit 1
fi
echo 'PASS confirmation/refund race'
# If confirmation lost the race, no hold is expected. Refund the test receipt to verify hold cleanup in either branch.
# Reset any used reward by refunding RWTEST-D; not required for production, only fixture teardown.
user_sql "$staff" "select public.kiki_rewards_reverse_sale('RWTEST-D','Fixture refund');" >/dev/null
assert_eq "$(admin "select public.kiki_rewards_has_redemption_hold('$member_id')")" f "review hold clears when used receipt refunded"
echo 'ALL CONCURRENT POSTGRES TESTS PASSED'
