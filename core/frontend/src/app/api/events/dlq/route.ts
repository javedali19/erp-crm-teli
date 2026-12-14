import {
  authenticateRequest,
  getIntegrationBus,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { ModuleId } from "@platform/contracts";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin", "admin", "manager"]);
  if (!auth.ok) return auth.response;

  try {
    return withJson({ dlq: getIntegrationBus().listDlq() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      targetModule?: ModuleId;
    };
    const replay = await getIntegrationBus().replayForModule(body.targetModule);
    getIntegrationBus().recordAudit({
      actorEmail: auth.claims.email,
      actorRole: auth.claims.role,
      action: "DLQ_REPLAY",
      target: body.targetModule || "all",
      outcome: "SUCCESS",
      detail: `Replayed ${replay.replayed} DLQ events; remaining: ${replay.remaining}`,
    });
    return withJson(replay);
  } catch (err) {
    return handleRouteError(err);
  }
}
