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
    const body = (await request.json()) as {
      customers?: { id: string; name: string; phone?: string }[];
    };
    const reconciled = getTeliService().reconcileFromPeers(body);
    return withJson({ reconciled });
  } catch (err) {
    return handleRouteError(err);
  }
}
