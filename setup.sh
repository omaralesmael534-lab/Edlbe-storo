#!/usr/bin/env bash
set -euo pipefail

echo "=== edlbe-store Automated Setup ==="
if [ ! -f .env ]; then
  cp .env.example .env
  JWT=$(openssl rand -hex 32)
  ENC=$(openssl rand -hex 32)
  sed -i.bak "s|replace-with-64-char-random-hex-secret|$JWT|g" .env
  sed -i.bak "s|0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef|$ENC|g" .env
  rm -f .env.bak
  echo "Generated .env with fresh JWT_SECRET and ENCRYPTION_KEY_HEX."
fi

npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm test
echo "Setup complete! Run: npm run build && npm run start"
