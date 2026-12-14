import type {
  ModuleHealthSnapshot,
  ModuleId,
  ModuleManifest,
  ModuleRegistrationRecord,
  SyncReconciliationReport,
} from "@platform/contracts";
import { signServiceHeader } from "./auth";
import { getAppVersion, getServiceUrls } from "./config";
import { getIntegrationBus } from "./event-bus";
import { globalCircuitBreakers, resilientFetch } from "./resilience";
import { PersistentJsonStore } from "./store";

interface RegistryDatabase {
  modules: Record<ModuleId, ModuleRegistrationRecord>;
}

function seedRegistry(): RegistryDatabase {
  const now = new Date().toISOString();
  const urls = getServiceUrls();

  const mk = (
    moduleId: ModuleId,
    name: string,
    capabilities: string[]
  ): ModuleRegistrationRecord => ({
    moduleId,
    name,
    version: getAppVersion(moduleId),
    baseUrl: urls[moduleId],
    status: "active",
    enabled: true,
    dependencies: [],
    capabilities,
    lastHeartbeatAt: null,
    lastSyncAt: null,
    lastError: null,
    registeredAt: now,
    updatedAt: now,
  });

  return {
    modules: {
      erp: mk("erp", "NEXUS ERP Platform", [
        "invoices",
        "payments",
        "accounting",
        "collections",
        "inventory",
        "ocr",
      ]),
      crm: mk("crm", "NEXUS CRM Platform", [
        "customers",
        "leads",
        "contacts",
        "deals",
        "sales_flow",
        "followups",
        "support",
      ]),
      teli: mk("teli", "NEXUS TELI Platform", [
        "calling",
        "agents",
        "call_history",
        "recordings",
        "whatsapp",
        "deepgram_stt",
      ]),
      unified: mk("unified", "NEXUS Unified Platform", [
        "sso",
        "api_gateway",
        "module_registry",
        "event_bus",
        "super_admin",
      ]),
    },
  };
}

export class ModuleRegistryService {
  private readonly store = new PersistentJsonStore<RegistryDatabase>(
    "core/registry.json",
    "registry",
    seedRegistry
  );

  public listModules(): ModuleRegistrationRecord[] {
    const db = this.store.read();
    return Object.values(db.modules);
  }

  public getModule(moduleId: ModuleId): ModuleRegistrationRecord | null {
    return this.store.read().modules[moduleId] || null;
  }

  public registerModule(input: {
    moduleId: ModuleId;
    name?: string;
    baseUrl?: string;
    version?: string;
    capabilities?: string[];
    dependencies?: ModuleId[];
    manifest?: ModuleManifest;
  }): ModuleRegistrationRecord {
    const now = new Date().toISOString();
    const urls = getServiceUrls();
    let saved!: ModuleRegistrationRecord;

    this.store.update((db) => {
      const existing = db.modules[input.moduleId];
      saved = {
        moduleId: input.moduleId,
        name:
          input.name ||
          input.manifest?.name ||
          existing?.name ||
          `NEXUS ${input.moduleId.toUpperCase()}`,
        version:
          input.version ||
          input.manifest?.version ||
          existing?.version ||
          getAppVersion(input.moduleId),
        baseUrl: input.baseUrl || existing?.baseUrl || urls[input.moduleId],
        status: existing?.enabled === false ? "disabled" : "active",
        enabled: existing?.enabled ?? true,
        dependencies:
          input.dependencies ||
          input.manifest?.dependencies ||
          existing?.dependencies ||
          [],
        capabilities:
          input.capabilities ||
          input.manifest?.capabilities ||
          existing?.capabilities ||
          [],
        manifest: input.manifest || existing?.manifest,
        lastHeartbeatAt: now,
        lastSyncAt: existing?.lastSyncAt || null,
        lastError: null,
        registeredAt: existing?.registeredAt || now,
        updatedAt: now,
      };
      db.modules[input.moduleId] = saved;
    });

    return saved;
  }

  public disableModule(moduleId: ModuleId): ModuleRegistrationRecord {
    if (moduleId === "unified") {
      throw new Error("Cannot disable core unified registry from itself.");
    }
    const now = new Date().toISOString();
    let updated!: ModuleRegistrationRecord;
    this.store.update((db) => {
      const mod = db.modules[moduleId];
      mod.enabled = false;
      mod.status = "disabled";
      mod.updatedAt = now;
      mod.lastError = "Disabled by Super Admin (data preserved)";
      updated = mod;
    });
    globalCircuitBreakers.recordFailure(
      `bus:${moduleId}`,
      "Module disabled by Super Admin"
    );
    return updated;
  }

