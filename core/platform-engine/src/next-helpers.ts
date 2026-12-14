import crypto from "crypto";
import { NextResponse } from "next/server";
import type {
  EcosystemRole,
  ModuleId,
  PlatformScope,
  SsoTokenClaims,
} from "@platform/contracts";
import {
  extractBearerToken,
  getCentralAuthEngine,
  getLocalPillarAuthEngine,
  getSessionCookieName,
  verifyJwtStateless,
  verifyServiceHeader,
} from "./auth";
import { globalRateLimiter } from "./resilience";
import { DatabaseUnavailableError } from "./store";

export function withJson(
  body: unknown,
  status = 200,
  correlationId?: string
): NextResponse {
  const res = NextResponse.json(body, { status });
  res.headers.set("X-Correlation-Id", correlationId || crypto.randomUUID());
  res.headers.set("Access-Control-Allow-Origin", "*");
  res.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Service-Signature, X-Idempotency-Key, X-Correlation-Id");
  res.headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  return res;
}

export function handleRouteError(err: unknown, correlationId?: string): NextResponse {
  if (err instanceof DatabaseUnavailableError) {
    return withJson(
      {
        error: err.message,
        code: "DATABASE_UNAVAILABLE",
        recoverable: true,
      },
      503,
      correlationId
    );
  }
  const msg = err instanceof Error ? err.message : "Internal server error";
  return withJson({ error: msg, code: "INTERNAL_ERROR" }, 500, correlationId);
}

export function authenticateRequest(
  request: Request,
  requiredPlatform?: PlatformScope,
  requiredRoles?: EcosystemRole[]
):
  | { ok: true; claims: SsoTokenClaims }
  | { ok: false; response: NextResponse } {
  const clientIp =
    request.headers.get("x-forwarded-for") ||
    request.headers.get("host") ||
    "local";
  const rl = globalRateLimiter.check(clientIp);
  if (!rl.allowed) {
    return {
      ok: false,
      response: withJson({ error: "Rate limit exceeded" }, 429),
    };
  }

  const token = extractBearerToken(
    request.headers.get("authorization"),
    request.headers.get("cookie"),
    requiredPlatform || "unified"
  );
  if (!token) {
    return {
      ok: false,
      response: withJson(
        { error: "Authentication required. Supply Bearer token or session cookie." },
        401
      ),
    };
  }

  // Try central auth first; fall back cleanly to local pillar auth if central store is unreachable
  try {
    const central = getCentralAuthEngine();
    const res = central.verifyAccessToken(token, requiredPlatform, requiredRoles);
    if (!res.ok) {
      return {
        ok: false,
        response: withJson({ error: res.error }, res.status),
      };
    }
    return { ok: true, claims: res.claims };
  } catch {
    const local = getLocalPillarAuthEngine(requiredPlatform || "unified");
    const res = local.verifyAccessToken(token, requiredPlatform, requiredRoles);
    if (!res.ok) {
      return {
        ok: false,
        response: withJson({ error: res.error }, res.status),
      };
    }
    return { ok: true, claims: res.claims };
  }
}

export function authenticateServiceOrUser(
  request: Request,
  requiredPlatform: PlatformScope
):
  | { ok: true; via: "service" | "user"; actor: string }
  | { ok: false; response: NextResponse } {
  const svcSig = request.headers.get("x-service-signature");
  if (svcSig) {
    const verified = verifyServiceHeader(svcSig);
    if (verified.valid) {
      return {
        ok: true,
        via: "service",
        actor: `service:${verified.sourceModule}`,
      };
    }
    return {
      ok: false,
      response: withJson({ error: "Invalid service-to-service signature." }, 401),
    };
  }

  const auth = authenticateRequest(request, requiredPlatform);
  if (!auth.ok) return auth;
  return { ok: true, via: "user", actor: auth.claims.email };
}

const STANDALONE_ASSIGNABLE_ROLES: EcosystemRole[] = [
  "admin",
  "manager",
  "finance_officer",
  "sales_agent",
  "call_operator",
  "auditor",
];

