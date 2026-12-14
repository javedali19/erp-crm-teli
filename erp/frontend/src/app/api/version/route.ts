import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    moduleId: "erp",
    service: "nexus-erp-platform",
    version: getAppVersion("erp"),
    apiVersion: "v1",
    uptimeSeconds: Math.floor(process.uptime()),
  });
}
