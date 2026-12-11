# Deployment Guide — edlbe-store

## 1. Prerequisites
- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- Reverse Proxy with HTTPS (Nginx / Caddy / Cloudflare)

## 2. Environment Setup
Copy `.env.example` to `.env` and generate strong cryptographic secrets:
```bash
openssl rand -hex 32 # Use for JWT_SECRET and ENCRYPTION_KEY_HEX
```

Set read-only blockchain explorer keys for automatic on-chain verification:
- `TRONGRID_API_KEY` (TRC20 USDT)
- `ETHERSCAN_API_KEY` (ERC20)
- `BSCSCAN_API_KEY` (BEP20)
- `POLYGONSCAN_API_KEY` (Polygon)
- `SOLANA_RPC_URL` (Solana SPL)

## 3. Database Migration & Seed
```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

## 4. Running in Production
```bash
npm run build
npm run start
# In a separate process / container:
npm run worker:blockchain
```
Or use `docker compose up -d --build`.
