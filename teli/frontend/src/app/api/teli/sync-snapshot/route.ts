import {
  authenticateServiceOrUser,
  getTeliService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateServiceOrUser(request, "teli");
  if (!auth.ok) return auth.response;

  try {
    const state = getTeliService().getState();
    return withJson({
      calls: state.calls,
      agents: state.agents,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
