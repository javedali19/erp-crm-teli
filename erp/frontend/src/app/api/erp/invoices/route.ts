import {
  authenticateRequest,
  getErpService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "erp");
  if (!auth.ok) return auth.response;

  try {
    const state = getErpService().getState();
    return withJson({ count: state.invoices.length, invoices: state.invoices });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "erp");
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      invoiceNumber?: string;
      customerId?: string;
      customerName?: string;
      customerEmail?: string;
      companyName?: string;
      orderId?: string;
      amount?: number;
      currency?: string;
    };
    if (!body.customerId || !body.customerName || body.amount === undefined) {
      return withJson(
        { error: "customerId, customerName, and amount are required." },
        400
      );
    }

    const invoice = getErpService().createInvoice({
      invoiceNumber: body.invoiceNumber,
      customerId: body.customerId,
      customerName: body.customerName,
      customerEmail: body.customerEmail,
      companyName: body.companyName,
      orderId: body.orderId,
      amount: Number(body.amount),
      currency: body.currency,
    });
    return withJson({ invoice }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
