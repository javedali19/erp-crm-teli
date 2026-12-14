"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Button, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import { AlertCircle, CheckCircle2, UserPlus, Users } from "lucide-react";

interface PlatformUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  allowedPlatforms: string[];
  isActive: boolean;
}

interface PlatformUsersManagerProps {
  platformId: "erp" | "crm" | "teli";
  platformLabel: string;
  apiBase: string;
  roleOptions: { id: string; label: string }[];
}

export const PlatformUsersManager: React.FC<PlatformUsersManagerProps> = ({
  platformId,
  platformLabel,
  apiBase,
  roleOptions,
}) => {
  const { accessToken } = useAuth();
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(roleOptions[0]?.id || "admin");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) h["Authorization"] = `Bearer ${accessToken}`;
    return h;
  }, [accessToken]);

  const loadUsers = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`${apiBase}/users`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to fetch platform users.");
        return;
      }
      setUsers(data.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    }
  }, [apiBase, authHeaders]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(`${apiBase}/users`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ email, fullName, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create user.");
        return;
      }
      setStatus(`Created ${platformLabel} user ${data.user.email} (${data.user.role}).`);
      setEmail("");
      setFullName("");
      setPassword("");
      await loadUsers();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title={`${platformLabel} User & Role Management`}
        description={`Manage users and permissions scoped exclusively to the ${platformLabel} platform.`}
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

      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-blue-600" />
          <h3 className="font-bold text-slate-900">
            Provision {platformLabel}-Scoped User
          </h3>
        </div>
        <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={`${platformId}.user@nexus.internal`}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Initial Password"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {roleOptions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={busy}>
            Add {platformLabel} User
          </Button>
        </form>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-700" />
          <h3 className="font-bold text-slate-900">
            Authorized {platformLabel} Accounts ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Platform Scope</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{u.fullName}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{u.email}</td>
                  <td className="py-2.5 pr-4">
                    <Badge variant="primary">{u.role}</Badge>
                  </td>
                  <td className="py-2.5 font-mono text-xs text-slate-500">
                    {u.allowedPlatforms.join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
