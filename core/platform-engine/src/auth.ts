import crypto from "crypto";
import type {
  AuthUserSummary,
  EcosystemRole,
  ModuleId,
  PlatformScope,
  SsoTokenClaims,
} from "@platform/contracts";
import { getAuthSecret, getServiceSecret } from "./config";
import { PersistentJsonStore } from "./store";

export interface StoredUserRecord extends AuthUserSummary {
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface ResetTokenRecord {
  userId: string;
  email: string;
  platform: PlatformScope;
  tokenHash: string;
  expiresAt: number;
}

interface AuthDatabase {
  users: StoredUserRecord[];
  revokedJtis: Record<string, string>;
  refreshTokens: Record<
    string,
    { userId: string; platform: PlatformScope; expiresAt: number }
  >;
  activeSessions: Record<
    string,
    { userId: string; platform: PlatformScope; expiresAt: number }
  >;
  resetTokens: Record<string, ResetTokenRecord>;
}

export function getSessionCookieName(platform: PlatformScope): string {
  switch (platform) {
    case "erp":
      return "nexus_erp_session";
    case "crm":
      return "nexus_crm_session";
    case "teli":
      return "nexus_teli_session";
    default:
      return "nexus_unified_session";
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hash] = storedHash.split(":");
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

function signJwt(claims: SsoTokenClaims): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64UrlEncode(JSON.stringify(claims));
  const sig = base64UrlEncode(
    crypto
      .createHmac("sha256", getAuthSecret())
      .update(`${header}.${payload}`)
      .digest()
  );
  return `${header}.${payload}.${sig}`;
}

export function verifyJwtStateless(token: string): SsoTokenClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expectedSig = base64UrlEncode(
      crypto
        .createHmac("sha256", getAuthSecret())
        .update(`${header}.${payload}`)
        .digest()
    );
    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const claims = JSON.parse(base64UrlDecode(payload)) as SsoTokenClaims;
    const now = Math.floor(Date.now() / 1000);
    if (claims.exp < now) return null;
    return claims;
  } catch {
    return null;
  }
}

export function signServiceHeader(sourceModule: ModuleId): string {
  const timestamp = String(Date.now());
  const sig = crypto
    .createHmac("sha256", getServiceSecret())
    .update(`${sourceModule}:${timestamp}`)
    .digest("hex");
  return `${sourceModule}:${timestamp}:${sig}`;
}

export function verifyServiceHeader(
  headerValue: string | null | undefined,
  maxAgeMs = 300_000
): { valid: boolean; sourceModule?: ModuleId } {
  if (!headerValue) return { valid: false };
  const [sourceModule, tsStr, sig] = headerValue.split(":");
  if (!sourceModule || !tsStr || !sig) return { valid: false };
  const ts = Number(tsStr);
  if (Number.isNaN(ts) || Math.abs(Date.now() - ts) > maxAgeMs) {
    return { valid: false };
  }
  const expected = crypto
    .createHmac("sha256", getServiceSecret())
    .update(`${sourceModule}:${tsStr}`)
    .digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  return { valid: true, sourceModule: sourceModule as ModuleId };
}

