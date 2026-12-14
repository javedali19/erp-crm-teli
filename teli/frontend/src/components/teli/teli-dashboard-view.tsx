"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/shell";
import { Badge, Card } from "@/components/shared/ui";
import { useAuth } from "@/lib/core/auth/auth-context";
import {
  Bell,
  Bot,
  Headphones,
  MessageCircle,
  MessagesSquare,
  PhoneCall,
  Settings,
  Users,
  Volume2,
} from "lucide-react";

interface TeliReportData {
  summary?: {
    totalCalls: number;
    activeAgents: number;
    totalMinutes: number;
    totalCost: number;
  };
  settings?: {
    callingWindowStart: string;
    callingWindowEnd: string;
    dncEnforced: boolean;
  };
  notifications?: { id: string; title: string; detail?: string }[];
}

export function TeliDashboardView({ routePrefix = "/teli" }: { routePrefix?: string }) {
  const { user, accessToken } = useAuth();
  const [data, setData] = useState<TeliReportData>({});

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    fetch("/api/teli/reports", { headers })
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => setData(d))
      .catch(() => {});
  }, [accessToken]);

  const prefix = routePrefix === "/" ? "" : routePrefix;
  const teliModules = [
    { label: "Call Center & Calling UI", href: `${prefix}/call-center`, icon: <Headphones className="h-4 w-4 text-violet-700" />, desc: "Live operator queues & dialer" },
    { label: "Call History & Recordings", href: `${prefix}/voice-calls`, icon: <PhoneCall className="h-4 w-4 text-violet-700" />, desc: "Call outcomes & audio recordings" },
    { label: "AI Voice Agent", href: `${prefix}/voice-agent`, icon: <Volume2 className="h-4 w-4 text-violet-700" />, desc: "Full-duplex voice automation" },
    { label: "Conversations", href: `${prefix}/conversations`, icon: <MessagesSquare className="h-4 w-4 text-violet-700" />, desc: "Unified call & thread logs" },
    { label: "WhatsApp Comms", href: `${prefix}/whatsapp`, icon: <MessageCircle className="h-4 w-4 text-violet-700" />, desc: "Messaging & provider channels" },
    { label: "WhatsApp AI Agent", href: `${prefix}/whatsapp/ai-agent`, icon: <Bot className="h-4 w-4 text-violet-700" />, desc: "Automated chat routing" },
    { label: "Agent Management", href: `${prefix}/users`, icon: <Users className="h-4 w-4 text-violet-700" />, desc: "Calling agents & supervisors" },
    { label: "TELI Settings", href: `${prefix}/settings`, icon: <Settings className="h-4 w-4 text-violet-700" />, desc: "Calling hours & DNC rules" },
  ];

  const s = data.summary || {
    totalCalls: 0,
    activeAgents: 0,
    totalMinutes: 0,
    totalCost: 0,
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        title="NEXUS TELI Dashboard"
        description={`Isolated Cloud Telephony & Call Operations for ${user?.fullName || "Authorized TELI Operator"} (Window ${data.settings?.callingWindowStart || "08:00"}–${data.settings?.callingWindowEnd || "20:00"}).`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Calls</p>
          <p className="text-2xl font-black text-slate-900">{s.totalCalls}</p>
          <Badge variant="outline">Logged CDRs</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Agents</p>
          <p className="text-2xl font-black text-violet-700">{s.activeAgents}</p>
          <Badge variant="success">Ready Queue</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Call Minutes</p>
          <p className="text-2xl font-black text-slate-900">{s.totalMinutes}</p>
          <Badge variant="primary">Voice Telemetry</Badge>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs font-semibold uppercase text-slate-500">Provider Spend</p>
          <p className="text-2xl font-black text-amber-700">${s.totalCost.toFixed(2)}</p>
          <Badge variant="outline">DNC Enforced</Badge>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">TELI Telephony & Agent Modules</h3>
            <Badge variant="outline">TELI ONLY</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {teliModules.map((m) => (
              <Link
                key={m.label}
                href={m.href}
                className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-violet-300 hover:bg-violet-50/40 transition"
              >
                <div className="p-2 rounded-lg bg-violet-50 border border-violet-100">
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
            <Bell className="h-4 w-4 text-violet-700" />
            <h3 className="font-bold text-slate-900">Telephony Alerts</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {(data.notifications && data.notifications.length > 0
              ? data.notifications.slice(0, 5)
              : [
                  {
                    id: "teli-ready",
                    title: "SIP & Voice Trunks Connected",
                    detail: "Call logging, recordings, and agent queues ready.",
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
