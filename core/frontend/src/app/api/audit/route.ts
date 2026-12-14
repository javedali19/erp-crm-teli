import {
  authenticateRequest,
  getIntegrationBus,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin", "admin", "auditor"]);
  if (!auth.ok) return auth.response;

  try {
    return withJson({ auditLogs: getIntegrationBus().listAuditLogs(100) });
  } catch (err) {
    return handleRouteError(err);
  }
}
