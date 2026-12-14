import {
  authenticateRequest,
  extractBearerToken,
  getCentralAuthEngine,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { PlatformScope } from "@platform/contracts";

export async function POST(request: Request) {
  const auth = authenticateRequest(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      targetPlatform?: PlatformScope;
      issueToken?: boolean;
    };
    const target = body.targetPlatform || "unified";
    if (
      auth.claims.role !== "super_admin" &&
      !auth.claims.allowedPlatforms.includes(target)
    ) {
      return withJson(
        {
          error: `SSO Denied: User is not authorized for platform '${target}'.`,
        },
        403
      );
    }

    const token = extractBearerToken(
      request.headers.get("authorization"),
      request.headers.get("cookie"),
      "unified"
    );
    if (body.issueToken && token) {
      const exchanged = getCentralAuthEngine().exchangeSsoToken(token, target);
      if (!exchanged.ok) {
        return withJson({ error: exchanged.error }, exchanged.status);
      }
      return withJson({
        ssoVerified: true,
        targetPlatform: target,
        accessToken: exchanged.accessToken,
        refreshToken: exchanged.refreshToken,
        expiresIn: exchanged.expiresIn,
        issuedForPlatform: exchanged.issuedForPlatform,
        user: exchanged.user,
      });
    }

    const users = getCentralAuthEngine().listUsers();
    const user = users.find((u) => u.id === auth.claims.sub);
    return withJson({
      ssoVerified: true,
      targetPlatform: target,
      user: user || auth.claims,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
