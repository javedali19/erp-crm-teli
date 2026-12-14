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
    const pipelineValue = state.deals.reduce((s, d) => s + d.value, 0);
    return withJson({
      pillar: "crm",
      summary: {
        totalCustomers: state.customers.length,
        totalDeals: state.deals.length,
        pipelineValue,
        timelineEvents: state.timeline.length,
        pendingFollowUps: state.followUps.filter((f) => f.status === "pending").length,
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
  const auth = authenticateRequest(request, "crm", ["super_admin", "admin", "manager"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as Partial<{
      pipelineName: string;
      autoSyncErp: boolean;
      autoSyncTeli: boolean;
    }>;
    const updated = getCrmService().store.update((db) => {
      db.settings = { ...db.settings, ...body };
    });
    return withJson({ settings: updated.settings });
  } catch (err) {
    return handleRouteError(err);
  }
}
