import type { StandalonePlatformLoginConfig } from "./standalone-platform-login";

const DEFAULT_PASS = process.env.NEXT_PUBLIC_DEMO_PASSWORD || "NexusPass#2026";
const PORTAL_PASS = process.env.NEXT_PUBLIC_PORTAL_PASSWORD || "7788";

export function buildErpLoginConfig(
  redirectTo = "/erp/dashboard"
): StandalonePlatformLoginConfig {
  return {
    platformId: "erp",
    brandTitle: "NEXUS ERP Portal",
    badgeText: "Standalone ERP Platform",
    tagline: "Financial Ledger, Billing, Procurement & Inventory Control.",
    description:
      "Dedicated ERP sign-in surface with isolated financial sessions, ERP-only role enforcement, and autonomous uptime independent of CRM or TELI.",
    gradientClass: "from-slate-900 via-amber-950 to-amber-800",
    accentBgClass: "bg-amber-700 hover:bg-amber-800",
    accentTextClass: "text-amber-700",
    avatarGradientClass: "from-amber-600 to-orange-700",
    redirectTo,
    highlights: [
      "General ledger, invoices, sales orders & credit control",
      "ERP-isolated session cookies (nexus_erp_session) and audit logs",
      "Continues operating autonomously if CRM or TELI go offline",
    ],
    accounts: [
      {
        label: "ERP Portal Admin (erp11)",
        title: "ERP Admin",
        username: "erp11",
        email: "erp11@nexus.internal",
        password: PORTAL_PASS,
        badge: "Primary",
        initials: "E1",
      },
      {
        label: "David Park (ERP Controller)",
        title: "ERP Admin",
        email: "erp.controller@nexus.internal",
        password: DEFAULT_PASS,
        badge: "ERP Admin",
        initials: "DP",
      },
      {
        label: "Elena Vance (ERP Finance)",
        title: "Finance Officer",
        email: "erp.admin@nexus.internal",
        password: DEFAULT_PASS,
        badge: "Finance",
        initials: "EV",
      },
    ],
  };
}

export function buildCrmLoginConfig(
  redirectTo = "/crm/dashboard"
): StandalonePlatformLoginConfig {
  return {
    platformId: "crm",
    brandTitle: "NEXUS CRM Portal",
    badgeText: "Standalone CRM Platform",
    tagline: "Customer Relationships, Revenue Pipelines & Deal Acceleration.",
    description:
      "Dedicated CRM sign-in surface with isolated sales sessions, lead & contact ownership, and continuous operation independent of ERP or TELI.",
    gradientClass: "from-slate-900 via-emerald-950 to-teal-800",
    accentBgClass: "bg-emerald-700 hover:bg-emerald-800",
    accentTextClass: "text-emerald-700",
    avatarGradientClass: "from-emerald-600 to-teal-700",
    redirectTo,
    highlights: [
      "Customer accounts, leads, deal pipeline & follow-up timelines",
      "CRM-isolated session cookies (nexus_crm_session) and RBAC",
      "Queues cross-platform sync events safely when peers are offline",
    ],
    accounts: [
      {
        label: "CRM Portal Admin (crm11)",
        title: "CRM Admin",
        username: "crm11",
        email: "crm11@nexus.internal",
        password: PORTAL_PASS,
        badge: "Primary",
        initials: "C1",
      },
      {
        label: "Clara Lin (CRM Admin)",
        title: "CRM Admin",
        email: "crm.manager@nexus.internal",
        password: DEFAULT_PASS,
        badge: "CRM Admin",
        initials: "CL",
      },
      {
        label: "Marcus Chen (Sales Agent)",
        title: "Sales Agent",
        email: "crm.agent@nexus.internal",
        password: DEFAULT_PASS,
        badge: "Sales",
        initials: "MC",
      },
    ],
  };
}

export function buildTeliLoginConfig(
  redirectTo = "/teli/dashboard"
): StandalonePlatformLoginConfig {
  return {
    platformId: "teli",
    brandTitle: "NEXUS TELI Portal",
    badgeText: "Standalone Telephony Platform",
    tagline: "Cloud Voice Routing, Call Operations, Outcomes & Recordings.",
    description:
      "Dedicated TELI sign-in surface for agents and supervisors with isolated telephony sessions and uninterrupted calling independent of ERP or CRM.",
    gradientClass: "from-slate-950 via-violet-950 to-indigo-800",
    accentBgClass: "bg-violet-700 hover:bg-violet-800",
    accentTextClass: "text-violet-700",
    avatarGradientClass: "from-violet-600 to-indigo-700",
    redirectTo,
    highlights: [
      "Web dialer, call queues, SIP providers, outcomes & recordings",
      "TELI-isolated session cookies (nexus_teli_session) and RBAC",
      "Buffers call cost and activity telemetry during peer outages",
    ],
    accounts: [
      {
        label: "TELI Portal Admin (teli11)",
        title: "TELI Admin",
        username: "teli11",
        email: "teli11@nexus.internal",
        password: PORTAL_PASS,
        badge: "Primary",
        initials: "T1",
      },
      {
        label: "Arjun Rao (TELI Admin)",
        title: "TELI Admin",
        email: "teli.supervisor@nexus.internal",
        password: DEFAULT_PASS,
        badge: "TELI Admin",
        initials: "AR",
      },
      {
        label: "Priya Nair (Call Operator)",
        title: "Call Operator",
        email: "teli.ops@nexus.internal",
        password: DEFAULT_PASS,
        badge: "Operator",
        initials: "PN",
      },
    ],
  };
}
