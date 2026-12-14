import type { ModuleId } from "./module";

export type PlatformScope = ModuleId;

export type EcosystemRole =
  | "super_admin"
  | "admin"
  | "manager"
  | "sales_agent"
  | "finance_officer"
  | "call_operator"
  | "auditor";

export interface AuthUserSummary {
  id: string;
  username?: string;
  email: string;
  fullName: string;
  role: EcosystemRole;
  organizationId: string;
  organizationName: string;
  allowedPlatforms: PlatformScope[];
  isActive: boolean;
}

export interface SsoTokenClaims {
  sub: string;
  username?: string;
  email: string;
  fullName: string;
  role: EcosystemRole;
  organizationId: string;
  allowedPlatforms: PlatformScope[];
  issuedForPlatform?: PlatformScope;
  jti: string;
  tokenType: "access" | "refresh";
  iat: number;
  exp: number;
}
