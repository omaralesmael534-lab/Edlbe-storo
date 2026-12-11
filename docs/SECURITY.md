# Security Architecture — edlbe-store

1. **Zero Private Keys on Server**: Crypto deposit addresses (`CryptoWalletAddress`) store ONLY public deposit addresses. The blockchain watcher (`src/server/payments/blockchain-watcher.ts`) uses read-only RPC/Explorer endpoints and has zero withdrawal capability.
2. **Payment-Before-Fulfillment Invariant**: `triggerOrderFulfillment()` strictly verifies `paymentStatus === PAID || OVERPAID` before dispatching any supplier API call.
3. **Idempotency & Double-Spend Prevention**:
   - Orders require a unique `idempotencyKey`.
   - Crypto transactions enforce a `@unique` constraint on `txId` across all orders.
   - Fulfillment uses an atomic state transition (`PENDING/QUEUED/FAILED -> PROCESSING`).
   - Internal wallet debits use conditional atomic `updateMany({ balanceUsd: { gte: amount } })` inside PostgreSQL transactions.
4. **Encryption at Rest**: Supplier API keys, webhook secrets, 2FA TOTP secrets, and digital card PINs are encrypted with **AES-256-GCM** (`src/lib/crypto/encryption.ts`).
5. **Webhook Protection**: Incoming supplier webhooks require `x-webhook-signature` (HMAC-SHA256) and `x-webhook-timestamp` within replay tolerance (`verifyHmacWebhook`).
6. **RBAC & Admin 2FA**: Staff permissions are enforced server-side (`CUSTOMER`, `SUPPORT`, `FINANCE`, `ADMIN`, `SUPER_ADMIN`) with TOTP 2FA support and `AuditLog` tracking.
