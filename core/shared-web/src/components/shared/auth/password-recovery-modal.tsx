"use client";

import React, { useState } from "react";
import { KeyRound, CheckCircle2, AlertCircle, X, Loader2 } from "lucide-react";

interface PlatformPasswordRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  platformId?: "erp" | "crm" | "teli" | "unified";
  platformLabel: string;
  accentColorClass?: string;
}

export const PlatformPasswordRecoveryModal: React.FC<PlatformPasswordRecoveryModalProps> = ({
  isOpen,
  onClose,
  platformId = "unified",
  platformLabel,
  accentColorClass = "bg-blue-600 hover:bg-blue-700",
}) => {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [issuedPreviewToken, setIssuedPreviewToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleRequestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: email, email, platform: platformId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to issue reset token.");
        return;
      }
      setIssuedPreviewToken(data.resetToken || null);
      if (data.resetToken) setResetToken(data.resetToken);
      setStep("reset");
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: email,
          email,
          resetToken,
          newPassword,
          platform: platformId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update password.");
        return;
      }
      setStep("done");
    } catch {
      setError("Network error while updating password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-slate-700" />
            <h3 className="font-bold text-slate-900">
              {platformLabel} Password Recovery
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === "request" && (
          <form onSubmit={handleRequestToken} className="space-y-4">
            <p className="text-xs text-slate-600">
              Enter your authorized {platformLabel} username or email to receive a
              platform-scoped password recovery token.
            </p>
            <input
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Username or email (e.g. erp11)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={busy}
              className={`w-full py-2.5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 ${accentColorClass}`}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Request Reset Token
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleConfirmReset} className="space-y-3">
            {issuedPreviewToken && (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700">
                Verification Token (dev mode): <span className="font-bold">{issuedPreviewToken}</span>
              </div>
            )}
            <input
              type="text"
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Reset token"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono"
            />
            <input
              type="password"
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 4 characters)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className={`w-full py-2.5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 ${accentColorClass}`}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Update {platformLabel} Password
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="space-y-4 text-center py-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              Password updated for {email}
            </p>
            <button
              onClick={onClose}
              className={`w-full py-2.5 rounded-xl text-white text-sm font-semibold ${accentColorClass}`}
            >
              Return to {platformLabel} Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
