import crypto from "crypto";
import type {
  CrossPlatformEventEnvelope,
  DeadLetterEventRecord,
  IntegrationLogEntry,
  ModuleId,
} from "@platform/contracts";
import { signServiceHeader } from "./auth";
import { getServiceUrls } from "./config";
import { resilientFetch } from "./resilience";
import { PersistentJsonStore } from "./store";

export interface AuditEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  outcome: "SUCCESS" | "DENIED" | "FAILED";
  detail: string;
  timestamp: string;
}

export interface EventBusState {
  publishedEvents: CrossPlatformEventEnvelope[];
  processedIdempotencyKeys: Record<string, string>;
  logs: IntegrationLogEntry[];
  deadLetterQueue: DeadLetterEventRecord[];
  auditLogs: AuditEntry[];
}

function seedBusState(): EventBusState {
  return {
    publishedEvents: [],
    processedIdempotencyKeys: {},
    logs: [],
    deadLetterQueue: [],
    auditLogs: [],
  };
}

export class IntegrationBusService {
  private readonly store = new PersistentJsonStore<EventBusState>(
    "core/event_bus.json",
    "event_bus",
    seedBusState
  );

  public listLogs(limit = 100): IntegrationLogEntry[] {
    return this.store.read().logs.slice(-limit).reverse();
  }

  public listDlq(): DeadLetterEventRecord[] {
    return this.store.read().deadLetterQueue;
  }

  public listAuditLogs(limit = 100): AuditEntry[] {
    return this.store.read().auditLogs.slice(-limit).reverse();
  }

