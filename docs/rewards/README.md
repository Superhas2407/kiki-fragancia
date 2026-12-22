# Kiki Rewards — phase 1 (not activated)
This is a staged implementation, not a deployed business policy. The database script is deliberately outside automatic migrations. Do not apply against production until the store owner confirms rules and a separate database has passed the security and transactional tests.

* Customer opt-in, server-created membership code, own balance/history only.
* Staff are explicitly provisioned by authenticated UUID in a private server-owned table. No customer metadata or frontend routing grants authority.
* Staff must manually verify that a receipt is paid in the existing point of sale or web-order workflow and that the membership belongs to the buyer. No automated POS or order integration is claimed.
* Each canonical receipt may be recorded once; the original award is preserved. Complete refund/cancellation reverses the original points, retaining the record. Partial refunds and redemption are not implemented.
* Policy is initially disabled, without a rate. Proposed calculation after approval: floor(verified USD-equivalent cents * integer points per USD / 100). No monetary redemption value.
* Do not configure staff from email guesses. Provision real IDs only after confirming the correct account, and test a regular customer cannot invoke write RPCs.
* Existing Kiki Desk routing only verifies sign-in; separate access control for its existing modules is not repaired by this feature. Rewards RPCs independently enforce private allowlist authorization. Audit existing admin write paths before any production release.

## Before enabling
1. Review source and configure a separate test Supabase project.
2. Apply phase-1.sql to that project only, with the normal database migration owner.
3. Verify anon calls fail, ordinary customers cannot query any tables or write sales, customers see only their own history, and trusted staff can register one payment and reverse it. Verify concurrency and duplicate receipts, bounds, and account deletion.
4. Confirm points rate, eligible purchase amounts (discount/promotions, returns, taxes, payment currency), and commercial terms with store owner. Confirm integration workflow with actual POS / order source. No automatic credit from cart, favorites, or client metadata.
5. Prepare audit/permissions, data retention and membership terms before rollout. Configure policy via authorized migration only after approval.
