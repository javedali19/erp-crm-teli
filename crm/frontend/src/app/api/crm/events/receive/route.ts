import {
  authenticateServiceOrUser,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { CrossPlatformEventEnvelope } from "@platform/contracts";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const envelope = (await request.json()) as CrossPlatformEventEnvelope;
    const res = getCrmService().receiveEvent(envelope);
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
