import { getAppVersion, withJson } from "@nexus/platform-engine";
import type { ModuleManifest } from "@platform/contracts";

export async function GET() {
  const manifest: ModuleManifest = {
    moduleId: "unified",
    name: "NEXUS Unified Platform",
    version: getAppVersion("unified"),
    apiVersion: "v1",
    description:
      "Central SSO, API Gateway, Module Registry, Event Bus & Super Admin Control Center",
    dependencies: [],
    capabilities: [
      "sso",
      "api_gateway",
      "module_registry",
      "event_bus",
      "super_admin",
    ],
    requiredEnvVars: ["NEXUS_AUTH_SECRET"],
    endpoints: {
      health: "/api/health",
      ready: "/api/health/ready",
      version: "/api/version",
      manifest: "/api/manifest",
    },
    databaseOwner: "auth_core,registry_core",
  };
  return withJson(manifest);
}