function buildRequiredSeedRecords(filterPlatform?: PlatformScope): StoredUserRecord[] {
  const now = new Date().toISOString();
  const orgId = "00000000-0000-0000-0000-000000000001";
  const orgName = "Acme Global Solutions";
  const defaultPass = process.env.NEXUS_DEFAULT_PASSWORD || "NexusPass#2026";
  const defaultHash = hashPassword(defaultPass);
  const pinPass = process.env.NEXUS_PORTAL_PASSWORD || "7788";
  const pinHash = hashPassword(pinPass);

  const mkUser = (
    id: string,
    email: string,
    fullName: string,
    role: EcosystemRole,
    allowedPlatforms: PlatformScope[],
    username?: string,
    passwordHash = defaultHash,
    isActive = true
  ): StoredUserRecord => ({
    id,
    username,
    email,
    fullName,
    role,
    organizationId: orgId,
    organizationName: orgName,
    allowedPlatforms,
    isActive,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  });

  const allUsers: StoredUserRecord[] = [
    mkUser(
      "99999999-9999-9999-9999-999999999999",
      "suspended@nexus.internal",
      "Suspended User Account",
      "admin",
      ["erp", "crm", "teli"],
      "suspended",
      pinHash,
      false
    ),
    mkUser(
      "22222222-2222-2222-2222-222222222211",
      "erp11@nexus.internal",
      "ERP Portal Admin (erp11)",
      "admin",
      ["erp"],
      "erp11",
      pinHash
    ),
    mkUser(
      "33333333-3333-3333-3333-333333333311",
      "crm11@nexus.internal",
      "CRM Portal Admin (crm11)",
      "admin",
      ["crm"],
      "crm11",
      pinHash
    ),
    mkUser(
      "44444444-4444-4444-4444-444444444411",
      "teli11@nexus.internal",
      "TELI Portal Admin (teli11)",
      "admin",
      ["teli"],
      "teli11",
      pinHash
    ),
    mkUser(
      "11111111-1111-1111-1111-111111111111",
      "superadmin@nexus.internal",
      "Alex Morgan (Super Admin)",
      "super_admin",
      ["erp", "crm", "teli", "unified"]
    ),
    mkUser(
      "22222222-2222-2222-2222-222222222222",
      "erp.admin@nexus.internal",
      "Elena Vance (ERP Finance)",
      "finance_officer",
      ["erp"]
    ),
    mkUser(
      "22222222-2222-2222-2222-222222222229",
      "erp.controller@nexus.internal",
      "David Park (ERP Controller)",
      "admin",
      ["erp"]
    ),
    mkUser(
      "33333333-3333-3333-3333-333333333333",
      "crm.agent@nexus.internal",
      "Marcus Chen (CRM Sales)",
      "sales_agent",
      ["crm"]
    ),
    mkUser(
      "33333333-3333-3333-3333-333333333339",
      "crm.manager@nexus.internal",
      "Clara Lin (CRM Admin)",
      "admin",
      ["crm"]
    ),
    mkUser(
      "44444444-4444-4444-4444-444444444444",
      "teli.ops@nexus.internal",
      "Priya Nair (TELI Operations)",
      "call_operator",
      ["teli"]
    ),
    mkUser(
      "44444444-4444-4444-4444-444444444449",
      "teli.supervisor@nexus.internal",
      "Arjun Rao (TELI Admin)",
      "admin",
      ["teli"]
    ),
    mkUser(
      "55555555-5555-5555-5555-555555555555",
      "manager@nexus.internal",
      "Jordan Taylor (Operations Manager)",
      "manager",
      ["erp", "crm", "teli", "unified"]
    ),
  ];

  return filterPlatform
    ? allUsers.filter(
        (u) =>
          u.role === "super_admin" ||
          u.allowedPlatforms.includes(filterPlatform)
      )
    : allUsers;
}

function buildSeedUsers(filterPlatform?: PlatformScope): AuthDatabase {
  return {
    users: buildRequiredSeedRecords(filterPlatform),
    revokedJtis: {},
    refreshTokens: {},
    activeSessions: {},
    resetTokens: {},
  };
}

export class AuthEngine {
  private readonly store: PersistentJsonStore<AuthDatabase>;
  private readonly seedFilterPlatform?: PlatformScope;

  constructor(
    storeRelativePath = "auth/users.json",
    serviceName = "auth",
    seedFilterPlatform?: PlatformScope
  ) {
    this.seedFilterPlatform = seedFilterPlatform;
    this.store = new PersistentJsonStore<AuthDatabase>(
      storeRelativePath,
      serviceName,
      () => buildSeedUsers(seedFilterPlatform)
    );
  }

  private ensureRequiredUsers(): AuthDatabase {
    const db = this.store.read();
    const required = buildRequiredSeedRecords(this.seedFilterPlatform);
    const missing = required.filter(
      (req) =>
        !db.users.some(
          (u) =>
            u.email.toLowerCase() === req.email.toLowerCase() ||
            (req.username &&
              u.username?.toLowerCase() === req.username.toLowerCase())
        )
    );
    if (missing.length === 0) return db;
    return this.store.update((state) => {
      for (const req of missing) {
        if (
          !state.users.some(
            (u) => u.email.toLowerCase() === req.email.toLowerCase()
          )
        ) {
          state.users.unshift(req);
        }
      }
    });
  }

  private findUserByIdentifier(
    users: StoredUserRecord[],
    identifier: string
  ): StoredUserRecord | undefined {
    const clean = identifier.trim().toLowerCase();
    return users.find(
      (u) =>
        u.username?.toLowerCase() === clean ||
        u.email.toLowerCase() === clean
    );
  }

