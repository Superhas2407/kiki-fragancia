# Phase 7 — staged redemption transaction protocol

This is an experimental SQL migration, not an applied database migration. The previous customer/Desk UI remains a simulator. The catalog uses the proposed minimums and cap from phase 6; approval is required before any real use.

## Proposed lifecycle

1. Authenticated, opted-in member requests a reward with a UUID idempotency key. Server validates its catalog, locks the member, checks whole points and allocates exact integer units (6000 per point) from the earliest-expiring unexpired sales. A random, unique KFR code identifies a 30-minute reservation, shortened if a supporting award expires earlier. One open reservation per member. Retrying the same key returns exactly the existing reservation.
2. Owner may cancel. Expired reservations stop reducing balance even without a scheduled cleanup job. Expired/cancelled codes cannot be confirmed.
3. Authorized staff confirms against a paid, verified receipt for that exact member; the receipt must be registered after reservation, not reversed, and unique per redeemed purchase. Entire eligible subtotal must match net amount actually paid plus the discount, with proposed minimum and 10% cap; staff must verify no stacking and gift availability. This is a staged ledger operation, not an actual payment or checkout discount.
4. Full refund of the redeemed receipt restores only still-valid original awards. Reversal of a funding award cancels pending reservations. If a funding award already paid for a consumed reward is reversed, do not block the real refund: preserve history and put future redemption on review hold, with no silent charge, negative balance, or arbitrary recovery. Owner must approve a manual reconciliation policy before activation. Balance continues to reflect valid unreserved awards; history and hold are separate.
5. The status RPC now computes available, unreserved units. While disabled (default), no new real canje is possible. New RPCs have **no client grants**. If the flag is enabled in isolated testing, existing UI fails closed on redemptionEnabled=true until a verified frontend integration is delivered.

## Deployment guardrails

- Apply phases 1–4 and 7 only in isolated Supabase. No production SQL executed; no new RPC grants, no checkout hook, no code issuance, no gift allocation.
- Before testing, verify auth users and role setup; run phase-7-smoke.sql as test administrator and confirm ROLLBACK. It uses fictitious auth users, test receipts and test policy values. It tests sequential flow, not concurrency. Actual PostgreSQL/Supabase execution is required; JavaScript model tests are not database verification.
- Use two separate sessions to test concurrent reserve requests and same/different keys, confirmation/reversal races, receipt reuse with another code, member isolation, expiration at the exact boundary, partial/expired awards, consumed-source reversal review hold and UI behavior. Verify direct table and RPC denials with anon/authenticated.
- Confirm proposed purchase minimums, no stacking, 10% cap, 30-minute lifetime, one open reservation, gift stock and refund/reconciliation rules. The staff confirmation presently trusts a separately verified whole eligible purchase subtotal and explicit stock confirmation; real stock reservation and POS/checkout integration must be added before release. No mixed-cart or automatic gift inventory support yet.
- Stage approved frontend integration and a trusted server checkout/payment path; grant narrowly reviewed RPCs only then, verify security and update role permissions deliberately. Keep redemption_enabled false until owner authorizes activation.

## Isolated execution result (2026-12-29)
PostgreSQL 18.7 executed phases 1–4 and 7, the sequential smoke suite, 27 concurrent/role assertions and 17 monetary/expiry assertions successfully. See [phase-7-verification.md](phase-7-verification.md) and its reproducible test scripts. Full Supabase Auth/PostgREST, checkout, gift inventory and production activation remain pending. Sandbox stopped and disabled flags/grants confirmed.
