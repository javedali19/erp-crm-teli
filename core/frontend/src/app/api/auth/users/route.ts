import {
  authenticateRequest,
  getCentralAuthEngine,
  getIntegrationBus,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { EcosystemRole, PlatformScope } from "@platform/contracts";

export async function GET(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    return withJson({ users: getCentralAuthEngine().listUsers() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      email?: string;
      fullName?: string;
      password?: string;
      role?: EcosystemRole;
      allowedPlatforms?: PlatformScope[];
    };
    if (!body.email || !body.fullName || !body.password || !body.role) {
      return withJson({ error: "Missing required user fields." }, 400);
    }
    const created = getCentralAuthEngine().createUser({
      email: body.email,
      fullName: body.fullName,
      password: body.password,
      role: body.role,
      allowedPlatforms: body.allowedPlatforms || [],
    });
    getIntegrationBus().recordAudit({
      actorEmail: auth.claims.email,
      actorRole: auth.claims.role,
      action: "USER_CREATED",
      target: created.email,
      outcome: "SUCCESS",
      detail: `Platforms: ${created.allowedPlatforms.join(", ")}`,
    });
    return withJson({ user: created }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  const auth = authenticateRequest(request, "unified", ["super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      userId?: string;
      allowedPlatforms?: PlatformScope[];
      role?: EcosystemRole;
    };
    if (!body.userId || !body.allowedPlatforms) {
      return withJson({ error: "userId and allowedPlatforms are required." }, 400);
    }
    const updated = getCentralAuthEngine().updateUserPermissions(
      body.userId,
      body.allowedPlatforms,
      body.role
    );
    if (!updated) return withJson({ error: "User not found." }, 404);
    getIntegrationBus().recordAudit({
      actorEmail: auth.claims.email,
      actorRole: auth.claims.role,
      action: "USER_PERMISSIONS_UPDATED",
      target: updated.email,
      outcome: "SUCCESS",
      detail: `Platforms: ${updated.allowedPlatforms.join(", ")}`,
    });
    return withJson({ user: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
