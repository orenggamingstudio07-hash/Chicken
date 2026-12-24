# Chicken Road — Operator Integration (B2B Seamless Wallet)

Self-contained inside `D:\Projects\Rummy\Chicken`, using the **exact same B2B seamless-wallet protocol** as your Rummy platform so the same operator can integrate both games with zero code changes on their side.

Currency: **INR (`₹`)**, amounts formatted with 2 decimals (e.g. `"100.00"`).

---

## 1. Request Signing (both directions)

| Header | Value |
|---|---|
| `X-Rummy-Operator` | Operator ID (e.g. `acme`) |
| `X-Rummy-Timestamp` | Unix timestamp in seconds (±5 min replay protection) |
| `X-Rummy-Signature` | Lowercase `hex(HMAC_SHA256(secret, timestamp + "." + rawBody))` |

---

## 2. Admin Onboarding (`X-Admin-Key` header)

Configure `CHICKEN_ADMIN_KEY` in environment (default local dev: `dev-admin-key`).

| Endpoint | Purpose |
|---|---|
| `POST /api/admin/operators` | Create operator (`id`, `name`, `walletUrl`, `cashierUrl`) → returns `secret` once |
| `GET /api/admin/operators` | List operators (secrets never exposed) |
| `PATCH /api/admin/operators/{id}` | Update `name`, `walletUrl`, `cashierUrl`, `enabled` |
| `POST /api/admin/operators/{id}/rotate-secret` | Rotate HMAC secret immediately |

---

## 3. Player Launch Flow

1. **Operator → Chicken Road (`POST /api/operator/launch`, signed):**
   ```json
   { "playerId": "user-12345", "displayName": "Ravi" }
   ```
   Returns:
   ```json
   { "launchUrl": "https://chicken.example.com/?launch=<one-time-code>", "expiresInSeconds": 120 }
   ```
2. **Browser boots with `?launch=<code>`**, calls `POST /api/operator/session` `{ "code": "..." }`, receives a signed **12-hour Bearer session token**, opaque player ID (`P_...`), authoritative `balance`, and `cashierUrl`.
3. Every game API call sends `Authorization: Bearer <token>`.

---

## 4. Seamless Wallet Calls (Chicken Road → Operator)

POST to `{walletUrl}/{balance|debit|credit|rollback}` with HMAC headers:

- **Bet start (`debit`):** `transactionId: "BET_<roundId>"`, `type: "GAME_ENTRY_STAKE"`
  - Timeout / 5xx uncertain → retried once; if still uncertain, automatically queued for **`rollback`** in `OperatorWalletOutbox`.
- **Cash Out / Golden Egg (`credit`):** `transactionId: "WIN_<roundId>"`, `type: "GAME_WIN"`
  - Any failure → queued in **`OperatorWalletOutbox`** with exponential backoff (up to 10 min) reusing the exact same `transactionId` so **no win is ever dropped**.
- **Rollback (`rollback`):** Must undo debit if applied, or tombstone the ID if never seen so late debits are rejected (`REJECTED`).

---

## 5. Production Environment Variables

```text
CHICKEN_ALLOW_DEMO=false
CHICKEN_MOCK_OPERATOR_ENABLED=false
CHICKEN_ADMIN_KEY=<strong-random-key>
CHICKEN_SESSION_SECRET=<min-16-char-random-secret>
CHICKEN_GAME_URL=https://chicken.example.com
CHICKEN_WALLET_TIMEOUT_MS=5000
```

## 6. Local Testing with Built-in Mock Operator

By default locally, `CHICKEN_MOCK_OPERATOR_ENABLED=true`:
1. Start backend: `cd D:\Projects\Rummy\Chicken\backend && .\mvnw.cmd -o spring-boot:run`
2. Start frontend: `cd D:\Projects\Rummy\Chicken\frontend && pnpm run dev`
3. Open **`http://localhost:8082/mock-operator/`** → launch as any test player (₹10,000 test balance)
4. Click the green **`+`** button next to your balance inside the game to open the mock Cashier & live transaction ledger!
