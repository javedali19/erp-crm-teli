import crypto from "crypto";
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
    return withJson({ deals: state.deals });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "crm");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      title?: string;
      customerId?: string;
      customerName?: string;
      value?: number;
      currency?: string;
    };
    if (!body.title || !body.customerId || body.value === undefined) {
      return withJson(
        { error: "title, customerId, and value are required." },
        400
      );
    }

    const deal = {
      id: `deal-${crypto.randomUUID().slice(0, 8)}`,
      title: body.title,
      customerId: body.customerId,
      customerName: body.customerName || "Enterprise Customer",
      value: Number(body.value),
      currency: body.currency || "USD",
      stage: "negotiation" as const,
      createdAt: new Date().toISOString(),
    };
    getCrmService().store.update((db) => {
      db.deals.unshift(deal);
    });
    return withJson({ deal }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
