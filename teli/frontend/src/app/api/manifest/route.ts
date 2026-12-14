import { getAppVersion, withJson } from "@nexus/platform-engine";
import type { ModuleManifest } from "@platform/contracts";

export async function GET() {
  const manifest: ModuleManifest = {
    moduleId: "teli",
    name: "NEXUS TELI Platform",
    version: getAppVersion("teli"),
    apiVersion: "v1",
    description: "Independent Telephony, Voice Agents, Call Center & Omnichannel Messaging Platform",
    dependencies: [],
    capabilities: ["calling", "agents", "call_history", "recordings", "whatsapp", "deepgram_stt"],
    requiredEnvVars: ["NEXUS_AUTH_SECRET"],
    endpoints: {
      health: "/api/health",
      ready: "/api/health/ready",
      version: "/api/version",
      manifest: "/api/manifest",
      eventsReceive: "/api/teli/events/receive",
    },
    databaseOwner: "teli_core",
  };
  return withJson(manifest);
}
