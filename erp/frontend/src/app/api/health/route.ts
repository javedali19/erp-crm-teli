import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    status: "ok",
    service: "nexus-erp-platform",
    moduleId: "erp",
    version: getAppVersion("erp"),
    timestamp: new Date().toISOString(),
  });
}
