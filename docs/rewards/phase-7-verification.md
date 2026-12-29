# Phase 7 — isolated PostgreSQL verification, 2026-12-29

Tested the exact migration commit `e32ba2ec1bbc44f8f8696a29dddbadf1456132dc` on a fresh **PostgreSQL 18.7** in a non-persistent temporary Vercel sandbox (1 vCPU, local Unix socket, no exposed DB port). The environment contained no production connection, credential, data or real payment. The auth schema was a deliberately minimal test double for Supabase `auth.users`, `auth.uid()`, anon and authenticated roles; full Supabase Auth/PostgREST integration is not tested.

## Results

- Applied phases 1, 2, 3, 4 and 7 in sequence with `ON_ERROR_STOP=1`: all five succeeded.
- Existing `phase-7-smoke.sql`: passed and rolled back. Disabled policy and new RPC permissions, exact allocations, reservation idempotency, owner isolation, staff gift verification, confirm/refund, source reversal and expiration checks.
- `phase-7-concurrency.sh`: **27 PASS checks**. Actual PostgreSQL sessions tested same/different keys, confirmation retry and confirmation-versus-funding-refund race. Confirmation won the observed race; the refund still succeeded, the used reward was held for review, available units stayed correct, and refunding the redeemed receipt cleared the hold. Verified actual authenticated/anon role denial and ordinary member nonstaff denial.
- `phase-7-money-expiry.sh`: **17 PASS checks**. $500 Classic purchase earned 25 points; a $35 eligible subtotal, $3 reward, and $32 net verified receipt succeeded; below minimum, stacking and inconsistent receipts rejected. Exact Black award on $32 was 16,000 units; refund restored 150,000 units and removed the net-paid award. A reservation with near-expiry supporting points expired at the actual clock deadline; those expired points did not return.
- All 44 shell assertions passed, plus five migration applications and the sequential smoke suite. This is separate from 25 previously passing JavaScript model/unit tests.
- Before shutdown, verified `redemption_enabled=false`, `tiered_enabled=false`, `purchase_history_enabled=false` and authenticated execute on reserve RPC false. Stopped PostgreSQL, then stopped non-persistent sandbox; no database retained.

## Reproduce

Use a **fresh disposable local cluster** (not a live Supabase project), with Unix socket only and PostgreSQL client/tools. Set `PGHOST` to its absolute socket directory, `PGPORT` and `PGDATABASE` to the scratch instance; ensure there are no production credentials. Run the following from `docs/rewards`:
```sh
psql -X -v ON_ERROR_STOP=1 -f phase-7-test-auth-fixture.sql
for f in phase-1.sql phase-2-purchases.sql phase-3-reviews.sql phase-4-tiers.sql phase-7-redemptions.sql; do
  psql -X -v ON_ERROR_STOP=1 -f "$f" || exit 1
done
psql -X -v ON_ERROR_STOP=1 -f phase-7-smoke.sql
KIKI_REWARDS_ISOLATED_TEST=1 bash phase-7-concurrency.sh
KIKI_REWARDS_ISOLATED_TEST=1 bash phase-7-money-expiry.sh
```
The two shell tests use committed fictitious records to permit real multi-session tests. They require local socket + explicit fixture flag; the first requires zero members, the second checks expected first-fixture counts. They restore disabled policy and revoke temporary grants on exit. Discard cluster completely after run. They must **never** be executed on a shared or production DB, even if empty.

## Remaining before activation

- Validate deployed Supabase Auth/PostgREST/RLS behavior in a dedicated test instance (not only the minimal auth double), JWT claims and grants.
- Test reverse-first interleaving deterministically, failed payment/checkout and duplicate receipts for different codes at integration boundary. Production payment and inventory systems were not attached.
- Approve the proposed rulebook, margin thresholds, gift inventory, 30-minute lifetime, reconciliation of a used reward funded by a reversed sale and staff workflow.
- Integrate a trusted server checkout or verified POS path with atomic payment/reservation semantics, customer redemption UI and narrow grants. Feature remains disabled. No production deployment or database migration was performed.
