# Kiki Rewards: tiers (staged)
The owner approved the tier rates and reward thresholds. This release implements the earning ledger and account display, not redemption or bonuses.

| Tier | Verified spend, last 12 months | USD per point |
| --- | ---: | ---: |
| Classic | 0 | 20 |
| Gold | 150 | 15 |
| Black | 400 | 12 |
| Privé | 750 | 10 |

- The tier before a verified sale determines its earning rate; the sale may qualify the member for the next level. No retroactive multiplier.
- 6,000 integer units equal one point. Each cent contributes 3, 4, 5 or 6 units respectively. Sum individual unexpired, non-reversed awards before flooring; no float or lost fractions.
- Qualification uses all staff-verified, non-reversed purchases recorded during the preceding 12 months; historical sales are not imported. No points are awarded before opt-in/activation. Each award expires after 12 months. Reversal preserves receipt and original award but removes it from balance and qualification.
- No redemption, birthday/referral bonus, gift inventory, promotional exclusions, or checkout credit yet. Discounts are proposals; minimum spends, margin rules and gift availability are pending final approval. Staff enters the actual paid equivalent, not quoted list price. No automatic POS/payment verification.
- Phase 4 is designed for the previously disabled system. It refuses old configured rates or earned points. Apply phases 1–4 only in an isolated test project first. No production DB writes or activation in this release.

## Required integration verification
1. Verify anonymous/nonstaff direct table and RPC writes are denied, user A cannot access B, and staff privileges are separately assigned by verified UUID.
2. In a test DB only, enable purchase history and tiered policy after provisioning fictitious staff/members. Check qualification at $149.99, $150, $399.99, $400, $749.99, $750. A crossing purchase earns at the previous tier.
3. Check $9 + $11 at Classic yields exactly one point; partial units survive history, reload and subsequent awards. Verify identical concurrent receipt retries are idempotent, conflicting receipt fails, and concurrent separate receipts for same member serialize tier calculation.
4. Full reversal removes original units (including fractions), decreases qualifying spend and may lower tiers. Test twice-reversed and expired awards, rolling cutoff, and successful purchase history and verified review behavior.
5. Verify disabled/missing RPC state, live member balance and tier UI, customer and staff display on desktop/mobile. Test DB and commercial activation must be separately authorized. No redemptions until a dedicated transactional implementation and payment integration is validated.
