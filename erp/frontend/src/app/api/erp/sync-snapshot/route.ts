import {
  authenticateServiceOrUser,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateServiceOrUser(request, "erp");
  if (!auth.ok) return auth.response;

  try {
    const state = getErpService().getState();
    return withJson({
      invoices: state.invoices,
      orders: state.orders,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
