import {
  authenticateRequest,
  getTeliService,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "teli");
  if (!auth.ok) return auth.response;

  try {
    const state = getTeliService().getState();
    const totalMinutes = Number(
      (
        state.calls.reduce((s, c) => s + c.durationSeconds, 0) / 60
      ).toFixed(1)
    );
    const totalCost = Number(
      state.calls.reduce((s, c) => s + c.costAmount, 0).toFixed(2)
    );
    return withJson({
      pillar: "teli",
      summary: {
        totalCalls: state.calls.length,
        activeAgents: state.agents.length,
        totalMinutes,
        totalCost,
        localOutboxPending: state.localOutbox.filter((o) => !o.flushedAt).length,
      },
      providers: state.providers,
      settings: state.settings,
      notifications: state.notifications,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  const auth = authenticateRequest(request, "teli", ["super_admin", "admin", "manager"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as Partial<{
      callingWindowStart: string;
      callingWindowEnd: string;
      dncEnforced: boolean;
    }>;
    const updated = getTeliService().store.update((db) => {
      db.settings = { ...db.settings, ...body };
    });
    return withJson({ settings: updated.settings });
  } catch (err) {
    return handleRouteError(err);
  }
}
