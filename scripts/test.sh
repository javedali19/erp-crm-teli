#!/usr/bin/env bash
set -e

echo "================================================="
echo "Running NEXUS Platform Test Suite (Core, ERP, CRM, TELI)"
echo "================================================="

echo "[1/3] Type-checking Shared API Contracts..."
if [ -d "core/contracts/node_modules" ]; then
    (cd core/contracts && npx tsc --noEmit)
fi

echo "[2/3] Validating Next.js Frontends (Core, ERP, CRM, TELI)..."
for app in core/frontend erp/frontend crm/frontend teli/frontend; do
    echo " -> Building $app..."
    (cd "$app" && npm run build)
done

echo "[3/3] Testing Rust Workspace (core, erp, crm, teli)..."
if command -v cargo &> /dev/null; then
    cargo test --workspace
else
    echo "Cargo CLI not installed; skipped Rust tests."
fi

echo "All Platform Tests Completed Successfully!"
