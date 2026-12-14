import {
  authenticateRequest,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = authenticateRequest(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const res = await getCrmService().convertDealToErpOrder(id);
    if (!res.deal) {
      return withJson({ error: `Deal '${id}' not found.` }, 404);
    }
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
