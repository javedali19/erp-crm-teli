import {
  authenticateServiceOrUser,
  getTeliService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { CrossPlatformEventEnvelope } from "@platform/contracts";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "teli");
  if (!auth.ok) return auth.response;

  try {
    const envelope = (await request.json()) as CrossPlatformEventEnvelope;
    const res = getTeliService().receiveEvent(envelope);
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
