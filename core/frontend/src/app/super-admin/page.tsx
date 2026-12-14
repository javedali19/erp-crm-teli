"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Button, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";

interface ModuleRecord {
  moduleId: string;
  name: string;
  version: string;
  baseUrl: string;
  status: string;
  enabled: boolean;
  capabilities: string[];
  lastHeartbeatAt: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
}

interface IntegrationLog {
  id: string;
  eventId: string;
  eventType: string;
  sourceModule: string;
  targetModule: string;
  status: string;
  error?: string;
  timestamp: string;
}

interface DlqRecord {
  id: string;
  targetModule: string;
  lastError: string;
  failedAt: string;
  replayedAt?: string | null;
  event: { eventType: string; sourceModule: string };
}

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  allowedPlatforms: string[];
}

export default function SuperAdminControlCenterPage() {
  const { accessToken, currentRole, user } = useAuth();
  const [modules, setModules] = useState<ModuleRecord[]>([]);
  const [breakers, setBreakers] = useState<Record<string, { state: string; failures: number }>>({});
  const [logs, setLogs] = useState<IntegrationLog[]>([]);
  const [dlq, setDlq] = useState<DlqRecord[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) h["Authorization"] = `Bearer ${accessToken}`;
    return h;
  }, [accessToken]);

  const loadAll = useCallback(async () => {
    setErrorMessage(null);
    try {
      const modRes = await fetch("/api/registry/modules");
      if (modRes.ok) {
        const md = await modRes.json();
        setModules(md.modules || []);
        setBreakers(md.circuitBreakers || {});
      }

      const [logsRes, dlqRes, usersRes] = await Promise.all([
        fetch("/api/events/logs", { headers: authHeaders() }),
        fetch("/api/events/dlq", { headers: authHeaders() }),
        fetch("/api/auth/users", { headers: authHeaders() }),
      ]);
      if (logsRes.ok) setLogs((await logsRes.json()).logs || []);
      if (dlqRes.ok) setDlq((await dlqRes.json()).dlq || []);
      if (usersRes.ok) setUsers((await usersRes.json()).users || []);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to load control plane.");
    }
  }, [authHeaders]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const runAction = async (label: string, url: string, body?: object) => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: authHeaders(),
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(`${label}: ${data.error || res.statusText}`);
      } else {
        setStatusMessage(`${label} succeeded.`);
        await loadAll();
      }
    } catch (err) {
      setErrorMessage(`${label}: ${err instanceof Error ? err.message : "Request failed"}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleUserPlatform = async (row: UserRow, platform: string) => {
    const has = row.allowedPlatforms.includes(platform);
    const next = has
      ? row.allowedPlatforms.filter((p) => p !== platform)
      : [...row.allowedPlatforms, platform];
    setBusy(true);
    try {
      const res = await fetch("/api/auth/users", {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ userId: row.id, allowedPlatforms: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Permission update rejected");
      } else {
        setStatusMessage(`Updated ${row.email} platforms: ${next.join(", ") || "none"}`);
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  if (currentRole !== "super_admin") {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card className="p-8 border-rose-200 bg-rose-50/40 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">
            Super Admin Access Required
          </h2>
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-mono">{user?.email}</span> ({currentRole}).
            Only authorized <span className="font-mono font-semibold">super_admin</span> accounts
            can manage global module registration, disabling, restoration, and permissions.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Super Admin Ecosystem Control Center"
        description="Monitor, register, disable, restore, and reconcile ERP, CRM, TELI, and Unified services in real time."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => runAction("Health Check", "/api/registry/health-check")}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Run All Health Checks
            </Button>
            <Button
              disabled={busy}
              onClick={() => runAction("DLQ Replay", "/api/events/dlq")}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Replay Pending DLQ ({dlq.filter((d) => !d.replayedAt).length})
            </Button>
          </div>
        }
      />

      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Module Registry Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {modules.map((m) => {
          const breaker = breakers[`bus:${m.moduleId}`];
          return (
            <Card key={m.moduleId} className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-mono uppercase text-slate-400">
                    {m.moduleId} · v{m.version}
                  </p>
                  <h3 className="font-bold text-slate-900">{m.name}</h3>
                </div>
                <Badge
                  variant={
                    m.status === "active"
                      ? "success"
                      : m.status === "disabled"
                      ? "warning"
                      : "destructive"
                  }
                >
                  {m.status}
                </Badge>
              </div>

              <div className="text-xs text-slate-500 space-y-1 font-mono">
                <p className="truncate">URL: {m.baseUrl}</p>
                <p>
                  Circuit: {breaker ? `${breaker.state} (${breaker.failures})` : "CLOSED"}
                </p>
                <p>
                  Sync: {m.lastSyncAt ? new Date(m.lastSyncAt).toLocaleTimeString() : "Initial"}
                </p>
              </div>

              {m.lastError && (
                <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-lg line-clamp-2">
                  {m.lastError}
                </p>
              )}

              {m.moduleId !== "unified" && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  {m.enabled ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `Disable ${m.moduleId.toUpperCase()}`,
                          `/api/registry/modules/${m.moduleId}/disable`
                        )
                      }
                    >
                      <Power className="h-3.5 w-3.5 mr-1" />
                      Disable
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        `Reconnect ${m.moduleId.toUpperCase()}`,
                        `/api/registry/modules/${m.moduleId}/reconnect`
                      )
                    }
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1" />
                    {m.enabled ? "Reconnect & Sync" : "Restore & Sync"}
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Platform Permission Matrix */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          <h3 className="font-bold text-slate-900">
            Central Identity & Module Access Permissions
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 px-2">ERP</th>
                <th className="py-2 px-2">CRM</th>
                <th className="py-2 px-2">TELI</th>
                <th className="py-2 px-2">Unified</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-4">
                    <div className="font-medium text-slate-900">{u.fullName}</div>
                    <div className="text-xs text-slate-400 font-mono">{u.email}</div>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs">{u.role}</td>
                  {["erp", "crm", "teli", "unified"].map((p) => {
                    const checked = u.allowedPlatforms.includes(p);
                    return (
                      <td key={p} className="py-2.5 px-2">
                        <button
                          disabled={busy}
                          onClick={() => toggleUserPlatform(u, p)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                            checked
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-50 text-slate-400 border-slate-200"
                          }`}
                        >
                          {checked ? "Allowed" : "Denied"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Integration Logs & DLQ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Recent Integration Bus Logs</h3>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400">No integration events logged yet.</p>
            ) : (
              logs.slice(0, 20).map((log) => (
                <div
                  key={log.id}
                  className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between"
                >
                  <div>
                    <span className="font-mono font-semibold text-slate-800">
                      {log.eventType}
                    </span>
                    <span className="text-slate-500 ml-2">
                      {log.sourceModule} → {log.targetModule}
                    </span>
                  </div>
                  <Badge
                    variant={
                      log.status === "delivered" || log.status === "replayed"
                        ? "success"
                        : log.status === "deduplicated"
                        ? "info"
                        : "warning"
                    }
                  >
                    {log.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="font-bold text-slate-900">Dead-Letter Queue (DLQ)</h3>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {dlq.length === 0 ? (
              <p className="text-xs text-slate-400">Dead-letter queue is empty.</p>
            ) : (
              dlq.slice(0, 20).map((item) => (
                <div
                  key={item.id}
                  className="text-xs p-2.5 rounded-lg bg-amber-50/50 border border-amber-200 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">
                      {item.event.eventType} → {item.targetModule}
                    </span>
                    <Badge variant={item.replayedAt ? "success" : "destructive"}>
                      {item.replayedAt ? "replayed" : "pending"}
                    </Badge>
                  </div>
                  <p className="text-slate-600">{item.lastError}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="text-xs text-slate-400 flex items-center gap-4">
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5" /> Backend-enforced super_admin RBAC
        </span>
        <span className="flex items-center gap-1">
          <Database className="h-3.5 w-3.5" /> Non-destructive module removal enabled
        </span>
      </div>
    </div>
  );
}
