# Chicken Road (Dungeon Crossing)

Single-player, server-authoritative **Chicken Road** game built with:

- **Backend:** Java 21 + Spring Boot 3.3.3 (`backend/`, port `8082`)
- **Frontend:** React 19 + TypeScript + Vite + Zustand (`frontend/`, port `5174`)
- **Fairness:** Provably fair `HMAC-SHA256(serverSeed, clientSeed:nonce:laneIndex)` with SHA-256 commitment and zero-knowledge trap masking during active rounds
- **Math:** Exact `BigDecimal` multipliers floored to 2 decimals so expected value never exceeds **98% RTP** across all 4 difficulties (`Easy`, `Medium`, `Hard`, `Hardcore`)

## Quick Start

### 1. Start Spring Boot backend
```powershell
cd D:\Projects\Rummy\Chicken\backend
.\mvnw.cmd -o spring-boot:run
```
Backend runs at `http://localhost:8082` (health: `GET /api/health`, config: `GET /api/config`).

### 2. Start React frontend
```powershell
cd D:\Projects\Rummy\Chicken\frontend
pnpm run dev
```
Open `http://localhost:5174`. Vite proxies `/api/*` directly to `http://localhost:8082`.

### Tests & Builds
```powershell
# Backend unit & API tests
cd D:\Projects\Rummy\Chicken\backend
.\mvnw.cmd -o test

# Frontend TypeScript check + production build
cd D:\Projects\Rummy\Chicken\frontend
pnpm run build
```

## API Endpoints
- `GET  /api/health`
- `GET  /api/config`
- `GET  /api/state` (header `X-Player-Id`)
- `POST /api/round/start` `{ betAmount, difficulty }`
- `POST /api/round/step` `{ roundId }`
- `POST /api/round/cashout` `{ roundId }`
- `POST /api/fairness/client-seed` `{ clientSeed }`
- `POST /api/fairness/rotate`
- `POST /api/fairness/verify` `{ serverSeed, clientSeed, nonce, difficulty }`
- `POST /api/wallet/reset-demo`

## Production Wallet Integration
The demo uses `InMemoryWalletAdapter`. To connect your existing Rummy seamless operator wallet / MongoDB ledger, implement `com.chickenroad.wallet.WalletAdapter`.
