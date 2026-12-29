# Verified purchase history — rollout

Do not apply automatically or deploy to production. Use a separate Supabase test project. Apply phase-1.sql then phase-2-purchases.sql with both features disabled. Assign staff by verified Auth UUID only. Test two different customer accounts, anonymous, unauthorized and authorized staff; verify direct table access denied, per-customer history, duplicate and conflicting receipt rejection, rewards opt-in independent from purchase history, reversal, pagination, and failure atomicity. Run a real staff-assisted receipt pilot before activation.

Web checkout currently opens a WhatsApp inquiry; that is not proof of payment. Staff confirms a real unique receipt, actual products and quantity, and equivalent USD paid independently before writing. Product lines are staff-attested snapshots, not an inventory/POS integration. No historical purchases automatically imported. Existing receipt-only records may not have item details. No partial refunds supported; full reversal only. No automatic repurchase or collection additions. A customer may add a purchased item by choice. Collection metadata writes are serialized in the same browser but not fully transactional across devices.

Keep rewards values, redemptions and production activation out of scope. Purchase history can be enabled independently once security and operations are validated.
