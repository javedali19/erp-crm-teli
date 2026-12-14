import path from "path";
import type { ModuleId } from "@platform/contracts";

export function getDataDir(): string {
  if (process.env.NEXUS_DATA_DIR && process.env.NEXUS_DATA_DIR.trim()) {
    return path.resolve(process.env.NEXUS_DATA_DIR.trim());
  }
  // Walk up from app working directory if inside <pillar>/frontend
  const cwd = process.cwd();
  if (
    cwd.endsWith(`${path.sep}frontend`) ||
    cwd.endsWith(`${path.sep}core${path.sep}frontend`) ||
    cwd.endsWith(`${path.sep}erp${path.sep}frontend`) ||
    cwd.endsWith(`${path.sep}crm${path.sep}frontend`) ||
    cwd.endsWith(`${path.sep}teli${path.sep}frontend`)
  ) {
    return path.resolve(cwd, "..", "..", ".nexus-data");
  }
  return path.resolve(cwd, ".nexus-data");
}

export function getServiceUrls(): Record<ModuleId, string> {
  return {
    unified:
      process.env.NEXUS_UNIFIED_URL ||
      process.env.NEXUS_CORE_URL ||
      process.env.NEXT_PUBLIC_CORE_URL ||
      "http://localhost:3000",
    erp:
      process.env.NEXUS_ERP_URL ||
      process.env.NEXT_PUBLIC_ERP_URL ||
      "http://localhost:3001",
    crm:
      process.env.NEXUS_CRM_URL ||
      process.env.NEXT_PUBLIC_CRM_URL ||
      "http://localhost:3002",
    teli:
      process.env.NEXUS_TELI_URL ||
      process.env.NEXT_PUBLIC_TELI_URL ||
      "http://localhost:3003",
  };
}

export function getAuthSecret(): string {
  return (
    process.env.NEXUS_AUTH_SECRET ||
    process.env.JWT_SECRET ||
    "nexus-dev-local-hmac-signing-key-32-chars!"
  );
}

export function getServiceSecret(): string {
  return (
    process.env.NEXUS_SERVICE_SECRET ||
    process.env.JWT_SECRET ||
    "nexus-dev-service-to-service-secret-32chars!"
  );
}

export function getAppVersion(moduleId: ModuleId): string {
  const key = `NEXUS_${moduleId.toUpperCase()}_VERSION`;
  return process.env[key] || process.env.NEXUS_VERSION || "1.0.0";
}

export function getCurrentModuleId(): ModuleId {
  const raw = (
    process.env.NEXUS_MODULE_ID ||
    process.env.NEXT_PUBLIC_APP_PILLAR ||
    "unified"
  ).toLowerCase();
  if (raw === "erp" || raw === "crm" || raw === "teli") return raw;
  return "unified";
}