  public toSummary(u: StoredUserRecord): AuthUserSummary {
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      organizationId: u.organizationId,
      organizationName: u.organizationName,
      allowedPlatforms: u.allowedPlatforms,
      isActive: u.isActive,
    };
  }

  public listUsers(platformFilter?: PlatformScope): AuthUserSummary[] {
    const users = this.ensureRequiredUsers().users;
    const filtered = platformFilter
      ? users.filter((u) => u.allowedPlatforms.includes(platformFilter))
      : users;
    return filtered.map((u) => this.toSummary(u));
  }

  public issueTokensForUser(
    user: StoredUserRecord,
    issuedForPlatform: PlatformScope = "unified"
  ): {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    issuedForPlatform: PlatformScope;
    user: AuthUserSummary;
  } {
    const now = Math.floor(Date.now() / 1000);
    const accessExp = now + 900; // 15 min
    const refreshExp = now + 86400 * 7; // 7 days
    const jti = crypto.randomUUID();
    const refreshJti = crypto.randomUUID();

    const accessToken = signJwt({
      sub: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      organizationId: user.organizationId,
      allowedPlatforms: user.allowedPlatforms,
      issuedForPlatform,
      jti,
      tokenType: "access",
      iat: now,
      exp: accessExp,
    });

    const refreshToken = signJwt({
      sub: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      organizationId: user.organizationId,
      allowedPlatforms: user.allowedPlatforms,
      issuedForPlatform,
      jti: refreshJti,
      tokenType: "refresh",
      iat: now,
      exp: refreshExp,
    });

    this.store.update((db) => {
      db.activeSessions = db.activeSessions || {};
      db.activeSessions[jti] = {
        userId: user.id,
        platform: issuedForPlatform,
        expiresAt: accessExp,
      };
      db.refreshTokens[refreshJti] = {
        userId: user.id,
        platform: issuedForPlatform,
        expiresAt: refreshExp,
      };
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 900,
      issuedForPlatform,
      user: this.toSummary(user),
    };
  }

  public login(
    identifier: string,
    password: string,
    targetPlatform?: PlatformScope
  ):
    | {
        ok: true;
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
        issuedForPlatform: PlatformScope;
        user: AuthUserSummary;
      }
    | { ok: false; status: number; error: string } {
    const db = this.ensureRequiredUsers();
    const user = this.findUserByIdentifier(db.users, identifier);
    if (!user) {
      return { ok: false, status: 401, error: "Invalid username/email or password." };
    }
    if (!user.isActive) {
      return { ok: false, status: 403, error: "Account is suspended or inactive." };
    }
    if (!verifyPassword(password, user.passwordHash)) {
      return { ok: false, status: 401, error: "Invalid credentials." };
    }
    if (
      targetPlatform &&
      user.role !== "super_admin" &&
      !user.allowedPlatforms.includes(targetPlatform)
    ) {
      return {
        ok: false,
        status: 403,
        error: `User '${user.username || user.email}' is not authorized for platform '${targetPlatform}'.`,
      };
    }

    return {
      ok: true,
      ...this.issueTokensForUser(user, targetPlatform || "unified"),
    };
  }

  /**
   * Optional SSO exchange: given a valid Unified SSO token (or token already permitted
   * for targetPlatform), mint a dedicated platform-scoped session token so logging out of
   * that platform does not revoke sessions on other platforms.
   */
  public exchangeSsoToken(
    ssoToken: string,
    targetPlatform: PlatformScope
  ):
    | {
        ok: true;
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
        issuedForPlatform: PlatformScope;
        user: AuthUserSummary;
      }
    | { ok: false; status: number; error: string } {
    const verified = this.verifyAccessToken(ssoToken, targetPlatform);
    if (!verified.ok) return verified;
    const db = this.store.read();
    const user = db.users.find((u) => u.id === verified.claims.sub && u.isActive);
    if (!user) {
      return { ok: false, status: 401, error: "User not found or inactive." };
    }
    return {
      ok: true,
      ...this.issueTokensForUser(user, targetPlatform),
    };
  }

  public refresh(
    refreshToken: string,
    expectedPlatform?: PlatformScope
  ):
    | {
        ok: true;
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
        issuedForPlatform: PlatformScope;
        user: AuthUserSummary;
      }
    | { ok: false; status: number; error: string } {
    const claims = verifyJwtStateless(refreshToken);
    if (!claims || claims.tokenType !== "refresh") {
      return { ok: false, status: 401, error: "Invalid or expired refresh token." };
    }
    const db = this.store.read();
    if (db.revokedJtis[claims.jti] || !db.refreshTokens[claims.jti]) {
      return { ok: false, status: 401, error: "Refresh token has been revoked." };
    }
    const user = db.users.find((u) => u.id === claims.sub && u.isActive);
    if (!user) {
      return { ok: false, status: 401, error: "User not found or inactive." };
    }
    const platform = expectedPlatform || claims.issuedForPlatform || "unified";
    this.store.update((state) => {
      delete state.refreshTokens[claims.jti];
      state.revokedJtis[claims.jti] = new Date().toISOString();
    });
    return { ok: true, ...this.issueTokensForUser(user, platform) };
  }

  /**
   * Logs out ONLY the single token/session (does NOT revoke other platform sessions).
   */
  public revoke(token: string): boolean {
    const claims = verifyJwtStateless(token);
    if (!claims) return false;
    this.store.update((state) => {
      state.revokedJtis[claims.jti] = new Date().toISOString();
      delete state.refreshTokens[claims.jti];
      if (state.activeSessions) delete state.activeSessions[claims.jti];
    });
    return true;
  }

  /**
   * Explicit Centralized SSO Logout: revokes ALL sessions across all platforms for this user.
   */
  public revokeAllUserSessions(userId: string): number {
    let count = 0;
    const now = new Date().toISOString();
    this.store.update((state) => {
      for (const [jti, sess] of Object.entries(state.activeSessions || {})) {
        if (sess.userId === userId) {
          state.revokedJtis[jti] = now;
          delete state.activeSessions[jti];
          count++;
        }
      }
      for (const [rjti, rt] of Object.entries(state.refreshTokens || {})) {
        if (rt.userId === userId) {
          state.revokedJtis[rjti] = now;
          delete state.refreshTokens[rjti];
          count++;
        }
      }
    });
    return count;
  }

  public requestPasswordReset(
    identifier: string,
    platform: PlatformScope
  ):
    | { ok: true; resetToken: string; expiresAt: string }
    | { ok: false; status: number; error: string } {
    const db = this.ensureRequiredUsers();
    const found = this.findUserByIdentifier(db.users, identifier);
    const user = found && found.isActive ? found : undefined;
    if (!user) {
      return { ok: false, status: 404, error: "Account not found." };
    }
    if (
      user.role !== "super_admin" &&
      !user.allowedPlatforms.includes(platform)
    ) {
      return {
        ok: false,
        status: 403,
        error: `Account is not registered for '${platform}' platform access.`,
      };
    }

    const rawToken = crypto.randomBytes(16).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    const expiresAtMs = Date.now() + 15 * 60_000;

    this.store.update((state) => {
      state.resetTokens = state.resetTokens || {};
      state.resetTokens[`${platform}:${user.email}`] = {
        userId: user.id,
        email: user.email,
        platform,
        tokenHash,
        expiresAt: expiresAtMs,
      };
    });

    return {
      ok: true,
      resetToken: rawToken,
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  public completePasswordReset(
    identifier: string,
    resetToken: string,
    newPassword: string,
    platform: PlatformScope
  ): { ok: true } | { ok: false; status: number; error: string } {
    if (!newPassword || newPassword.length < 4) {
      return {
        ok: false,
        status: 400,
        error: "New password must be at least 4 characters.",
      };
    }

    const db = this.ensureRequiredUsers();
    const matchedUser = this.findUserByIdentifier(db.users, identifier);
    const lookupKey = matchedUser
      ? `${platform}:${matchedUser.email}`
      : `${platform}:${identifier.trim().toLowerCase()}`;
    const rec = db.resetTokens?.[lookupKey];
    if (!rec || rec.platform !== platform || rec.expiresAt < Date.now()) {
      return {
        ok: false,
        status: 400,
        error: "Invalid or expired password reset token for this platform.",
      };
    }

    const providedHash = crypto
      .createHash("sha256")
      .update(resetToken.trim())
      .digest("hex");
    if (providedHash !== rec.tokenHash) {
      return { ok: false, status: 400, error: "Invalid password reset token." };
    }

    this.store.update((state) => {
      const target = state.users.find((u) => u.id === rec.userId);
      if (target) {
        target.passwordHash = hashPassword(newPassword);
        target.updatedAt = new Date().toISOString();
      }
      if (state.resetTokens) {
        delete state.resetTokens[lookupKey];
      }
    });

    return { ok: true };
  }

  public verifyAccessToken(
    token: string,
    requiredPlatform?: PlatformScope,
    requiredRoles?: EcosystemRole[]
  ):
    | { ok: true; claims: SsoTokenClaims }
    | { ok: false; status: number; error: string } {
    const claims = verifyJwtStateless(token);
    if (!claims || claims.tokenType !== "access") {
      return { ok: false, status: 401, error: "Invalid or expired access token." };
    }

    try {
      const db = this.store.read();
      if (db.revokedJtis[claims.jti]) {
        return { ok: false, status: 401, error: "Session has been revoked." };
      }
      const dbUser = db.users.find((u) => u.id === claims.sub);
      if (dbUser && !dbUser.isActive) {
        return { ok: false, status: 403, error: "Account has been suspended or deactivated." };
      }
    } catch {
      // Stateless HMAC verification continues if central auth DB is temporarily unreachable
    }

    // Platform isolation check:
    // A token issued specifically for ERP cannot be used on CRM/TELI (unless explicitly SSO-issued via 'unified').
    if (
      requiredPlatform &&
      claims.issuedForPlatform &&
      claims.issuedForPlatform !== "unified" &&
      claims.issuedForPlatform !== requiredPlatform
    ) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: session was issued for '${claims.issuedForPlatform}' and cannot access '${requiredPlatform}'.`,
      };
    }

    if (
      requiredPlatform &&
      claims.role !== "super_admin" &&
      !claims.allowedPlatforms.includes(requiredPlatform)
    ) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: platform '${requiredPlatform}' is not assigned to your account.`,
      };
    }

    if (
      requiredRoles &&
      requiredRoles.length > 0 &&
      !requiredRoles.includes(claims.role)
    ) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: role '${claims.role}' lacks required permissions (${requiredRoles.join(", ")}).`,
      };
    }

    return { ok: true, claims };
  }

  public createUser(input: {
    email: string;
    username?: string;
    fullName: string;
    password: string;
    role: EcosystemRole;
    allowedPlatforms: PlatformScope[];
    organizationId?: string;
    organizationName?: string;
  }): AuthUserSummary {
    const now = new Date().toISOString();
    const cleanUsername = input.username?.trim().toLowerCase();
    const record: StoredUserRecord = {
      id: crypto.randomUUID(),
      username: cleanUsername || undefined,
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName,
      role: input.role,
      organizationId:
        input.organizationId || "00000000-0000-0000-0000-000000000001",
      organizationName: input.organizationName || "Acme Global Solutions",
      allowedPlatforms: input.allowedPlatforms,
      isActive: true,
      passwordHash: hashPassword(input.password),
      createdAt: now,
      updatedAt: now,
    };
    this.store.update((db) => {
      if (db.users.some((u) => u.email === record.email)) {
        throw new Error(`User with email '${record.email}' already exists.`);
      }
      db.users.push(record);
    });
    return this.toSummary(record);
  }

  public updateUserPermissions(
    userId: string,
    allowedPlatforms: PlatformScope[],
    role?: EcosystemRole
  ): AuthUserSummary | null {
    let updated: StoredUserRecord | null = null;
    this.store.update((db) => {
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      target.allowedPlatforms = allowedPlatforms;
      if (role) target.role = role;
      target.updatedAt = new Date().toISOString();
      updated = target;
    });
    return updated ? this.toSummary(updated) : null;
  }

  public setUserActive(userId: string, isActive: boolean): AuthUserSummary | null {
    let updated: StoredUserRecord | null = null;
    this.store.update((db) => {
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      target.isActive = isActive;
      target.updatedAt = new Date().toISOString();
      updated = target;
    });
    if (updated && !isActive) {
      this.revokeAllUserSessions(userId);
    }
    return updated ? this.toSummary(updated) : null;
  }
}

export function extractBearerToken(
  authHeader: string | null | undefined,
  cookieHeader?: string | null,
  platform: PlatformScope = "unified"
): string | null {
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  if (cookieHeader) {
    const cookieName = getSessionCookieName(platform);
    const match = cookieHeader
      .split(";")
      .map((p) => p.trim())
      .find((p) => p.startsWith(`${cookieName}=`));
    if (match) {
      return decodeURIComponent(match.split("=").slice(1).join("="));
    }
  }
  return null;
}

export function getCentralAuthEngine(): AuthEngine {
  return new AuthEngine("auth/users.json", "auth");
}

export function getLocalPillarAuthEngine(pillar: ModuleId): AuthEngine {
  return new AuthEngine(`${pillar}/local_users.json`, `${pillar}_auth`, pillar);
}
