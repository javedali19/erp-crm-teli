import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    moduleId: "crm",
    service: "nexus-crm-platform",
    version: getAppVersion("crm"),
    apiVersion: "v1",
    uptimeSeconds: Math.floor(process.uptime()),
  });
}
