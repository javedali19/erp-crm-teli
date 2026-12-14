import {
  authenticateServiceOrUser,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "erp");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      customers?: { id: string; name: string; email: string; companyName?: string }[];
      calls?: { id: string; agentId: string; customerId?: string; durationSeconds: number; costAmount: number }[];
    };
    const reconciled = getErpService().reconcileFromPeers(body);
    return withJson({ reconciled });
  } catch (err) {
    return handleRouteError(err);
  }
}