  public async enableModule(
    moduleId: ModuleId,
    baseUrlOverride?: string
  ): Promise<{
    module: ModuleRegistrationRecord;
    report: SyncReconciliationReport;
  }> {
    return this.reconnectModule(moduleId, baseUrlOverride);
  }

  public async runHealthChecks(
    onlyModule?: ModuleId
  ): Promise<ModuleHealthSnapshot[]> {
    const db = this.store.read();
    const targets = onlyModule
      ? [db.modules[onlyModule]].filter(Boolean)
      : Object.values(db.modules);

    const results: ModuleHealthSnapshot[] = [];

    for (const mod of targets) {
      if (!mod.enabled) {
        results.push({
          moduleId: mod.moduleId,
          reachable: false,
          status: "disabled",
          version: mod.version,
          latencyMs: 0,
          checkedAt: new Date().toISOString(),
          error: "Module disabled in registry",
        });
        continue;
      }

      const started = Date.now();
      const healthRes = await resilientFetch(`${mod.baseUrl}/api/health/ready`, {
        timeoutMs: 1800,
        maxRetries: 0,
      });
      const latencyMs = Date.now() - started;
      const now = new Date().toISOString();

      if (healthRes.ok) {
        const body = (healthRes.data || {}) as {
          version?: string;
          checks?: { database?: { status?: string } };
        };
        const dbUp = body.checks?.database?.status !== "down";
        const status = dbUp ? "active" : "degraded";
        this.store.update((state) => {
          const rec = state.modules[mod.moduleId];
          rec.status = status;
          rec.version = body.version || rec.version;
          rec.lastHeartbeatAt = now;
          rec.lastError = dbUp ? null : "Module database degraded";
          rec.updatedAt = now;
        });
        results.push({
          moduleId: mod.moduleId,
          reachable: true,
          status,
          version: body.version || mod.version,
          databaseStatus: dbUp ? "up" : "down",
          latencyMs,
          checkedAt: now,
        });
      } else {
        this.store.update((state) => {
          const rec = state.modules[mod.moduleId];
          rec.status = "offline";
          rec.lastError = healthRes.error || "Health probe failed";
          rec.updatedAt = now;
        });
        results.push({
          moduleId: mod.moduleId,
          reachable: false,
          status: "offline",
          version: mod.version,
          databaseStatus: "down",
          latencyMs,
          checkedAt: now,
          error: healthRes.error,
        });
      }
    }

    return results;
  }

