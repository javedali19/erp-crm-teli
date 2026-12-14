import {
  authenticateServiceOrUser,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "erp");
  if (!auth.ok) return auth.response;

  try {
    const res = await getErpService().flushOutbox();
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
