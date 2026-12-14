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
    const totalBilled = state.invoices.reduce((s, i) => s + i.amount, 0);
    const totalPaid = state.invoices
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + i.amount, 0);
    const totalCommExpenses = state.commExpenses.reduce((s, e) => s + e.amount, 0);

    return withJson({
      pillar: "erp",
      summary: {
        totalInvoices: state.invoices.length,
        totalOrders: state.orders.length,
        totalBilled,
        totalPaid,
        totalCommExpenses,
        localOutboxPending: state.localOutbox.filter((o) => !o.flushedAt).length,
      },
      settings: state.settings,
      notifications: state.notifications,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  const auth = authenticateRequest(request, "erp", ["super_admin", "admin", "finance_officer"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as Partial<{
      companyName: string;
      defaultCurrency: string;
      taxRate: number;
    }>;
    const updated = getErpService().store.update((db) => {
      db.settings = { ...db.settings, ...body };
    });
    return withJson({ settings: updated.settings });
  } catch (err) {
    return handleRouteError(err);
  }
}