function buildAuthCookieResponse(
  platform: ModuleId,
  payload: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    issuedForPlatform: PlatformScope;
    user: unknown;
  },
  rememberMe = true
): NextResponse {
  const response = withJson(payload);
  response.cookies.set(getSessionCookieName(platform), payload.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    ...(rememberMe ? { maxAge: payload.expiresIn } : {}),
  });
  return response;
}

export async function handlePlatformLogin(
  request: Request,
  platform: ModuleId
): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      password?: string;
      rememberMe?: boolean;
      ssoToken?: string;
    };

    if (body.ssoToken) {
      let exchanged;
      try {
        exchanged = getCentralAuthEngine().exchangeSsoToken(body.ssoToken, platform);
      } catch {
        exchanged = getLocalPillarAuthEngine(platform).exchangeSsoToken(
          body.ssoToken,
          platform
        );
      }
      if (!exchanged.ok) {
        return withJson({ error: exchanged.error }, exchanged.status);
      }
      return buildAuthCookieResponse(platform, exchanged);
    }

    const identifier = body.username || body.email;
    if (!identifier || !body.password) {
      return withJson({ error: "Username/email and password are required." }, 400);
    }

    let res;
    try {
      res = getCentralAuthEngine().login(identifier, body.password, platform);
    } catch {
      res = getLocalPillarAuthEngine(platform).login(identifier, body.password, platform);
    }

    if (!res.ok) return withJson({ error: res.error }, res.status);
    return buildAuthCookieResponse(platform, res, body.rememberMe !== false);
  } catch (err) {
    return handleRouteError(err);
  }
}

export function handlePlatformMeGet(
  request: Request,
  platform: ModuleId
): NextResponse {
  const auth = authenticateRequest(request, platform);
  if (!auth.ok) return auth.response;

  let userSummary = null;
  try {
    userSummary =
      getCentralAuthEngine()
        .listUsers()
        .find((u) => u.id === auth.claims.sub) || null;
  } catch {
    userSummary =
      getLocalPillarAuthEngine(platform)
        .listUsers()
        .find((u) => u.id === auth.claims.sub) || null;
  }

  return withJson({
    platform,
    issuedForPlatform: auth.claims.issuedForPlatform || platform,
    user: userSummary || {
      id: auth.claims.sub,
      email: auth.claims.email,
      fullName: auth.claims.fullName,
      role: auth.claims.role,
      organizationId: auth.claims.organizationId,
      allowedPlatforms: auth.claims.allowedPlatforms,
    },
    claims: auth.claims,
  });
}

export function handlePlatformMeDelete(
  request: Request,
  platform: ModuleId
): NextResponse {
  const token = extractBearerToken(
    request.headers.get("authorization"),
    request.headers.get("cookie"),
    platform
  );
  const url = new URL(request.url);
  const ssoLogout = url.searchParams.get("ssoLogout") === "true";

  if (token) {
    try {
      const central = getCentralAuthEngine();
      if (ssoLogout) {
        const claims = verifyJwtStateless(token);
        if (claims) central.revokeAllUserSessions(claims.sub);
      } else {
        central.revoke(token);
      }
    } catch {
      const local = getLocalPillarAuthEngine(platform);
      if (ssoLogout) {
        const claims = verifyJwtStateless(token);
        if (claims) local.revokeAllUserSessions(claims.sub);
      } else {
        local.revoke(token);
      }
    }
  }

  const response = withJson({ loggedOut: true, platform, ssoLogout });
  response.cookies.delete(getSessionCookieName(platform));
  return response;
}

export async function handlePlatformPasswordResetRequest(
  request: Request,
  platform: ModuleId
): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
    };
    const identifier = body.username || body.email;
    if (!identifier) {
      return withJson({ error: "Account username or email is required." }, 400);
    }

    let res;
    try {
      res = getCentralAuthEngine().requestPasswordReset(identifier, platform);
    } catch {
      res = getLocalPillarAuthEngine(platform).requestPasswordReset(identifier, platform);
    }
    if (!res.ok) {
      return withJson({ error: res.error }, res.status);
    }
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

