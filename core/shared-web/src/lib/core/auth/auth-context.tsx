"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  UserRole,
  type AppPillar,
  resolveActivePlatformScope,
} from "@/lib/core/permissions";

export interface UserIdentity {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  role: UserRole;
  planTier: string;
}

export interface BusinessUnit {
  id: string;
  name: string;
  code: string;
  region: string;
}

export interface AuthProviderStatus {
  status: "Configured" | "NotConfigured";
  details: {
    provider: string;
    project_id?: string;
    missing_keys?: string[];
    instruction?: string;
  };
}

interface AuthContextType {
  user: UserIdentity | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  accessToken: string | null;
  allowedPlatforms: string[];
  activeOrg: Organization;
  activeBusinessUnit: BusinessUnit | null;
  availableOrgs: Organization[];
  availableBusinessUnits: BusinessUnit[];
  providerStatus: AuthProviderStatus;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  switchOrganization: (orgId: string) => Promise<void>;
  switchBusinessUnit: (unitId: string) => Promise<void>;
  login: (role?: UserRole, customEmail?: string, customName?: string) => Promise<void>;
  loginWithCredentials: (
    email: string,
    password: string,
    platformOverride?: AppPillar,
    rememberMe?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: (options?: { ssoLogout?: boolean; platform?: AppPillar }) => void;
}

const defaultOrg: Organization = {
  id: "00000000-0000-0000-0000-000000000001",
  name: "Acme Global Solutions",
  slug: "acme-global",
  role: "admin",
  planTier: "Enterprise",
};

const defaultBusinessUnit: BusinessUnit = {
  id: "22222222-2222-2222-2222-222222222221",
  name: "North America Operations",
  code: "NA-OPS",
  region: "US / CA",
};

const defaultAvailableOrgs: Organization[] = [
  defaultOrg,
  {
    id: "00000000-0000-0000-0000-000000000002",
    name: "Nexus Industrial Corp",
    slug: "nexus-ind",
    role: "admin",
    planTier: "Enterprise Scale",
  },
  {
    id: "00000000-0000-0000-0000-000000000003",
    name: "Vance Technologies Ltd",
    slug: "vance-tech",
    role: "manager",
    planTier: "Growth Pro",
  },
];

const defaultAvailableBusinessUnits: BusinessUnit[] = [
  defaultBusinessUnit,
  {
    id: "22222222-2222-2222-2222-222222222222",
    name: "EMEA Enterprise",
    code: "EMEA-ENT",
    region: "EU / UK",
  },
  {
    id: "22222222-2222-2222-2222-222222222223",
    name: "APAC & Emerging Markets",
    code: "APAC",
    region: "SG / JP",
  },
];

const defaultProviderStatus: AuthProviderStatus = {
  status: "Configured",
  details: {
    provider: "NEXUS Platform Identity (HMAC-SHA256 JWT)",
    project_id: "nexus-independent-auth",
    instruction: "Per-platform isolated authentication and optional SSO active.",
  },
};

export const defaultUser: UserIdentity = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "superadmin@nexus.internal",
  fullName: "Alex Morgan",
};

function getPillarStoragePrefix(pillarOverride?: AppPillar): string {
  const pillar = pillarOverride || (process.env.NEXT_PUBLIC_APP_PILLAR as AppPillar | undefined) || "core";
  return `nexus_${pillar}_`;
}

