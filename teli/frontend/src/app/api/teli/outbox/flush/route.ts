import {
  authenticateServiceOrUser,
  getTeliService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "teli");
  if (!auth.ok) return auth.response;

  try {
    const res = await getTeliService().flushOutbox();
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
