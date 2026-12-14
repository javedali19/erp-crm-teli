import {
  getAppVersion,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET() {
  try {
    const state = getCrmService().getState();
    return withJson({
      status: "ready",
      service: "nexus-crm-platform",
      moduleId: "crm",
      version: getAppVersion("crm"),
      checks: {
        database: { status: "up", customersCount: state.customers.length },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
