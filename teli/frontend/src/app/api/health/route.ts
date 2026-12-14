import { getAppVersion, withJson } from "@nexus/platform-engine";

export async function GET() {
  return withJson({
    status: "ok",
    service: "nexus-teli-platform",
    moduleId: "teli",
    version: getAppVersion("teli"),
    timestamp: new Date().toISOString(),
  });
}
