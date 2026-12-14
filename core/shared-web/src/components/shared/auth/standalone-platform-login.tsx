"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/core/auth/auth-context";
import { Badge } from "@/components/shared/ui";
import { PlatformPasswordRecoveryModal } from "@/components/shared/auth/password-recovery-modal";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";

export interface PlatformDemoAccount {
  label: string;
  title: string;
  username?: string;
  email: string;
  password: string;
  badge: string;
  initials: string;
}

export interface StandalonePlatformLoginConfig {
  platformId: "erp" | "crm" | "teli";
  brandTitle: string;
  tagline: string;
  badgeText: string;
  description: string;
  gradientClass: string;
  accentBgClass: string;
  accentTextClass: string;
  avatarGradientClass: string;
  redirectTo?: string;
  highlights: string[];
  accounts: PlatformDemoAccount[];
}

function PlatformIcon({ platformId }: { platformId: "erp" | "crm" | "teli" }) {
  if (platformId === "erp") return <Building2 className="h-6 w-6 text-white" />;
  if (platformId === "crm") return <Briefcase className="h-6 w-6 text-white" />;
  return <PhoneCall className="h-6 w-6 text-white" />;
}

export const StandalonePlatformLogin: React.FC<{
  config: StandalonePlatformLoginConfig;
}> = ({ config }) => {
  const router = useRouter();
  const { loginWithCredentials, isLoading: isAuthLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isRecoveryOpen, setIsRecoveryOpen] = useState(false);

  const envPillar = process.env.NEXT_PUBLIC_APP_PILLAR || "core";
  const unifiedUrl =
    process.env.NEXT_PUBLIC_UNIFIED_URL || "http://localhost:3001";
  const portalHubHref = envPillar === "core" ? "/login" : unifiedUrl;
  const successTarget = config.redirectTo || "/";

  // Optional SSO consumption when navigated explicitly with ?ssoToken=... from authorized Unified session
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ssoToken = params.get("ssoToken");
    if (!ssoToken) return;

    let active = true;
    (async () => {
      setIsSubmitting(true);
      setErrorMessage(null);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ssoToken }),
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setErrorMessage(data.error || "Optional SSO verification denied.");
          return;
        }
        const prefix = `nexus_${config.platformId}_`;
        try {
          localStorage.setItem(`${prefix}auth_user`, JSON.stringify(data.user));
          localStorage.setItem(`${prefix}auth_role`, data.user.role);
          localStorage.setItem(`${prefix}access_token`, data.accessToken);
          localStorage.removeItem(`${prefix}logged_out`);
        } catch {}
        window.history.replaceState({}, "", `/login/${config.platformId}`);
        setSuccessMessage(
          `Authorized via Unified SSO for ${config.brandTitle}. Entering workspace...`
        );
        window.location.href = successTarget;
      } catch {
        if (active) setErrorMessage("SSO token exchange failed.");
      } finally {
        if (active) setIsSubmitting(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [config.brandTitle, config.platformId, successTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both username/email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginWithCredentials(
        email.trim(),
        password,
        config.platformId,
        rememberMe
      );
      if (!result.ok) {
        setErrorMessage(
          result.error ||
            `Access denied for ${config.brandTitle}. Verify credentials and platform assignment.`
        );
        return;
      }
      setSuccessMessage(`Signed in to ${config.brandTitle}. Redirecting...`);
      router.replace(successTarget);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = async (account: PlatformDemoAccount) => {
    const loginId = account.username || account.email;
    setEmail(loginId);
    setPassword(account.password);
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const result = await loginWithCredentials(
        loginId,
        account.password,
        config.platformId,
        rememberMe
      );
      if (!result.ok) {
        setErrorMessage(result.error || "Sign in failed.");
        return;
      }
      router.replace(successTarget);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex bg-slate-50"
      data-platform-login={config.platformId}
    >
      {/* Left Independent Platform Branding Panel */}
      <div
        className={`auth-brand-panel hidden lg:flex lg:w-[46%] relative overflow-hidden bg-gradient-to-br ${config.gradientClass} text-white p-12 flex-col justify-between`}
      >
        <div className="space-y-6 relative z-10">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg">
              <PlatformIcon platformId={config.platformId} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
                {config.badgeText}
              </p>
              <h1 className="text-xl font-black tracking-tight !text-white">
                {config.brandTitle}
              </h1>
            </div>
          </div>

          <div className="pt-8 space-y-4">
            <h2 className="text-3xl font-black leading-tight tracking-tight !text-white">
              {config.tagline}
            </h2>
            <p className="text-sm text-white/80 leading-relaxed max-w-md">
              {config.description}
            </p>
          </div>

          <div className="pt-4 space-y-3">
            {config.highlights.map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-sm text-white/90">
                <ShieldCheck className="h-4 w-4 shrink-0 text-white/85" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-8 border-t border-white/15 flex items-center justify-between text-xs text-white/75">
          <span>Isolated {config.platformId.toUpperCase()} Session Scope</span>
          <span>Optional SSO Bridge Available</span>
        </div>
      </div>

      {/* Right Standalone Sign-In Surface */}
      <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-10">
        <div className="w-full max-w-[440px] mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className={`h-9 w-9 rounded-xl ${config.accentBgClass} flex items-center justify-center shadow-sm`}
              >
                <PlatformIcon platformId={config.platformId} />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">{config.brandTitle}</h2>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Dedicated Platform Login
                </p>
              </div>
            </div>
            <Badge variant="outline">{config.platformId.toUpperCase()} ONLY</Badge>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                {config.platformId.toUpperCase()} Username or Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`${config.platformId}11`}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                <span>Remember me on this platform</span>
              </label>
              <span className="text-[11px] font-mono text-slate-400">
                platform={config.platformId}
              </span>
            </div>

            <button
                  type="button"
                  onClick={() => setIsRecoveryOpen(true)}
                  className={`text-xs font-semibold ${config.accentTextClass} hover:underline`}
                >
                  Recover {config.platformId.toUpperCase()} password
                </button>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                />
                <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                <span>Remember me on this platform</span>
              </label>
              <span className="text-[11px] font-mono text-slate-400">
                platform={config.platformId}
              </span>
            </div>

            <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                <span>Remember me on this platform</span>
              </label>
              <span className="text-[11px] font-mono text-slate-400">
                platform={config.platformId}
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isAuthLoading}
              className={`w-full py-2.5 px-4 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-sm ${config.accentBgClass} disabled:opacity-60`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Authenticating {config.platformId.toUpperCase()}...
                </>
              ) : (
                <>
                  Sign In to {config.brandTitle}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Platform-Specific Authorized Accounts Quick Access */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {config.platformId.toUpperCase()} Platform Credentials
            </p>
            <div className="space-y-2">
              {config.accounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleQuickFill(acc)}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-8 w-8 rounded-lg bg-gradient-to-br ${config.avatarGradientClass} text-white text-xs font-bold flex items-center justify-center`}
                    >
                      {acc.initials}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{acc.label}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {acc.username ? `${acc.username} · pass: ${acc.password}` : acc.email}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline">{acc.badge}</Badge>
                </button>
              ))}
            </div>
          </div>

          <div className="text-center text-xs text-slate-500">
            <span>Need a different platform or hub access? </span>
            <a
              href={portalHubHref}
              className="font-semibold text-slate-700 hover:text-slate-900 underline"
            >
              Switch Platform Login
            </a>
          </div>
        </div>
      </div>

      <PlatformPasswordRecoveryModal
        isOpen={isRecoveryOpen}
        onClose={() => setIsRecoveryOpen(false)}
        platformId={config.platformId}
        platformLabel={config.brandTitle}
        accentColorClass={config.accentBgClass}
      />
    </div>
  );
};
