import {
  getAppVersion,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET() {
  try {
    const state = getErpService().getState();
    return withJson({
      status: "ready",
      service: "nexus-erp-platform",
      moduleId: "erp",
      version: getAppVersion("erp"),
      checks: {
        database: { status: "up", invoicesCount: state.invoices.length },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
