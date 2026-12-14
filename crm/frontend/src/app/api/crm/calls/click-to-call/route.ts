import {
  authenticateRequest,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      customerId?: string;
      agentId?: string;
      purpose?: string;
    };
    if (!body.customerId) {
      return withJson({ error: "customerId is required." }, 400);
    }
    const res = await getCrmService().clickToCall({
      customerId: body.customerId,
      agentId: body.agentId,
      purpose: body.purpose,
    });
    return withJson(res, res.status);
  } catch (err) {
    return handleRouteError(err);
  }
}
