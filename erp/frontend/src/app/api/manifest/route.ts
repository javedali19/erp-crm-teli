import { getAppVersion, withJson } from "@nexus/platform-engine";
import type { ModuleManifest } from "@platform/contracts";

export async function GET() {
  const manifest: ModuleManifest = {
    moduleId: "erp",
    name: "NEXUS ERP Platform",
    version: getAppVersion("erp"),
    apiVersion: "v1",
    description: "Independent Enterprise Resource Planning, Invoicing, Payments, Accounting & Inventory Platform",
    dependencies: [],
    capabilities: ["invoices", "payments", "accounting", "collections", "inventory", "ocr", "comm_expenses"],
    requiredEnvVars: ["NEXUS_AUTH_SECRET"],
    endpoints: {
      health: "/api/health",
      ready: "/api/health/ready",
      version: "/api/version",
      manifest: "/api/manifest",
      eventsReceive: "/api/erp/events/receive",
    },
    databaseOwner: "erp_core",
  };
  return withJson(manifest);
}
