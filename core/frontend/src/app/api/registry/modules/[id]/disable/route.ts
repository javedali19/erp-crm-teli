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
    if (!["erp", "crm", "teli"].includes(id)) {
      return withJson({ error: "Only 'erp', 'crm', or 'teli' can be disabled." }, 400);
    }

    const updated = getModuleRegistry().disableModule(id as ModuleId);
    getIntegrationBus().recordAudit({
      actorEmail: auth.claims.email,
      actorRole: auth.claims.role,
      action: "MODULE_DISABLED",
      target: id,
      outcome: "SUCCESS",
      detail: "Module marked disabled; database records preserved.",
    });
    return withJson({ module: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
