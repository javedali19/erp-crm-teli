import {
  authenticateServiceOrUser,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const res = await getCrmService().flushOutbox();
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