  public recordAudit(entry: Omit<AuditEntry, "id" | "timestamp">): AuditEntry {
    const full: AuditEntry = {
      ...entry,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    this.store.update((db) => {
      db.auditLogs.push(full);
      if (db.auditLogs.length > 500) {
        db.auditLogs = db.auditLogs.slice(-500);
      }
    });
    return full;
  }

  public async publish(
    event: CrossPlatformEventEnvelope,
    isModuleEnabled: (id: ModuleId) => { enabled: boolean; baseUrl?: string }
  ): Promise<{
    eventId: string;
    deduplicated: boolean;
    results: IntegrationLogEntry[];
  }> {
    const state = this.store.read();
    if (state.processedIdempotencyKeys[event.idempotencyKey]) {
      const dedupLog: IntegrationLogEntry = {
        id: crypto.randomUUID(),
        eventId: event.eventId,
        idempotencyKey: event.idempotencyKey,
        eventType: event.eventType,
        sourceModule: event.sourceModule,
        targetModule: event.targetModules[0] || "unified",
        status: "deduplicated",
        attempts: 1,
        timestamp: new Date().toISOString(),
      };
      this.store.update((db) => {
        db.logs.push(dedupLog);
      });
      return {
        eventId: event.eventId,
        deduplicated: true,
        results: [dedupLog],
      };
    }

    this.store.update((db) => {
      db.processedIdempotencyKeys[event.idempotencyKey] =
        new Date().toISOString();
      db.publishedEvents.push(event);
      if (db.publishedEvents.length > 500) {
        db.publishedEvents = db.publishedEvents.slice(-500);
      }
    });

    const urls = getServiceUrls();
    const results: IntegrationLogEntry[] = [];

    for (const target of event.targetModules) {
      const modInfo = isModuleEnabled(target);
      if (!modInfo.enabled) {
        const queuedErr = `Target module '${target}' is disabled or offline; queued to DLQ.`;
        const dlqRec: DeadLetterEventRecord = {
          id: crypto.randomUUID(),
          event,
          targetModule: target,
          attempts: 0,
          lastError: queuedErr,
          failedAt: new Date().toISOString(),
          replayedAt: null,
        };
        const logEntry: IntegrationLogEntry = {
          id: crypto.randomUUID(),
          eventId: event.eventId,
          idempotencyKey: event.idempotencyKey,
          eventType: event.eventType,
          sourceModule: event.sourceModule,
          targetModule: target,
          status: "queued",
          attempts: 0,
          error: queuedErr,
          timestamp: new Date().toISOString(),
        };
        this.store.update((db) => {
          db.deadLetterQueue.push(dlqRec);
          db.logs.push(logEntry);
        });
        results.push(logEntry);
        continue;
      }

      const targetBase = modInfo.baseUrl || urls[target];
      const endpoint = `${targetBase}/api/${target}/events/receive`;
      const res = await resilientFetch(endpoint, {
        method: "POST",
        headers: {
          "X-Service-Signature": signServiceHeader(event.sourceModule),
          "X-Idempotency-Key": event.idempotencyKey,
          "X-Correlation-Id": event.correlationId,
        },
        body: JSON.stringify(event),
        breakerKey: `bus:${target}`,
        maxRetries: 2,
        timeoutMs: 2500,
      });

      if (res.ok) {
        const wasDedup = Boolean(
          typeof res.data === "object" &&
            res.data &&
            "deduplicated" in res.data &&
            (res.data as { deduplicated?: boolean }).deduplicated
        );
        const logEntry: IntegrationLogEntry = {
          id: crypto.randomUUID(),
          eventId: event.eventId,
          idempotencyKey: event.idempotencyKey,
          eventType: event.eventType,
          sourceModule: event.sourceModule,
          targetModule: target,
          status: wasDedup ? "deduplicated" : "delivered",
          attempts: 1,
          httpStatus: res.status,
          timestamp: new Date().toISOString(),
        };
        this.store.update((db) => {
          db.logs.push(logEntry);
        });
        results.push(logEntry);
      } else {
        const dlqRec: DeadLetterEventRecord = {
          id: crypto.randomUUID(),
          event,
          targetModule: target,
          attempts: 3,
          lastError: res.error || `HTTP ${res.status}`,
          failedAt: new Date().toISOString(),
          replayedAt: null,
        };
        const logEntry: IntegrationLogEntry = {
          id: crypto.randomUUID(),
          eventId: event.eventId,
          idempotencyKey: event.idempotencyKey,
          eventType: event.eventType,
          sourceModule: event.sourceModule,
          targetModule: target,
          status: "failed",
          attempts: 3,
          httpStatus: res.status,
          error: res.error,
          timestamp: new Date().toISOString(),
        };
        this.store.update((db) => {
          db.deadLetterQueue.push(dlqRec);
          db.logs.push(logEntry);
        });
        results.push(logEntry);
      }
    }

    return { eventId: event.eventId, deduplicated: false, results };
  }

  public async replayForModule(
    targetModule?: ModuleId,
    baseUrlOverride?: string
  ): Promise<{ replayed: number; remaining: number }> {
    const urls = getServiceUrls();
    const pending = this.store
      .read()
      .deadLetterQueue.filter(
        (d) => !d.replayedAt && (!targetModule || d.targetModule === targetModule)
      );

    let replayed = 0;
    for (const item of pending) {
      const targetBase = baseUrlOverride || urls[item.targetModule];
      const res = await resilientFetch(
        `${targetBase}/api/${item.targetModule}/events/receive`,
        {
          method: "POST",
          headers: {
            "X-Service-Signature": signServiceHeader("unified"),
            "X-Idempotency-Key": item.event.idempotencyKey,
            "X-Correlation-Id": item.event.correlationId,
          },
          body: JSON.stringify(item.event),
          breakerKey: `bus:${item.targetModule}`,
          maxRetries: 1,
          timeoutMs: 2500,
        }
      );

      if (res.ok) {
        replayed++;
        const now = new Date().toISOString();
        this.store.update((db) => {
          const rec = db.deadLetterQueue.find((x) => x.id === item.id);
          if (rec) rec.replayedAt = now;
          db.logs.push({
            id: crypto.randomUUID(),
            eventId: item.event.eventId,
            idempotencyKey: item.event.idempotencyKey,
            eventType: item.event.eventType,
            sourceModule: item.event.sourceModule,
            targetModule: item.targetModule,
            status: "replayed",
            attempts: item.attempts + 1,
            httpStatus: res.status,
            timestamp: now,
          });
        });
      }
    }

    const remaining = this.store
      .read()
      .deadLetterQueue.filter((d) => !d.replayedAt).length;
    return { replayed, remaining };
  }
}

export function getIntegrationBus(): IntegrationBusService {
  return new IntegrationBusService();
}
