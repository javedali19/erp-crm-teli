"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Button, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import { CheckCircle2, AlertCircle, Settings as SettingsIcon } from "lucide-react";

interface ErpSettings {
  companyName: string;
  defaultCurrency: string;
  taxRate: number;
}

export default function ErpSettingsPage() {
  const { user, currentRole, accessToken, logout } = useAuth();
  const [settings, setSettings] = useState<ErpSettings>({
    companyName: "",
    defaultCurrency: "USD",
    taxRate: 0,
  });
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) h["Authorization"] = `Bearer ${accessToken}`;
    return h;
  }, [accessToken]);

  useEffect(() => {
    fetch("/api/erp/reports", { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings);
      })
      .catch(() => {});
  }, [authHeaders]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/erp/reports", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save ERP settings.");
        return;
      }
      setSettings(data.settings);
      setStatus("Saved standalone ERP configuration.");
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="NEXUS ERP Settings & Session"
        description="Configure standalone ERP fiscal defaults and manage your isolated ERP session."
      />

      {status && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{status}</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-4 w-4 text-amber-700" />
            <h3 className="font-bold text-slate-900">ERP Ledger Configuration</h3>
          </div>
          <Badge variant="primary">ERP ONLY</Badge>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Legal Entity / Company
            </label>
            <input
              type="text"
              value={settings.companyName}
              onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Reporting Currency
            </label>
            <input
              type="text"
              value={settings.defaultCurrency}
              onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Tax Rate (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={settings.taxRate}
              onChange={(e) =>
                setSettings({ ...settings, taxRate: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save ERP Settings"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h4 className="font-bold text-slate-900">Isolated ERP Authentication Session</h4>
          <p className="text-xs text-slate-500 mt-1">
            Signed in as <span className="font-mono">{user?.email}</span> ({currentRole}).
            Logging out of ERP keeps CRM and TELI sessions untouched unless using Global SSO Logout.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => logout({ ssoLogout: false })}>
            Sign Out ERP Only
          </Button>
          <Button variant="destructive" onClick={() => logout({ ssoLogout: true })}>
            SSO Sign Out All
          </Button>
        </div>
      </Card>
    </div>
  );
}
