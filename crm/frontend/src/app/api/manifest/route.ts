import { getAppVersion, withJson } from "@nexus/platform-engine";
import type { ModuleManifest } from "@platform/contracts";

export async function GET() {
  const manifest: ModuleManifest = {
    moduleId: "crm",
    name: "NEXUS CRM Platform",
    version: getAppVersion("crm"),
    apiVersion: "v1",
    description: "Independent Customer 360, Leads, Contacts, Sales Pipeline & Support Platform",
    dependencies: [],
    capabilities: ["customers", "leads", "contacts", "deals", "sales_flow", "followups", "support"],
    requiredEnvVars: ["NEXUS_AUTH_SECRET"],
    endpoints: {
      health: "/api/health",
      ready: "/api/health/ready",
      version: "/api/version",
      manifest: "/api/manifest",
      eventsReceive: "/api/crm/events/receive",
    },
    databaseOwner: "crm_core",
  };
  return withJson(manifest);
}
