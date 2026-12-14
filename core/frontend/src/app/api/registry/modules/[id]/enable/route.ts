import {
  authenticateRequest,
  getIntegrationBus,
  getModuleRegistry,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { ModuleId } from "@platform/contracts";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = authenticateRequest(request, "unified", ["super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!["erp", "crm", "teli", "unified"].includes(id)) {
      return withJson({ error: "Invalid module id." }, 400);
    }
    const body = (await request.json().catch(() => ({}))) as {
      baseUrl?: string;
    };
    const result = await getModuleRegistry().enableModule(
      id as ModuleId,
      body.baseUrl
    );
    getIntegrationBus().recordAudit({
      actorEmail: auth.claims.email,
      actorRole: auth.claims.role,
      action: "MODULE_ENABLED",
      target: id,
      outcome: result.module.status === "active" ? "SUCCESS" : "FAILED",
      detail: `Replayed ${result.report.replayedDlqEvents} events, reconciled ${result.report.reconciledRecords} records.`,
    });
    return withJson(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
