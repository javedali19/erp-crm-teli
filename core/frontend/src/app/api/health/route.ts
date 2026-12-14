import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    status: "ok",
    service: "nexus-unified-platform",
    moduleId: "unified",
    version: getAppVersion("unified"),
    timestamp: new Date().toISOString(),
  });
}
