import {
  authenticateRequest,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "erp");
  if (!auth.ok) return auth.response;
  try {
    const state = getErpService().getState();
    return withJson({
      customerRefs: state.customerRefs,
      orders: state.orders,
      expenses: state.commExpenses,
      notifications: state.notifications,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
