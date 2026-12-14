import type { ModuleId } from "./module";

export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CrossPlatformEventEnvelope<T = Record<string, unknown>> {
  eventId: string;
  idempotencyKey: string;
  eventType: string;
  sourceModule: ModuleId;
  targetModules: ModuleId[];
  organizationId: string;
  correlationId: string;
  occurredAt: string;
  payload: T;
}

export interface IntegrationLogEntry {
  id: string;
  eventId: string;
  idempotencyKey: string;
  eventType: string;
  sourceModule: ModuleId;
  targetModule: ModuleId;
  status: "delivered" | "deduplicated" | "failed" | "queued" | "replayed";
  attempts: number;
  httpStatus?: number;
  error?: string;
  timestamp: string;
}

export interface DeadLetterEventRecord {
  id: string;
  event: CrossPlatformEventEnvelope;
  targetModule: ModuleId;
  attempts: number;
  lastError: string;
  failedAt: string;
  replayedAt?: string | null;
}

export interface SyncReconciliationReport {
  moduleId: ModuleId;
  replayedDlqEvents: number;
  reconciledRecords: number;
  validationSteps: { step: string; passed: boolean; detail: string }[];
  completedAt: string;
}
