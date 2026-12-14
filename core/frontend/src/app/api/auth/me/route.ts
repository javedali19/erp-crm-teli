import {
  authenticateRequest,
  extractBearerToken,
  getCentralAuthEngine,
  getSessionCookieName,
  handleRouteError,
  verifyJwtStateless,
  withJson,
} from "@nexus/platform-engine";
import type { PlatformScope } from "@platform/contracts";

function resolveRequestedPlatform(request: Request): PlatformScope {
  const url = new URL(request.url);
  const param =
    url.searchParams.get("platform") || request.headers.get("x-nexus-platform");
  if (param === "erp" || param === "crm" || param === "teli") return param;
  return "unified";
}

export async function GET(request: Request) {
  const targetPlatform = resolveRequestedPlatform(request);
  const auth = authenticateRequest(request, targetPlatform);
  if (!auth.ok) return auth.response;

  try {
    const users = getCentralAuthEngine().listUsers();
    const current = users.find((u) => u.id === auth.claims.sub);
    return withJson({
      platform: targetPlatform,
      issuedForPlatform: auth.claims.issuedForPlatform || targetPlatform,
      user: current || {
        id: auth.claims.sub,
        username: auth.claims.username,
        email: auth.claims.email,
        fullName: auth.claims.fullName,
        role: auth.claims.role,
        organizationId: auth.claims.organizationId,
        allowedPlatforms: auth.claims.allowedPlatforms,
      },
      claims: auth.claims,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      refreshToken?: string;
      platform?: PlatformScope;
    };
    if (!body.refreshToken) {
      return withJson({ error: "refreshToken is required." }, 400);
    }
    const targetPlatform =
      body.platform === "erp" || body.platform === "crm" || body.platform === "teli"
        ? body.platform
        : "unified";
    const res = getCentralAuthEngine().refresh(body.refreshToken, targetPlatform);
    if (!res.ok) return withJson({ error: res.error }, res.status);

    const response = withJson({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      expiresIn: res.expiresIn,
      issuedForPlatform: res.issuedForPlatform,
      user: res.user,
    });
    response.cookies.set(
      getSessionCookieName(res.issuedForPlatform),
      res.accessToken,
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: res.expiresIn,
      }
    );
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const targetPlatform = resolveRequestedPlatform(request);
    const token = extractBearerToken(
      request.headers.get("authorization"),
      request.headers.get("cookie"),
      targetPlatform
    );
    const url = new URL(request.url);
    const ssoLogout = url.searchParams.get("ssoLogout") === "true";

    if (token) {
      const auth = getCentralAuthEngine();
      if (ssoLogout) {
        const claims = verifyJwtStateless(token);
        if (claims) auth.revokeAllUserSessions(claims.sub);
      } else {
        auth.revoke(token);
      }
    }

    const response = withJson({
      loggedOut: true,
      platform: targetPlatform,
      ssoLogout,
    });
    if (ssoLogout) {
      for (const scope of ["erp", "crm", "teli", "unified"] as PlatformScope[]) {
        response.cookies.delete(getSessionCookieName(scope));
      }
    } else {
      response.cookies.delete(getSessionCookieName(targetPlatform));
    }
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
