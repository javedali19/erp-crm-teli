import {
  getCentralAuthEngine,
  handleRouteError,
  withJson,
} from "@nexus/platform-engine";
import type { PlatformScope } from "@platform/contracts";

function parsePlatform(raw?: string): PlatformScope {
  if (raw === "erp" || raw === "crm" || raw === "teli") return raw;
  return "unified";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      platform?: string;
    };
    const identifier = body.username || body.email;
    if (!identifier) {
      return withJson({ error: "Username or email is required." }, 400);
    }
    const platform = parsePlatform(body.platform);
    const res = getCentralAuthEngine().requestPasswordReset(identifier, platform);
    if (!res.ok) return withJson({ error: res.error }, res.status);
    return withJson({
      ok: true,
      platform,
      resetToken: res.resetToken,
      expiresAt: res.expiresAt,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      resetToken?: string;
      newPassword?: string;
      platform?: string;
    };
    const identifier = body.username || body.email;
    if (!identifier || !body.resetToken || !body.newPassword) {
      return withJson(
        { error: "username/email, resetToken, and newPassword are required." },
        400
      );
    }
    const platform = parsePlatform(body.platform);
    const res = getCentralAuthEngine().completePasswordReset(
      identifier,
      body.resetToken,
      body.newPassword,
      platform
    );
    if (!res.ok) return withJson({ error: res.error }, res.status);
    return withJson({ ok: true, platform });
  } catch (err) {
    return handleRouteError(err);
  }
}
