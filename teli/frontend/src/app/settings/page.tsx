"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Button, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import { CheckCircle2, AlertCircle, Settings as SettingsIcon } from "lucide-react";

interface TeliSettings {
  callingWindowStart: string;
  callingWindowEnd: string;
  dncEnforced: boolean;
}

export default function TeliSettingsPage() {
  const { user, currentRole, accessToken, logout } = useAuth();
  const [settings, setSettings] = useState<TeliSettings>({
    callingWindowStart: "08:00",
    callingWindowEnd: "20:00",
    dncEnforced: true,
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
    fetch("/api/teli/reports", { headers: authHeaders() })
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
      const res = await fetch("/api/teli/reports", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save TELI settings.");
        return;
      }
      setSettings(data.settings);
      setStatus("Saved standalone TELI telephony compliance policy.");
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="NEXUS TELI Settings & Session"
        description="Configure calling windows, DNC enforcement, and your isolated TELI session."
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
            <SettingsIcon className="h-4 w-4 text-violet-700" />
            <h3 className="font-bold text-slate-900">Telephony Window & DNC Policy</h3>
          </div>
          <Badge variant="primary">TELI ONLY</Badge>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Calling Window Start
            </label>
            <input
              type="text"
              value={settings.callingWindowStart}
              onChange={(e) =>
                setSettings({ ...settings, callingWindowStart: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Calling Window End
            </label>
            <input
              type="text"
              value={settings.callingWindowEnd}
              onChange={(e) =>
                setSettings({ ...settings, callingWindowEnd: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={settings.dncEnforced}
                onChange={(e) =>
                  setSettings({ ...settings, dncEnforced: e.target.checked })
                }
              />
              <span>Enforce DNC Compliance List</span>
            </label>
          </div>
          <div className="md:col-span-3">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save TELI Settings"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h4 className="font-bold text-slate-900">Isolated TELI Authentication Session</h4>
          <p className="text-xs text-slate-500 mt-1">
            Signed in as <span className="font-mono">{user?.email}</span> ({currentRole}).
            Logging out of TELI preserves ERP and CRM sessions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => logout({ ssoLogout: false })}>
            Sign Out TELI Only
          </Button>
          <Button variant="destructive" onClick={() => logout({ ssoLogout: true })}>
            SSO Sign Out All
          </Button>
        </div>
      </Card>
    </div>
  );
}
