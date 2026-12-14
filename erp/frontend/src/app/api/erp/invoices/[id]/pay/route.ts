import {
  authenticateRequest,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = authenticateRequest(request, "erp");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const res = await getErpService().payInvoice(id);
    if (!res.invoice) {
      return withJson({ error: `Invoice '${id}' not found.` }, 404);
    }
    return withJson(res);
  } catch (err) {
    return handleRouteError(err);
  }
}
