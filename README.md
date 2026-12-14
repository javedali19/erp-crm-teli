# NEXUS — Modular Enterprise ERP + CRM + TELI Ecosystem

An enterprise, multi-tenant software ecosystem providing **four independently buildable, deployable, and operable platforms** that automatically synchronize through a resilient **Central Integration Layer**:

1. **ERP Standalone Platform** (`erp/frontend` `:3001`, `erp/backend/erp-api` `:8081`)
2. **CRM Standalone Platform** (`crm/frontend` `:3002`, `crm/backend/crm-api` `:8082`)
3. **TELI Standalone Platform** (`teli/frontend` `:3003`, `teli/backend/teli-api` `:8083`)
4. **Unified Platform & Super Admin Control Center** (`core/frontend` `:3000`, `core/backend/crates/core-api` `:8080`, `platform-worker` `:8084`)

---

## 1. Repository Structure

```text
NEXUS/
├── Cargo.toml                         # Unified Rust workspace (16 crates across core, erp, crm, teli)
├── package.json                       # npm workspaces & scripts for all 4 platforms
├── docker-compose.yml                 # Local Postgres 15, Redis 7, Pub/Sub emulator, Jaeger
├── .env.example                       # Configurable domain URLs, secrets & regional flags
│
├── core/
│   ├── contracts/                     # @platform/contracts (module, auth, integration, event schemas)
│   ├── platform-engine/               # @nexus/platform-engine (SSO/JWT, Module Registry, Event Bus, Circuit Breakers, Store)
│   ├── shared-web/                    # @nexus/shared-web (AppShell, Sidebar, LoginScreen, UI Kit)
│   ├── frontend/                      # Unified Platform (:3000) + /super-admin + /api/gateway + /api/registry + /api/events
│   ├── backend/                       # Rust common, db, events, worker, core-domain, core-integrations, core-api
│   ├── database/                      # 48 PostgreSQL migrations (0001–0048), schema.sql, supabase_master_schema.sql, MODULES.md
│   └── infrastructure/                # Terraform GCP infrastructure modules
│
├── erp/
│   ├── frontend/                      # Independent ERP Web & API (:3001) + Dockerfile
│   └── backend/                       # erp-domain, erp-integrations, erp-api (:8081)
│
├── crm/
│   ├── frontend/                      # Independent CRM Web & API (:3002) + Dockerfile
│   └── backend/                       # crm-domain, crm-integrations, crm-api (:8082)
│
├── teli/
│   ├── frontend/                      # Independent TELI Web & API (:3003) + Dockerfile
│   └── backend/                       # teli-domain, teli-integrations, teli-api (:8083)
│
├── tests/                             # ecosystem.test.mjs (16-scenario live HTTP integration suite)
├── scripts/                           # dev.ps1/.sh, test.ps1/.sh, DB & Supabase utilities
└── docs/                              # ADRs (0001–0006), API/DB inventories, removal audits
```

---

## 2. Running Locally

### Prerequisites
- **Node.js**: v20+ (`v24.x` tested) & `npm`
- **Rust (optional for local Rust compilation)**: `cargo` / `rustc` 1.80+
- **Docker (optional for local Postgres/Redis/PubSub/Jaeger)**: Docker Desktop

### Install Dependencies & Build All 4 Platforms
```bash
npm install
npm run build
```

### Run Platforms Independently (or All Together)
```bash
# 1. Unified Platform + Super Admin Control Center (:3000)
npm run dev:core

# 2. ERP Standalone Platform (:3001)
npm run dev:erp

# 3. CRM Standalone Platform (:3002)
npm run dev:crm

# 4. TELI Standalone Platform (:3003)
npm run dev:teli

# Or start all 4 simultaneously on Windows:
.\scripts\dev.ps1 -Target all
```

### Run Rust Backend Services (when Cargo/Docker is available)
```bash
cargo run -p platform-core-api   # :8080
cargo run -p platform-erp-api    # :8081
cargo run -p platform-crm-api    # :8082
cargo run -p platform-teli-api   # :8083
cargo run -p platform-worker     # :8084
```

---

## 3. Automated Verification Suites

