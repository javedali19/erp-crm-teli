import {
  getAppVersion,
  getTeliService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET() {
  try {
    const state = getTeliService().getState();
    return withJson({
      status: "ready",
      service: "nexus-teli-platform",
      moduleId: "teli",
      version: getAppVersion("teli"),
      checks: {
        database: { status: "up", callsCount: state.calls.length },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
