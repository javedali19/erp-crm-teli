import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    moduleId: "unified",
    service: "nexus-unified-platform",
    version: getAppVersion("unified"),
    apiVersion: "v1",
    uptimeSeconds: Math.floor(process.uptime()),
  });
}
