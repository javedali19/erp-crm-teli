import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    moduleId: "teli",
    service: "nexus-teli-platform",
    version: getAppVersion("teli"),
    apiVersion: "v1",
    uptimeSeconds: Math.floor(process.uptime()),
  });
}