function toApiPlatform(pillar: AppPillar): "erp" | "crm" | "teli" | "unified" {
  return pillar === "core" ? "unified" : pillar;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const activePlatform = resolveActivePlatformScope(pathname);
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [activeOrg, setActiveOrg] = useState<Organization>(defaultOrg);
  const [activeBusinessUnit, setActiveBusinessUnit] = useState<BusinessUnit | null>(defaultBusinessUnit);
  const [availableOrgs] = useState<Organization[]>(defaultAvailableOrgs);
  const [availableBusinessUnits] = useState<BusinessUnit[]>(defaultAvailableBusinessUnits);
  const [providerStatus] = useState<AuthProviderStatus>(defaultProviderStatus);
  const [currentRole, setCurrentRole] = useState<UserRole>("admin");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [allowedPlatforms, setAllowedPlatforms] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Restore ONLY this active platform's isolated session (never auto-login unauthenticated browsers)
  useEffect(() => {
    let active = true;
    const prefix = getPillarStoragePrefix(activePlatform);
    const apiPlatform = toApiPlatform(activePlatform);
    setIsLoading(true);

    async function hydrateSession() {
      try {
        const isLoggedOut = localStorage.getItem(`${prefix}logged_out`) === "true";
        if (isLoggedOut) {
          if (active) {
            setUser(null);
            setAccessToken(null);
            setAllowedPlatforms([]);
            setIsLoading(false);
          }
          return;
        }

        const savedToken = localStorage.getItem(`${prefix}access_token`);
        const headers: Record<string, string> = {};
        if (savedToken) headers["Authorization"] = `Bearer ${savedToken}`;

        const meRes = await fetch(`/api/auth/me?platform=${apiPlatform}`, { headers });
        if (meRes.ok) {
          const data = await meRes.json();
          const u = data.user || {};
          const identity: UserIdentity = {
            id: u.sub || u.id,
            email: u.email,
            fullName: u.fullName || u.email,
          };
          const role = (u.role as UserRole) || "admin";
          const platforms = (u.allowedPlatforms as string[]) || [];
          if (active) {
            setUser(identity);
            setCurrentRole(role);
            setAllowedPlatforms(platforms);
            if (savedToken) setAccessToken(savedToken);
            setActiveOrg((prev) => ({ ...prev, role }));
          }
          return;
        }

        // Cookie may have been cleared or token belongs to a different platform -> require login
        if (active) {
          setUser(null);
          setAccessToken(null);
          setAllowedPlatforms([]);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, [activePlatform]);

  const switchOrganization = async (orgId: string) => {
    setIsLoading(true);
    try {
      const target = availableOrgs.find((o) => o.id === orgId);
      if (target) {
        setActiveOrg(target);
        setCurrentRole(target.role);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const switchBusinessUnit = async (unitId: string) => {
    setIsLoading(true);
    try {
      const target = availableBusinessUnits.find((u) => u.id === unitId);
      if (target) {
        setActiveBusinessUnit(target);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithCredentials = async (
    email: string,
    password: string,
    platformOverride?: AppPillar,
    rememberMe = true
  ): Promise<{ ok: boolean; error?: string }> => {
    setIsLoading(true);
    const targetPillar = platformOverride || activePlatform;
    const prefix = getPillarStoragePrefix(targetPillar);
    const apiPlatform = toApiPlatform(targetPillar);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: email,
          email,
          password,
          platform: apiPlatform,
          rememberMe,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || "Authentication failed" };
      }
      const userData: UserIdentity = {
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.fullName,
      };
      setUser(userData);
      setAccessToken(data.accessToken);
      setAllowedPlatforms(data.user.allowedPlatforms || []);
      setCurrentRole(data.user.role);
      setActiveOrg({ ...defaultOrg, role: data.user.role });
      try {
        localStorage.setItem(`${prefix}auth_user`, JSON.stringify(userData));
        localStorage.setItem(`${prefix}auth_role`, data.user.role);
        localStorage.setItem(`${prefix}access_token`, data.accessToken);
        localStorage.setItem(
          `${prefix}allowed_platforms`,
          JSON.stringify(data.user.allowedPlatforms || [])
        );
        localStorage.removeItem(`${prefix}logged_out`);
      } catch {}
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Network error",
      };
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (role: UserRole = "admin", customEmail?: string, customName?: string) => {
    setIsLoading(true);
    const prefix = getPillarStoragePrefix();
    try {
      const email = customEmail || "superadmin@nexus.internal";
      const name = customName || email.split("@")[0].replace(".", " ");
      const userData: UserIdentity = {
        id: "11111111-1111-1111-1111-111111111111",
        email,
        fullName: name,
      };
      setUser(userData);
      setCurrentRole(role);
      setActiveOrg({ ...defaultOrg, role });
      try {
        localStorage.setItem(`${prefix}auth_user`, JSON.stringify(userData));
        localStorage.setItem(`${prefix}auth_role`, role);
        localStorage.removeItem(`${prefix}logged_out`);
      } catch {}
    } finally {
      setIsLoading(false);
    }
  };

  const logout = (options?: { ssoLogout?: boolean; platform?: AppPillar }) => {
    const targetPillar = options?.platform || activePlatform;
    const prefix = getPillarStoragePrefix(targetPillar);
    const apiPlatform = toApiPlatform(targetPillar);
    const token = accessToken;
    setUser(null);
    setAccessToken(null);
    setAllowedPlatforms([]);
    const ssoParam = options?.ssoLogout ? "&ssoLogout=true" : "";
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    fetch(`/api/auth/me?platform=${apiPlatform}${ssoParam}`, {
      method: "DELETE",
      headers,
    }).catch(() => {});
    const prefixes = options?.ssoLogout
      ? (["core", "erp", "crm", "teli"] as AppPillar[]).map((p) =>
          getPillarStoragePrefix(p)
        )
      : [prefix];
    for (const pfx of prefixes) {
      try {
        localStorage.removeItem(`${pfx}auth_user`);
        localStorage.removeItem(`${pfx}auth_role`);
        localStorage.removeItem(`${pfx}access_token`);
        localStorage.removeItem(`${pfx}allowed_platforms`);
        localStorage.setItem(`${pfx}logged_out`, "true");
      } catch {}
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        accessToken,
        allowedPlatforms,
        activeOrg,
        activeBusinessUnit,
        availableOrgs,
        availableBusinessUnits,
        providerStatus,
        currentRole,
        setCurrentRole,
        switchOrganization,
        switchBusinessUnit,
        login,
        loginWithCredentials,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
