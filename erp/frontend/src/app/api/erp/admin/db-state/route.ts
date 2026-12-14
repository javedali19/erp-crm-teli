import {
  authenticateRequest,
  getErpService,
  withJson,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "erp", ["super_admin", "admin", "finance_officer"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json()) as { simulatedDown?: boolean };
  getErpService().store.setDbSimulatedDown(Boolean(body.simulatedDown));
  return withJson({
    service: "erp",
    dbSimulatedDown: Boolean(body.simulatedDown),
  });
}
