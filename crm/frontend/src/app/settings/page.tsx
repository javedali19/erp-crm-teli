"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Button, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import { CheckCircle2, AlertCircle, Settings as SettingsIcon } from "lucide-react";

interface CrmSettings {
  pipelineName: string;
  autoSyncErp: boolean;
  autoSyncTeli: boolean;
}

export default function CrmSettingsPage() {
  const { user, currentRole, accessToken, logout } = useAuth();
  const [settings, setSettings] = useState<CrmSettings>({
    pipelineName: "",
    autoSyncErp: true,
    autoSyncTeli: true,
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
    fetch("/api/crm/reports", { headers: authHeaders() })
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
      const res = await fetch("/api/crm/reports", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save CRM settings.");
        return;
      }
      setSettings(data.settings);
      setStatus("Saved standalone CRM pipeline settings.");
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="NEXUS CRM Settings & Session"
        description="Configure CRM sales pipeline synchronization and manage your isolated CRM session."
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
            <SettingsIcon className="h-4 w-4 text-emerald-700" />
            <h3 className="font-bold text-slate-900">Pipeline & Integration Policy</h3>
          </div>
          <Badge variant="primary">CRM ONLY</Badge>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Sales Pipeline Name
            </label>
            <input
              type="text"
              value={settings.pipelineName}
              onChange={(e) => setSettings({ ...settings, pipelineName: e.target.value })}
              className="w-full max-w-md px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoSyncErp}
                onChange={(e) => setSettings({ ...settings, autoSyncErp: e.target.checked })}
              />
              <span>Auto-sync Closed-Won deals to ERP billing when online</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoSyncTeli}
                onChange={(e) => setSettings({ ...settings, autoSyncTeli: e.target.checked })}
              />
              <span>Ingest TELI call logs into customer timeline</span>
            </label>
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save CRM Settings"}
          </Button>
        </form>
      </Card>

      <Card className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h4 className="font-bold text-slate-900">Isolated CRM Authentication Session</h4>
          <p className="text-xs text-slate-500 mt-1">
            Signed in as <span className="font-mono">{user?.email}</span> ({currentRole}).
            Logging out of CRM leaves ERP and TELI sessions active.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => logout({ ssoLogout: false })}>
            Sign Out CRM Only
          </Button>
          <Button variant="destructive" onClick={() => logout({ ssoLogout: true })}>
            SSO Sign Out All
          </Button>
        </div>
      </Card>
    </div>
  );
}
