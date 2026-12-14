"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import {
  Bell,
  CreditCard,
  DollarSign,
  FileText,
  FolderGit2,
  Globe,
  Landmark,
  Settings,
  Users,
} from "lucide-react";

interface ErpReportData {
  summary?: {
    totalInvoices: number;
    totalOrders: number;
    totalBilled: number;
    totalPaid: number;
    totalCommExpenses: number;
  };
  settings?: {
    companyName: string;
    defaultCurrency: string;
    taxRate: number;
  };
  notifications?: { id: string; title: string; detail?: string; createdAt?: string }[];
}

export function ErpDashboardView({ routePrefix = "/erp" }: { routePrefix?: string }) {
  const { user, accessToken } = useAuth();
  const [data, setData] = useState<ErpReportData>({});

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    fetch("/api/erp/reports", { headers })
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => setData(d))
      .catch(() => {});
  }, [accessToken]);

  const prefix = routePrefix === "/" ? "" : routePrefix;
  const erpModules = [
    { label: "Invoices", href: `${prefix}/invoices`, icon: <DollarSign className="h-4 w-4 text-amber-700" />, desc: "Issue & track AR invoices" },
    { label: "Payments", href: `${prefix}/payments`, icon: <CreditCard className="h-4 w-4 text-amber-700" />, desc: "Collections & settlements" },
    { label: "Accounting", href: `${prefix}/accounting`, icon: <Landmark className="h-4 w-4 text-amber-700" />, desc: "General ledger & reconciliation" },
    { label: "Collections", href: `${prefix}/collections`, icon: <FileText className="h-4 w-4 text-amber-700" />, desc: "Overdue dunning queues" },
    { label: "Inventory", href: `${prefix}/inventory`, icon: <FolderGit2 className="h-4 w-4 text-amber-700" />, desc: "Procure-to-pay stock control" },
    { label: "Regional Packs", href: `${prefix}/country-packs`, icon: <Globe className="h-4 w-4 text-amber-700" />, desc: "Tax & statutory packs" },
    { label: "ERP Users", href: `${prefix}/users`, icon: <Users className="h-4 w-4 text-amber-700" />, desc: "ERP role assignments" },
    { label: "ERP Settings", href: `${prefix}/settings`, icon: <Settings className="h-4 w-4 text-amber-700" />, desc: "Currency & tax fiscal config" },
  ];

  const s = data.summary || {
    totalInvoices: 0,
    totalOrders: 0,
    totalBilled: 0,
    totalPaid: 0,
    totalCommExpenses: 0,
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        title="NEXUS ERP Dashboard"
        description={`Isolated ERP financial control for ${user?.fullName || "Authorized ERP User"} — ${data.settings?.companyName || "Acme Global Solutions"} (${data.settings?.defaultCurrency || "USD"}).`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Billed</p>
          <p className="text-2xl font-black text-slate-900">
            ${s.totalBilled.toLocaleString()}
          </p>
          <Badge variant="outline">{s.totalInvoices} Invoices</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Collected</p>
          <p className="text-2xl font-black text-emerald-700">
            ${s.totalPaid.toLocaleString()}
          </p>
          <Badge variant="success">Settled Ledger</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Sales Orders</p>
          <p className="text-2xl font-black text-slate-900">{s.totalOrders}</p>
          <Badge variant="primary">Active Orders</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Comm Expenses</p>
          <p className="text-2xl font-black text-amber-700">
            ${s.totalCommExpenses.toFixed(2)}
          </p>
          <Badge variant="outline">TELI Cost Ledger</Badge>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">ERP Business Modules</h3>
            <Badge variant="outline">ERP ONLY</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {erpModules.map((m) => (
              <Link
                key={m.label}
                href={m.href}
                className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50/40 transition"
              >
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-100">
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
            <Bell className="h-4 w-4 text-amber-700" />
            <h3 className="font-bold text-slate-900">ERP Notifications</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {(data.notifications && data.notifications.length > 0
              ? data.notifications.slice(0, 5)
              : [
                  {
                    id: "erp-ready",
                    title: "ERP Financial Ledger Active",
                    detail: "All ERP billing and invoice controls are online.",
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
