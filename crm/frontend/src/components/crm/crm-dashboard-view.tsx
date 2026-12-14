"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import {
  Bell,
  Building2,
  FileCheck,
  History,
  LifeBuoy,
  Settings,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";

interface CrmReportData {
  summary?: {
    totalCustomers: number;
    totalDeals: number;
    pipelineValue: number;
    timelineEvents: number;
    pendingFollowUps: number;
  };
  settings?: {
    pipelineName: string;
    autoSyncErp: boolean;
    autoSyncTeli: boolean;
  };
  notifications?: { id: string; title: string; detail?: string }[];
}

export function CrmDashboardView({ routePrefix = "/crm" }: { routePrefix?: string }) {
  const { user, accessToken } = useAuth();
  const [data, setData] = useState<CrmReportData>({});

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    fetch("/api/crm/reports", { headers })
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => setData(d))
      .catch(() => {});
  }, [accessToken]);

  const prefix = routePrefix === "/" ? "" : routePrefix;
  const crmModules = [
    { label: "Customers", href: `${prefix}/customers`, icon: <Users className="h-4 w-4 text-emerald-700" />, desc: "360 accounts & lifecycle" },
    { label: "Leads", href: `${prefix}/leads`, icon: <UserPlus className="h-4 w-4 text-emerald-700" />, desc: "Lead qualification & scoring" },
    { label: "Sales Pipeline", href: `${prefix}/deals`, icon: <TrendingUp className="h-4 w-4 text-emerald-700" />, desc: "Stage-by-stage Kanban deals" },
    { label: "Quotes & Proposals", href: `${prefix}/quotes`, icon: <FileCheck className="h-4 w-4 text-emerald-700" />, desc: "Commercial quotes" },
    { label: "Companies", href: `${prefix}/companies`, icon: <Building2 className="h-4 w-4 text-emerald-700" />, desc: "B2B organization directory" },
    { label: "Customer Timeline", href: `${prefix}/timeline`, icon: <History className="h-4 w-4 text-emerald-700" />, desc: "Omnichannel interaction log" },
    { label: "Support & Tickets", href: `${prefix}/support`, icon: <LifeBuoy className="h-4 w-4 text-emerald-700" />, desc: "Case resolution & SLA" },
    { label: "CRM Settings", href: `${prefix}/settings`, icon: <Settings className="h-4 w-4 text-emerald-700" />, desc: "Pipeline & CRM users" },
  ];

  const s = data.summary || {
    totalCustomers: 0,
    totalDeals: 0,
    pipelineValue: 0,
    timelineEvents: 0,
    pendingFollowUps: 0,
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        title="NEXUS CRM Dashboard"
        description={`Isolated CRM workspace for ${user?.fullName || "Authorized CRM User"} — ${data.settings?.pipelineName || "Enterprise Revenue Pipeline"}.`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Customers</p>
          <p className="text-2xl font-black text-slate-900">{s.totalCustomers}</p>
          <Badge variant="success">Active Accounts</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Pipeline Value</p>
          <p className="text-2xl font-black text-emerald-700">
            ${s.pipelineValue.toLocaleString()}
          </p>
          <Badge variant="outline">{s.totalDeals} Active Deals</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Timeline Events</p>
          <p className="text-2xl font-black text-slate-900">{s.timelineEvents}</p>
          <Badge variant="primary">Synced History</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Follow-Ups</p>
          <p className="text-2xl font-black text-amber-700">{s.pendingFollowUps}</p>
          <Badge variant="outline">Due Actions</Badge>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">CRM Modules</h3>
            <Badge variant="outline">CRM ONLY</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {crmModules.map((m) => (
              <Link
                key={m.label}
                href={m.href}
                className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition"
              >
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-100">
                  {m.icon}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{m.label}</p>
                  <p className="text-xs text-slate-500">{m.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-700" />
            <h3 className="font-bold text-slate-900">CRM Notifications</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {(data.notifications && data.notifications.length > 0
              ? data.notifications.slice(0, 5)
              : [
                  {
                    id: "crm-ready",
                    title: "CRM Sales Pipeline Active",
                    detail: "Lead capture, deal conversion & customer timelines online.",
                  },
                ]
            ).map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
              >
                <p className="font-semibold text-slate-900">{n.title}</p>
                {n.detail && <p className="text-slate-500">{n.detail}</p>}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
