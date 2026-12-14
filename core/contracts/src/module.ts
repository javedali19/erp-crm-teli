export type ModuleId = "erp" | "crm" | "teli" | "unified";

export type ModuleStatus =
  | "active"
  | "degraded"
  | "disabled"
  | "offline"
  | "recovering";

export interface ModuleManifest {
  moduleId: ModuleId;
  name: string;
  version: string;
  apiVersion: string;
  description: string;
  dependencies: ModuleId[];
  capabilities: string[];
  requiredEnvVars: string[];
  endpoints: {
    health: string;
    ready: string;
    version: string;
    manifest: string;
    eventsReceive?: string;
  };
  databaseOwner: string;
}

export interface ModuleRegistrationRecord {
  moduleId: ModuleId;
  name: string;
  version: string;
  baseUrl: string;
  status: ModuleStatus;
  enabled: boolean;
  dependencies: ModuleId[];
  capabilities: string[];
  lastHeartbeatAt: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  registeredAt: string;
  updatedAt: string;
  manifest?: ModuleManifest;
}

export interface ModuleHealthSnapshot {
  moduleId: ModuleId;
  reachable: boolean;
  status: ModuleStatus;
  version?: string;
  databaseStatus?: "up" | "down";
  latencyMs: number;
  checkedAt: string;
  error?: string;
}
