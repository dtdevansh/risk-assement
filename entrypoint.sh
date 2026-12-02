#!/usr/bin/env bash
set -euo pipefail

mkdir -p /app/storage
chown -R node:node /app/storage

: "${DATABASE_URL:=file:/app/storage/dev.db}"
export DATABASE_URL

echo "Applying Prisma migrations..."
gosu node npx prisma migrate deploy

if [[ "${AUTO_SEED:-true}" == "true" ]]; then
  if [[ -n "${ADMIN_EMAIL:-}" && -n "${ADMIN_PASSWORD:-}" ]]; then
    echo "Running idempotent database seed..."
    gosu node npm run db:seed
  else
    echo "Skipping auto-seed: ADMIN_EMAIL or ADMIN_PASSWORD not set."
  fi
fi

echo "Starting Next.js on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec gosu node node /app/server.js
