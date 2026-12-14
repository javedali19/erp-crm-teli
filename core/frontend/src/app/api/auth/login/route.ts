import {
  getCentralAuthEngine,
  getIntegrationBus,
  getSessionCookieName,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { PlatformScope } from "@platform/contracts";

function parsePlatform(raw?: string | null): PlatformScope {
  if (raw === "erp" || raw === "crm" || raw === "teli") return raw;
  return "unified";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      password?: string;
      platform?: PlatformScope;
      rememberMe?: boolean;
    };
    const identifier = body.username || body.email;
    if (!identifier || !body.password) {
      return withJson({ error: "Username/email and password are required." }, 400);
    }

    const targetPlatform = parsePlatform(body.platform);
    const auth = getCentralAuthEngine();
    const res = auth.login(identifier, body.password, targetPlatform);

    getIntegrationBus().recordAudit({
      actorEmail: identifier,
      actorRole: res.ok ? res.user.role : "anonymous",
      action: "AUTH_LOGIN",
      target: targetPlatform,
      outcome: res.ok ? "SUCCESS" : "DENIED",
      detail: res.ok ? `Issued '${targetPlatform}' session token` : res.error,
    });

    if (!res.ok) {
      return withJson({ error: res.error }, res.status);
    }

    const response = withJson({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      expiresIn: res.expiresIn,
      issuedForPlatform: res.issuedForPlatform,
      user: res.user,
    });
    response.cookies.set(getSessionCookieName(targetPlatform), res.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      ...(body.rememberMe === false ? {} : { maxAge: res.expiresIn }),
    });
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
