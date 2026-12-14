-- Migration 0048: Modular Ecosystem Schemas, Module Registry, Central SSO & Integration Bus
-- Ensures strict database ownership boundaries while preserving all business records
-- even when a module (ERP, CRM, or TELI) is disabled or removed from deployment.

CREATE SCHEMA IF NOT EXISTS erp_core;
CREATE SCHEMA IF NOT EXISTS crm_core;
CREATE SCHEMA IF NOT EXISTS teli_core;
CREATE SCHEMA IF NOT EXISTS auth_core;
CREATE SCHEMA IF NOT EXISTS registry_core;

-- 1. Persistent Module Registry & Service Discovery
CREATE TABLE IF NOT EXISTS registry_core.module_registry (
    module_id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    version VARCHAR(32) NOT NULL,
    base_url TEXT NOT NULL,
    health_endpoint VARCHAR(120) NOT NULL DEFAULT '/api/health',
    manifest_endpoint VARCHAR(120) NOT NULL DEFAULT '/api/manifest',
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    dependencies JSONB NOT NULL DEFAULT '[]'::jsonb,
    capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
    manifest_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_heartbeat_at TIMESTAMPTZ NULL,
    last_sync_at TIMESTAMPTZ NULL,
    last_error TEXT NULL,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Central Platform Users & Explicit Per-Module Permissions
-- INVARIANT: ERP access never implicitly grants CRM or TELI access.
CREATE TABLE IF NOT EXISTS auth_core.platform_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(64) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_core.user_platform_assignments (
    user_id UUID NOT NULL REFERENCES auth_core.platform_users(id) ON DELETE CASCADE,
    platform_id VARCHAR(32) NOT NULL,
    granted_by UUID NULL,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, platform_id)
);

CREATE TABLE IF NOT EXISTS auth_core.auth_sessions (
    jti UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth_core.platform_users(id) ON DELETE CASCADE,
    refresh_token_hash TEXT NOT NULL,
    allowed_platforms JSONB NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS auth_core.revoked_tokens (
    jti UUID PRIMARY KEY,
    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reason VARCHAR(255) NULL
);

-- 3. Cross-Platform Integration Event Bus, Idempotency & Dead-Letter Queue
CREATE TABLE IF NOT EXISTS registry_core.integration_event_bus (
    event_id UUID PRIMARY KEY,
    idempotency_key VARCHAR(255) NOT NULL UNIQUE,
    event_type VARCHAR(120) NOT NULL,
    source_module VARCHAR(32) NOT NULL,
    target_modules JSONB NOT NULL,
    organization_id UUID NOT NULL,
    correlation_id UUID NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS registry_core.integration_dead_letter_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    target_module VARCHAR(32) NOT NULL,
    event_envelope JSONB NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 1,
    last_error TEXT NOT NULL,
    failed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    replayed_at TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS registry_core.integration_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    idempotency_key VARCHAR(255) NOT NULL,
    event_type VARCHAR(120) NOT NULL,
    source_module VARCHAR(32) NOT NULL,
    target_module VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 1,
    http_status INTEGER NULL,
    error_message TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS registry_core.cross_platform_sync_state (
    module_id VARCHAR(32) PRIMARY KEY,
    last_reconciled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reconciled_count INTEGER NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_integration_logs_target_created
    ON registry_core.integration_logs(target_module, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dlq_target_replayed
    ON registry_core.integration_dead_letter_queue(target_module, replayed_at);
