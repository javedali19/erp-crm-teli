import {
  authenticateRequest,
  getIntegrationBus,
  getModuleRegistry,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { ModuleId, ModuleManifest } from "@platform/contracts";

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      moduleId?: ModuleId;
      name?: string;
      baseUrl?: string;
      version?: string;
      capabilities?: string[];
      dependencies?: ModuleId[];
      manifest?: ModuleManifest;
    };
    if (!body.moduleId || !["erp", "crm", "teli", "unified"].includes(body.moduleId)) {
      return withJson({ error: "Valid moduleId ('erp'|'crm'|'teli'|'unified') is required." }, 400);
    }

    const saved = getModuleRegistry().registerModule({
      moduleId: body.moduleId,
      name: body.name,
      baseUrl: body.baseUrl,
      version: body.version,
      capabilities: body.capabilities,
      dependencies: body.dependencies,
      manifest: body.manifest,
    });

    getIntegrationBus().recordAudit({
      actorEmail: auth.claims.email,
      actorRole: auth.claims.role,
      action: "MODULE_REGISTERED",
      target: saved.moduleId,
      outcome: "SUCCESS",
      detail: `Registered ${saved.name} v${saved.version} at ${saved.baseUrl}`,
    });

    return withJson({ module: saved }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
