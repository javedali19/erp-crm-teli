"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, LogIn } from "lucide-react";

export default function UnauthorizedAccessPage() {
  const [requiredPlatform, setRequiredPlatform] = useState<string>("requested");
  const [fromPlatform, setFromPlatform] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    setRequiredPlatform(params.get("required") || "requested");
    setFromPlatform(params.get("from"));
  }, []);

  const targetLogin =
    requiredPlatform === "erp" ||
    requiredPlatform === "crm" ||
    requiredPlatform === "teli"
      ? `/login/${requiredPlatform}`
      : "/login";

  return (
    <div className="min-h-screen w-full bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 shadow-sm p-8 text-center space-y-5">
        <div className="h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-rose-600">
            403 Access Denied
          </p>
          <h1 className="text-xl font-black text-slate-900">
            Unauthorized Platform Access
          </h1>
          <p className="text-sm text-slate-600">
            Your active session{fromPlatform ? ` (${fromPlatform.toUpperCase()})` : ""} does not have authorization to access the{" "}
            <span className="font-bold text-slate-900 uppercase">
              {requiredPlatform}
            </span>{" "}
            platform.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <Link
            href={targetLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In with {requiredPlatform.toUpperCase()} Credentials</span>
          </Link>
          {fromPlatform && (
            <Link
              href={`/${fromPlatform}/dashboard`}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to {fromPlatform.toUpperCase()} Dashboard</span>
            </Link>
          )}
          <Link
            href="/login"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline pt-1"
          >
            All Platform Login Portals
          </Link>
        </div>
      </div>
    </div>
  );
}