export async function handlePlatformPasswordResetComplete(
  request: Request,
  platform: ModuleId
): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      resetToken?: string;
      newPassword?: string;
    };
    const identifier = body.username || body.email;
    if (!identifier || !body.resetToken || !body.newPassword) {
      return withJson(
        { error: "username/email, resetToken, and newPassword are required." },
        400
      );
    }

    let res;
    try {
      res = getCentralAuthEngine().completePasswordReset(
        identifier,
        body.resetToken,
        body.newPassword,
        platform
      );
    } catch {
      res = getLocalPillarAuthEngine(platform).completePasswordReset(
        identifier,
        body.resetToken,
        body.newPassword,
        platform
      );
    }
    if (!res.ok) {
      return withJson({ error: res.error }, res.status);
    }
    return withJson({ ok: true, platform });
  } catch (err) {
    return handleRouteError(err);
  }
}

export function handlePlatformUsersGet(
  request: Request,
  platform: ModuleId
): NextResponse {
  const auth = authenticateRequest(request, platform, ["super_admin", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    let users;
    try {
      users = getCentralAuthEngine().listUsers(platform);
    } catch {
      users = getLocalPillarAuthEngine(platform).listUsers(platform);
    }
    return withJson({ platform, users });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function handlePlatformUsersPost(
  request: Request,
  platform: ModuleId
): Promise<NextResponse> {
  const auth = authenticateRequest(request, platform, ["super_admin", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      fullName?: string;
      password?: string;
      role?: EcosystemRole;
    };

    if (!body.email || !body.fullName || !body.password || body.password.length < 4) {
      return withJson(
        { error: "Valid email, fullName, and password (min 4 chars) are required." },
        400
      );
    }
    const requestedRole: EcosystemRole = body.role || "auditor";
    if (!STANDALONE_ASSIGNABLE_ROLES.includes(requestedRole)) {
      return withJson(
        { error: `Role '${requestedRole}' cannot be provisioned from ${platform.toUpperCase()} portal.` },
        403
      );
    }

    const input = {
      username: body.username,
      email: body.email,
      fullName: body.fullName,
      password: body.password,
      role: requestedRole,
      allowedPlatforms: [platform] as ModuleId[],
    };

    let created;
    try {
      created = getCentralAuthEngine().createUser(input);
      try {
        getLocalPillarAuthEngine(platform).createUser(input);
      } catch {
        // Ignore if local mirror unavailable or already seeded
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create user";
      if (msg.includes("already exists")) {
        return withJson({ error: msg }, 409);
      }
      created = getLocalPillarAuthEngine(platform).createUser(input);
    }

    return withJson({ platform, user: created }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function handlePlatformUsersPatch(
  request: Request,
  platform: ModuleId
): Promise<NextResponse> {
  const auth = authenticateRequest(request, platform, ["super_admin", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      role?: EcosystemRole;
      isActive?: boolean;
    };
    if (!body.userId) {
      return withJson({ error: "userId is required." }, 400);
    }

    let engine;
    try {
      engine = getCentralAuthEngine();
      engine.listUsers();
    } catch {
      engine = getLocalPillarAuthEngine(platform);
    }

    const target = engine.listUsers(platform).find((u) => u.id === body.userId);
    if (!target) {
      return withJson({ error: `User not found in ${platform.toUpperCase()} scope.` }, 404);
    }

    let updated = target;
    if (body.role !== undefined) {
      if (!STANDALONE_ASSIGNABLE_ROLES.includes(body.role)) {
        return withJson({ error: "Invalid assignable role." }, 400);
      }
      updated =
        engine.updateUserPermissions(target.id, target.allowedPlatforms, body.role) ||
        updated;
    }
    if (typeof body.isActive === "boolean") {
      updated = engine.setUserActive(target.id, body.isActive) || updated;
    }
    return withJson({ platform, user: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
