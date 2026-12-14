import {
  authenticateServiceOrUser,
  getTeliService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateServiceOrUser(request, "teli");
  if (!auth.ok) return auth.response;

  try {
    const state = getTeliService().getState();
    return withJson({
      calls: state.calls,
      agents: state.agents,
      customerRefs: state.customerRefs,
      providers: state.providers,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "teli");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      customerId?: string;
      customerName?: string;
      phoneNumber?: string;
      agentId?: string;
      direction?: "inbound" | "outbound";
      outcome?: string;
      durationSeconds?: number;
      followUpNote?: string;
      followUpAt?: string;
    };
    if (!body.phoneNumber) {
      return withJson({ error: "phoneNumber is required." }, 400);
    }

    const res = await getTeliService().recordCall({
      customerId: body.customerId,
      customerName: body.customerName,
      phoneNumber: body.phoneNumber,
      agentId: body.agentId,
      direction: body.direction,
      outcome: body.outcome,
      durationSeconds: body.durationSeconds,
      followUpNote: body.followUpNote,
      followUpAt: body.followUpAt,
    });
    return withJson(res, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
