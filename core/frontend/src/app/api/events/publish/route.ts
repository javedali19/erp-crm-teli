import {
  authenticateServiceOrUser,
  getIntegrationBus,
  getModuleRegistry,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { CrossPlatformEventEnvelope } from "@platform/contracts";

export async function POST(request: Request) {
  const auth = authenticateServiceOrUser(request, "unified");
  if (!auth.ok) return auth.response;

  try {
    const envelope = (await request.json()) as CrossPlatformEventEnvelope;
    if (!envelope.eventId || !envelope.idempotencyKey || !envelope.eventType || !Array.isArray(envelope.targetModules)) {
      return withJson({ error: "Invalid CrossPlatformEventEnvelope payload." }, 400);
    }

    const registry = getModuleRegistry();
    const result = await getIntegrationBus().publish(envelope, (targetId) => {
      const mod = registry.getModule(targetId);
      if (!mod || !mod.enabled || mod.status === "disabled") {
        return { enabled: false };
      }
      return { enabled: true, baseUrl: mod.baseUrl };
    });

    return withJson(result, 200, envelope.correlationId);
  } catch (err) {
    return handleRouteError(err);
  }
}
