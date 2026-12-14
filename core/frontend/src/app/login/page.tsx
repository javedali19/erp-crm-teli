"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/core/auth/auth-context";
import { Badge } from "@/components/shared/ui";
import {
  ArrowRight,
  Briefcase,
  Building2,
  ChevronDown,
  LayoutGrid,
  Loader2,
  Lock,
  PhoneCall,
  ShieldCheck,
  User,
} from "lucide-react";

export default function RootPlatformSelectorPage() {
  const router = useRouter();
  const { loginWithCredentials } = useAuth();
  const [showUnified, setShowUnified] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const portals = [
    {
      id: "erp",
      title: "NEXUS ERP Portal",
      subtitle: "Financial Ledger, Invoices, Payments, Accounting & Inventory",
      href: "/login/erp",
      targetDashboard: "/erp/dashboard",
      credHint: "Username: erp11 · Pass: 7788",
      badge: "ERP Only",
      gradient: "from-slate-900 via-amber-950 to-amber-800",
      buttonClass: "bg-amber-700 hover:bg-amber-800",
      icon: <Building2 className="h-6 w-6 text-white" />,
    },
    {
      id: "crm",
      title: "NEXUS CRM Portal",
      subtitle: "Customers, Leads, Sales Pipeline, Quotes & Support Tickets",
      href: "/login/crm",
      targetDashboard: "/crm/dashboard",
      credHint: "Username: crm11 · Pass: 7788",
      badge: "CRM Only",
      gradient: "from-slate-900 via-emerald-950 to-teal-800",
      buttonClass: "bg-emerald-700 hover:bg-emerald-800",
      icon: <Briefcase className="h-6 w-6 text-white" />,
    },
    {
      id: "teli",
      title: "NEXUS TELI Portal",
      subtitle: "Cloud Telephony, Call Center, Recordings, Agents & WhatsApp",
      href: "/login/teli",
      targetDashboard: "/teli/dashboard",
      credHint: "Username: teli11 · Pass: 7788",
      badge: "TELI Only",
      gradient: "from-slate-950 via-violet-950 to-indigo-800",
      buttonClass: "bg-violet-700 hover:bg-violet-800",
      icon: <PhoneCall className="h-6 w-6 text-white" />,
    },
  ];

  const handleUnifiedLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await loginWithCredentials(identifier, password, "core", true);
      if (!res.ok) {
        setError(res.error || "Unified authentication failed.");
        return;
      }
      router.replace("/");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col justify-center px-6 py-12">
      <div className="max-w-5xl w-full mx-auto space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-semibold">
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>NEXUS Enterprise Platform Suite</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            Select Your Platform Login
          </h1>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Each business platform operates an independent login gateway, isolated session cookie, and dedicated workspace. You can also bookmark each login URL directly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {portals.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
            >
              <div className={`auth-brand-panel bg-gradient-to-br ${p.gradient} p-6 text-white space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                    {p.icon}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold text-white uppercase">
                    {p.badge}
                  </span>
                </div>
                <h2 className="text-xl font-black !text-white">{p.title}</h2>
                <p className="text-xs text-white/85 leading-relaxed">{p.subtitle}</p>
              </div>

              <div className="p-5 space-y-4">
                <div className="text-xs space-y-1">
                  <p className="font-mono text-slate-500">Login URL: <span className="text-slate-900 font-semibold">{p.href}</span></p>
                  <p className="font-mono text-slate-500">Workspace: <span className="text-slate-900 font-semibold">{p.targetDashboard}</span></p>
                  <p className="text-[11px] text-slate-500 pt-1">{p.credHint}</p>
                </div>

                <Link
                  href={p.href}
                  className={`w-full py-2.5 px-4 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-sm ${p.buttonClass}`}
                >
                  <span>Go to {p.id.toUpperCase()} Login</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Optional Unified / Super Admin Collapsible Access */}
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <button
            type="button"
            onClick={() => setShowUnified((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-semibold text-slate-700"
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              Super Admin / Multi-Platform Unified Sign In
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${showUnified ? "rotate-180" : ""}`} />
          </button>

          {showUnified && (
            <form onSubmit={handleUnifiedLogin} className="mt-4 space-y-3 pt-3 border-t border-slate-100">
              {error && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {error}
                </div>
              )}
              <div className="relative">
                <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="superadmin@nexus.internal"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Sign In to Unified Control Center</span>
              </button>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Super Admin SSO</span>
                <Badge variant="outline">superadmin@nexus.internal</Badge>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