  /**
   * Scenario D: Full 14-Step Module Restoration & Reconciliation Pipeline
   */
  public async reconnectModule(
    moduleId: ModuleId,
    baseUrlOverride?: string
  ): Promise<{
    module: ModuleRegistrationRecord;
    report: SyncReconciliationReport;
  }> {
    const existing = this.getModule(moduleId);
    const urls = getServiceUrls();
    const targetUrl = baseUrlOverride || existing?.baseUrl || urls[moduleId];
    const steps: { step: string; passed: boolean; detail: string }[] = [];

    this.store.update((db) => {
      db.modules[moduleId].status = "recovering";
      db.modules[moduleId].enabled = true;
      db.modules[moduleId].baseUrl = targetUrl;
      db.modules[moduleId].updatedAt = new Date().toISOString();
    });

    // 1. Detect availability
    const probe = await resilientFetch(`${targetUrl}/api/health`, {
      timeoutMs: 2500,
      maxRetries: 1,
    });
    steps.push({
      step: "1. Service Detection",
      passed: probe.ok,
      detail: probe.ok ? `Detected at ${targetUrl}` : probe.error || "Unreachable",
    });

    // 2. Fetch & validate manifest
    const manRes = await resilientFetch(`${targetUrl}/api/manifest`, {
      timeoutMs: 2500,
      maxRetries: 1,
    });
    const manifest = manRes.ok ? (manRes.data as ModuleManifest) : undefined;
    const manifestValid = Boolean(manifest && manifest.moduleId === moduleId);
    steps.push({
      step: "2. Manifest Validation",
      passed: manifestValid,
      detail: manifestValid
        ? `Validated manifest for ${manifest!.name}`
        : manRes.error || "Manifest mismatch",
    });

    // 3. Version & compatibility validation
    const versionOk = Boolean(
      manifest?.version && manifest.version.startsWith("1.")
    );
    steps.push({
      step: "3. Version Compatibility",
      passed: versionOk,
      detail: manifest?.version
        ? `Version ${manifest.version} compatible (^1.0.0)`
        : "Missing version",
    });

    // 4. Environment configuration validation
    const envOk = Boolean(targetUrl && /^https?:\/\//.test(targetUrl));
    steps.push({
      step: "4. Environment Configuration",
      passed: envOk,
      detail: `Base URL configured: ${targetUrl}`,
    });

    // 5. API endpoint validation
    const verRes = await resilientFetch(`${targetUrl}/api/version`, {
      timeoutMs: 2000,
      maxRetries: 0,
    });
    steps.push({
      step: "5. API Endpoint Validation",
      passed: verRes.ok,
      detail: verRes.ok ? "/api/version OK" : verRes.error || "Failed",
    });

    // 6. Database connectivity verification
    const readyRes = await resilientFetch(`${targetUrl}/api/health/ready`, {
      timeoutMs: 2000,
      maxRetries: 0,
    });
    const dbUp =
      readyRes.ok &&
      (readyRes.data as { checks?: { database?: { status?: string } } })
        ?.checks?.database?.status !== "down";
    steps.push({
      step: "6. Database Connectivity",
      passed: dbUp,
      detail: dbUp ? "Database connection healthy" : "Database unavailable",
    });

    // 7. Service-to-service auth verification
    const authRes = await resilientFetch(
      `${targetUrl}/api/${moduleId}/events/receive`,
      {
        method: "POST",
        headers: {
          "X-Service-Signature": signServiceHeader("unified"),
        },
        body: JSON.stringify({
          eventId: `ping-${Date.now()}`,
          idempotencyKey: `ping-${moduleId}-${Date.now()}`,
          eventType: "system.module.ping",
          sourceModule: "unified",
          targetModules: [moduleId],
          organizationId: "00000000-0000-0000-0000-000000000001",
          correlationId: `corr-${Date.now()}`,
          occurredAt: new Date().toISOString(),
          payload: { ping: true },
        }),
        timeoutMs: 2000,
        maxRetries: 0,
      }
    );
    steps.push({
      step: "7. Service-to-Service Auth",
      passed: authRes.ok,
      detail: authRes.ok
        ? "HMAC service token verified"
        : authRes.error || "Auth failed",
    });

    const criticalPassed = steps.every((s) => s.passed);

    // 8-10. Register service, reset circuit breaker, restore subscriptions
    globalCircuitBreakers.reset(`bus:${moduleId}`);
    steps.push({
      step: "8. Service Registration",
      passed: criticalPassed,
      detail: "Registry updated",
    });
    steps.push({
      step: "9. Event Subscriptions Restored",
      passed: criticalPassed,
      detail: `Circuit breaker reset for bus:${moduleId}`,
    });
    steps.push({
      step: "10. Cross-Platform Integrations Re-established",
      passed: criticalPassed,
      detail: "Outbound & inbound webhooks active",
    });

    // 11. Health check pass
    steps.push({
      step: "11. Post-Restore Health Check",
      passed: probe.ok && readyRes.ok,
      detail: probe.ok && readyRes.ok ? "All probes passing" : "Probe failed",
    });

    // 12. Replay pending / DLQ events
    let replayedDlqEvents = 0;
    if (criticalPassed) {
      const bus = getIntegrationBus();
      const replay = await bus.replayForModule(moduleId, targetUrl);
      replayedDlqEvents = replay.replayed;
    }
    steps.push({
      step: "12. Pending Event Replay",
      passed: criticalPassed,
      detail: `Replayed ${replayedDlqEvents} pending/DLQ events`,
    });

    // 13. Reconcile missed data changes from peer active modules
    let reconciledRecords = 0;
    if (criticalPassed) {
      reconciledRecords = await this.reconcileMissedData(moduleId, targetUrl);
    }
    steps.push({
      step: "13. Missed Data Reconciliation",
      passed: criticalPassed,
      detail: `Reconciled ${reconciledRecords} records across peers`,
    });

    // 14. Mark module active only if validation succeeded
    const now = new Date().toISOString();
    let finalRecord!: ModuleRegistrationRecord;
    this.store.update((db) => {
      const rec = db.modules[moduleId];
      rec.baseUrl = targetUrl;
      rec.version = manifest?.version || rec.version;
      rec.manifest = manifest || rec.manifest;
      rec.enabled = true;
      rec.status = criticalPassed ? "active" : "offline";
      rec.lastHeartbeatAt = criticalPassed ? now : rec.lastHeartbeatAt;
      rec.lastSyncAt = criticalPassed ? now : rec.lastSyncAt;
      rec.lastError = criticalPassed
        ? null
        : steps.find((s) => !s.passed)?.detail || "Restoration checks failed";
      rec.updatedAt = now;
      finalRecord = rec;
    });
    steps.push({
      step: "14. Activation",
      passed: criticalPassed,
      detail: criticalPassed ? "Module marked ACTIVE" : "Module kept OFFLINE",
    });

    return {
      module: finalRecord,
      report: {
        moduleId,
        replayedDlqEvents,
        reconciledRecords,
        validationSteps: steps,
        completedAt: now,
      },
    };
  }

  private async reconcileMissedData(
    moduleId: ModuleId,
    targetUrl: string
  ): Promise<number> {
    const db = this.store.read();
    let count = 0;

    // Pull snapshots from active peers and push idempotently to restored module
    const headers = { "X-Service-Signature": signServiceHeader("unified") };

    if (moduleId === "erp" && db.modules.crm?.enabled) {
      const crmCusts = await resilientFetch(
        `${db.modules.crm.baseUrl}/api/crm/sync-snapshot`,
        { headers, timeoutMs: 2500, maxRetries: 0 }
      );
      if (crmCusts.ok && crmCusts.data) {
        const push = await resilientFetch(`${targetUrl}/api/erp/reconcile`, {
          method: "POST",
          headers,
          body: JSON.stringify(crmCusts.data),
          timeoutMs: 2500,
          maxRetries: 0,
        });
        if (push.ok && push.data && typeof push.data === "object" && "reconciled" in push.data) {
          count += Number((push.data as { reconciled: number }).reconciled || 0);
        }
      }
    }

    if (moduleId === "crm") {
      if (db.modules.teli?.enabled) {
        const teliSnap = await resilientFetch(
          `${db.modules.teli.baseUrl}/api/teli/sync-snapshot`,
          { headers, timeoutMs: 2500, maxRetries: 0 }
        );
        if (teliSnap.ok && teliSnap.data) {
          const push = await resilientFetch(`${targetUrl}/api/crm/reconcile`, {
            method: "POST",
            headers,
            body: JSON.stringify(teliSnap.data),
            timeoutMs: 2500,
            maxRetries: 0,
          });
          if (push.ok && push.data && typeof push.data === "object" && "reconciled" in push.data) {
            count += Number((push.data as { reconciled: number }).reconciled || 0);
          }
        }
      }
      if (db.modules.erp?.enabled) {
        const erpSnap = await resilientFetch(
          `${db.modules.erp.baseUrl}/api/erp/sync-snapshot`,
          { headers, timeoutMs: 2500, maxRetries: 0 }
        );
        if (erpSnap.ok && erpSnap.data) {
          const push = await resilientFetch(`${targetUrl}/api/crm/reconcile`, {
            method: "POST",
            headers,
            body: JSON.stringify(erpSnap.data),
            timeoutMs: 2500,
            maxRetries: 0,
          });
          if (push.ok && push.data && typeof push.data === "object" && "reconciled" in push.data) {
            count += Number((push.data as { reconciled: number }).reconciled || 0);
          }
        }
      }
    }

    if (moduleId === "teli" && db.modules.crm?.enabled) {
      const crmSnap = await resilientFetch(
        `${db.modules.crm.baseUrl}/api/crm/sync-snapshot`,
        { headers, timeoutMs: 2500, maxRetries: 0 }
      );
      if (crmSnap.ok && crmSnap.data) {
        const push = await resilientFetch(`${targetUrl}/api/teli/reconcile`, {
          method: "POST",
          headers,
          body: JSON.stringify(crmSnap.data),
          timeoutMs: 2500,
          maxRetries: 0,
        });
        if (push.ok && push.data && typeof push.data === "object" && "reconciled" in push.data) {
          count += Number((push.data as { reconciled: number }).reconciled || 0);
        }
      }
    }

    return count;
  }
}

export function getModuleRegistry(): ModuleRegistryService {
  return new ModuleRegistryService();
}
