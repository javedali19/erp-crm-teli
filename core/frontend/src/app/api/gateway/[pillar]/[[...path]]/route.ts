import {
  authenticateRequest,
  getModuleRegistry,
  getServiceUrls,
  handleRouteError,
  resilientFetch,
  withJson,
} from "@nexus/platform-engine";
import type { ModuleId } from "@platform/contracts";

async function proxyGateway(
  request: Request,
  context: { params: Promise<{ pillar: string; path?: string[] }> }
) {
  const { pillar, path: pathParts } = await context.params;
  if (!["erp", "crm", "teli"].includes(pillar)) {
    return withJson({ error: `Unknown gateway target '${pillar}'.` }, 404);
  }
  const targetPillar = pillar as ModuleId;

  const auth = authenticateRequest(request, targetPillar);
  if (!auth.ok) return auth.response;

  try {
    const mod = getModuleRegistry().getModule(targetPillar);
    if (mod && (!mod.enabled || mod.status === "disabled")) {
      return withJson(
        {
          error: `Module '${targetPillar}' is currently disabled in the Module Registry.`,
          moduleStatus: mod.status,
        },
        503
      );
    }

    const baseUrl = mod?.baseUrl || getServiceUrls()[targetPillar];
    const subPath = (pathParts || []).join("/");
    const urlObj = new URL(request.url);
    const targetUrl = `${baseUrl}/api/${targetPillar}${subPath ? `/${subPath}` : ""}${urlObj.search}`;

    const bodyText =
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.text();

    const forwardHeaders: Record<string, string> = {};
    const authHeader = request.headers.get("authorization");
    if (authHeader) forwardHeaders["authorization"] = authHeader;
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) forwardHeaders["cookie"] = cookieHeader;

    const res = await resilientFetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: bodyText,
      breakerKey: `gateway:${targetPillar}`,
      timeoutMs: 3000,
      maxRetries: 1,
    });

    if (!res.ok) {
      return withJson(
        {
          error: res.error || `Gateway upstream '${targetPillar}' failed`,
          upstreamStatus: res.status,
          data: res.data,
        },
        res.status >= 400 ? res.status : 503
      );
    }

    return withJson(res.data, res.status);
  } catch (err) {
    return handleRouteError(err);
  }
}

export const GET = proxyGateway;
export const POST = proxyGateway;
export const PUT = proxyGateway;
export const PATCH = proxyGateway;
export const DELETE = proxyGateway;
