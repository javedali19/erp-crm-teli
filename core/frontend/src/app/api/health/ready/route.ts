import {
  getAppVersion,
  getCentralAuthEngine,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET() {
  try {
    // Verify central auth/registry persistent store connectivity
    getCentralAuthEngine().listUsers();
    return withJson({
      status: "ready",
      service: "nexus-unified-platform",
      moduleId: "unified",
      version: getAppVersion("unified"),
      checks: {
        database: { status: "up" },
        auth_service: { status: "up" },
        module_registry: { status: "up" },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
