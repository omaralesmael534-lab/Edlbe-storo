#!/usr/bin/env bash
set -euo pipefail

echo "Generating Prisma Client..."
npx prisma generate

echo "Building Next.js application..."
npm run build
