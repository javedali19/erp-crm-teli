import {
  authenticateServiceOrUser,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateServiceOrUser(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const state = getCrmService().getState();
    return withJson({
      customers: state.customers,
      deals: state.deals,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
