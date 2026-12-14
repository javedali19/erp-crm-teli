import {
  authenticateRequest,
  getModuleRegistry,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { ModuleId } from "@platform/contracts";

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin", "admin", "manager"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      moduleId?: ModuleId;
    };
    const snapshots = await getModuleRegistry().runHealthChecks(body.moduleId);
    return withJson({ snapshots, checkedAt: new Date().toISOString() });
  } catch (err) {
    return handleRouteError(err);
  }
}
