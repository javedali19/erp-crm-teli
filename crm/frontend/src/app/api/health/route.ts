import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    status: "ok",
    service: "nexus-crm-platform",
    moduleId: "crm",
    version: getAppVersion("crm"),
    timestamp: new Date().toISOString(),
  });
}
