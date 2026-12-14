import {
  getModuleRegistry,
  globalCircuitBreakers,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";

export async function GET() {
  try {
    const modules = getModuleRegistry().listModules();
    return withJson({
      modules,
      circuitBreakers: globalCircuitBreakers.snapshot(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
