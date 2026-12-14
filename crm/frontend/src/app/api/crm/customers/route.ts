import {
  authenticateRequest,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const state = getCrmService().getState();
    return withJson({
      count: state.customers.length,
      customers: state.customers,
      timeline: state.timeline,
      followUps: state.followUps,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      companyName?: string;
    };
    if (!body.name || !body.email) {
      return withJson({ error: "name and email are required." }, 400);
    }
    const res = await getCrmService().createCustomer({
      name: body.name,
      email: body.email,
      phone: body.phone,
      companyName: body.companyName,
    });
    return withJson(res, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