```bash
npm run build
npm test          # 16-scenario modular ecosystem, removal & reconciliation suite
npm run test:logins  # 10-criteria isolated ERP / CRM / TELI login acceptance suite
```

1. **`tests/ecosystem.test.mjs`** boots live isolated production servers for `core/frontend`, `erp/frontend`, `crm/frontend`, and `teli/frontend` and executes all **16 scenarios**:
   - Full ERP ↔ CRM ↔ TELI synchronization (`TEST 1`)
   - Safe removal & data preservation for ERP (`TEST 2`), CRM (`TEST 3`), and TELI (`TEST 4`)
   - 14-step restoration, DLQ replay & missed-data reconciliation for ERP (`TEST 5`), CRM (`TEST 6`), and TELI (`TEST 7`)
   - Unified / Central Integration unavailability & local outbox recovery (`TEST 8`, `TEST 9`)
   - Circuit breaker isolation (`TEST 10`), simulated DB outage recovery (`TEST 11`), RBAC/module authorization (`TEST 12`), idempotent deduplication (`TEST 13`), restart persistence (`TEST 14`), independent builds (`TEST 15`), and independent upgrades (`TEST 16`).
2. **`tests/separate_logins.test.mjs`** verifies **three completely independent login platforms**:
   - Opening ERP (`:3001`), CRM (`:3002`), or TELI (`:3003`) displays only that platform's branded `/login` portal via Edge middleware (`nexus_erp_session`, `nexus_crm_session`, `nexus_teli_session`).
   - Enforces per-platform RBAC, user provisioning (`/api/{erp,crm,teli}/users`), password recovery (`/api/auth/reset-password`), cross-platform token rejection, isolated logout vs `?ssoLogout=true`, optional Unified SSO exchange (`/api/auth/sso/exchange`), autonomous uptime with peers offline, and cross-platform central integration.

---

## 4. Security, Isolated Logins, Optional SSO & Dynamic Module Lifecycle

- **Three Dedicated Login Portals (No Shared Module-Selection Tab Screen)**:
  - **ERP Login (`:3001/login`)**: Username `erp11` / Password `7788` (also `erp.controller@nexus.internal`, `erp.admin@nexus.internal`) — **ERP only**
  - **CRM Login (`:3002/login`)**: Username `crm11` / Password `7788` (also `crm.manager@nexus.internal`, `crm.agent@nexus.internal`) — **CRM only**
  - **TELI Login (`:3003/login`)**: Username `teli11` / Password `7788` (also `teli.supervisor@nexus.internal`, `teli.ops@nexus.internal`) — **TELI only**
  - **Multi-Platform & Super Admin**: `superadmin@nexus.internal` (`super_admin`), `manager@nexus.internal` (`manager`, denied global Super Admin controls). Enterprise demo password configured via `NEXUS_DEFAULT_PASSWORD` or `NexusPass#2026`.
- **Session Isolation vs Optional SSO**:
  - Signing in on a standalone platform sets its own cookie (`nexus_erp_session`, `nexus_crm_session`, `nexus_teli_session`) and `issuedForPlatform` JWT claim so an ERP token cannot access CRM/TELI.
  - Logging out revokes only the active platform session unless `?ssoLogout=true` ("Central SSO Sign Out (All)") is invoked.
  - Authorized multi-platform users can optionally navigate via Unified (`:3000`) SSO exchange (`POST /api/auth/sso/exchange`).
- **Module Removal & Restoration**:
  - Super Admin can disable, health-check, or run the 14-step `Reconnect & Reconcile` pipeline via `/super-admin` (`core/frontend`) or `POST /api/registry/modules/{id}/{disable,enable,reconnect}`.
  - Disabling/removing a module preserves all database files and tables (`core/database/migrations/0048_modular_ecosystem_registry.sql`).
- **Database & RLS**:
  - Every module owns its own schema namespace (`erp_core`, `crm_core`, `teli_core`, `auth_core`, `registry_core`).
  - Cross-module communication flows exclusively through documented REST APIs (`/api/gateway/*`, `/api/*/events/receive`) authenticated via HMAC-SHA256 service signatures (`X-Service-Signature`).
