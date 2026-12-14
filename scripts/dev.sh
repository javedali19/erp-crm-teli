#!/usr/bin/env bash
set -e

TARGET="${1:-core}"
echo "================================================="
echo "Starting NEXUS Platform ($TARGET)"
echo "================================================="

if command -v docker &> /dev/null; then
    echo "[1/2] Starting Local PostgreSQL, Redis & Pub/Sub Emulator..."
    docker-compose up -d
else
    echo "[1/2] Docker not detected; skipping container startup."
fi

echo "[2/2] Launching Next.js App(s)..."
case "$TARGET" in
    core) npm run dev:core ;;
    erp)  npm run dev:erp ;;
    crm)  npm run dev:crm ;;
    teli) npm run dev:teli ;;
    all)
        npm run dev:core &
        npm run dev:erp &
        npm run dev:crm &
        npm run dev:teli &
        wait
        ;;
    *)
        echo "Usage: $0 [core|erp|crm|teli|all]"
        exit 1
        ;;
esac
