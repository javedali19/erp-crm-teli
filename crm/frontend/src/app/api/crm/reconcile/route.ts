import {
  authenticateServiceOrUser,
  getCrmService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      calls?: {
        id: string;
        customerId?: string;
        agentId: string;
        outcome: string;
        durationSeconds: number;
        recordingUrl: string;
      }[];
      invoices?: {
        id: string;
        invoiceNumber: string;
        customerId: string;
        amount: number;
        currency: string;
        status: string;
      }[];
    };
    const reconciled = getCrmService().reconcileFromPeers(body);
    return withJson({ reconciled });
  } catch (err) {
    return handleRouteError(err);
  }
}
