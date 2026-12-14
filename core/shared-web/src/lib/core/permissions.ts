export type UserRole =
  | "super_admin"
  | "admin"
  | "manager"
  | "sales_agent"
  | "finance_officer"
  | "call_operator"
  | "auditor";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  iconName: string;
  badge?: string;
  badgeVariant?: "default" | "primary" | "success" | "warning" | "ai";
  requiredRoles: UserRole[];
}

export interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export const ALL_ROLES: UserRole[] = [
  "super_admin",
  "admin",
  "manager",
  "sales_agent",
  "finance_officer",
  "call_operator",
  "auditor",
];

export const NAVIGATION_GROUPS: NavGroup[] = [
  {
    id: "core",
    title: "Core & Identity",
    items: [
      { id: "dashboard", label: "Command Center", href: "/", iconName: "LayoutDashboard", badge: "Live 14/14", badgeVariant: "ai", requiredRoles: ALL_ROLES },
      { id: "super-admin", label: "Super Admin Control", href: "/super-admin", iconName: "ShieldCheck", badge: "Ecosystem", badgeVariant: "ai", requiredRoles: ["super_admin", "admin"] },
      { id: "customers", label: "Customer 360", href: "/customers", iconName: "Users", badge: "Unified", badgeVariant: "primary", requiredRoles: ALL_ROLES },
      { id: "timeline", label: "Customer Timeline", href: "/timeline", iconName: "History", badge: "Real-time", badgeVariant: "default", requiredRoles: ALL_ROLES },
      { id: "companies", label: "Companies", href: "/companies", iconName: "Building2", requiredRoles: ["admin", "manager", "sales_agent", "finance_officer"] },
      { id: "contacts", label: "Contacts", href: "/contacts", iconName: "Contact", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "search", label: "Global Search", href: "/search", iconName: "Search", badge: "Omni 13", badgeVariant: "ai", requiredRoles: ALL_ROLES },
    ],
  },
  {
    id: "crm",
    title: "CRM & Sales",
    items: [
      { id: "leads", label: "Leads", href: "/leads", iconName: "UserPlus", badge: "12 New", badgeVariant: "ai", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "deals", label: "Deals", href: "/crm", iconName: "TrendingUp", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "quotes", label: "Quotes", href: "/quotes", iconName: "FileCheck", requiredRoles: ["admin", "manager", "sales_agent", "finance_officer"] },
      { id: "sales-flow", label: "Complete Sales Flow", href: "/sales-flow", iconName: "TrendingUp", badge: "9-Stage Flow", badgeVariant: "ai", requiredRoles: ALL_ROLES },
    ],
  },
  {
    id: "erp",
    title: "ERP & Financials",
    items: [
      { id: "invoices", label: "Invoices", href: "/invoices", iconName: "DollarSign", requiredRoles: ["admin", "manager", "finance_officer", "auditor"] },
      { id: "payments", label: "Payments", href: "/payments", iconName: "CreditCard", requiredRoles: ["admin", "manager", "finance_officer", "auditor"] },
      { id: "accounting", label: "Accounting", href: "/accounting", iconName: "Landmark", badge: "Xero / QBO", badgeVariant: "primary", requiredRoles: ["admin", "manager", "finance_officer", "auditor"] },
      { id: "collections", label: "Collections", href: "/collections", iconName: "Landmark", badge: "RLS Isolated", badgeVariant: "warning", requiredRoles: ["admin", "manager", "finance_officer"] },
      { id: "inventory", label: "Inventory & Procurement", href: "/inventory", iconName: "FolderGit2", badge: "Procure-to-Pay", badgeVariant: "ai", requiredRoles: ["admin", "manager", "finance_officer"] },
    ],
  },
  {
    id: "documents",
    title: "Documents & OCR",
    items: [
      { id: "documents", label: "Documents", href: "/documents", iconName: "FolderGit2", requiredRoles: ALL_ROLES },
      { id: "ocr", label: "OCR & Vision", href: "/ocr", iconName: "ScanLine", badge: "AI Vision", badgeVariant: "ai", requiredRoles: ["admin", "manager", "finance_officer", "sales_agent"] },
    ],
  },
  {
    id: "comms",
    title: "AI Communications",
    items: [
      { id: "whatsapp", label: "WhatsApp", href: "/whatsapp", iconName: "MessageCircle", badge: "Live", badgeVariant: "success", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "conversations", label: "Conversations", href: "/conversations", iconName: "MessagesSquare", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "call-center", label: "Call Center", href: "/call-center", iconName: "Headphones", badge: "Live Ops", badgeVariant: "ai", requiredRoles: ["admin", "manager", "sales_agent", "finance_officer"] },
      { id: "support", label: "Customer Support", href: "/support", iconName: "LifeBuoy", badge: "SLA Ready", badgeVariant: "ai", requiredRoles: ["admin", "manager", "sales_agent", "finance_officer"] },
      { id: "tickets", label: "Support Tickets", href: "/tickets", iconName: "Ticket", requiredRoles: ALL_ROLES },
      { id: "voice-calls", label: "Voice Calls", href: "/voice-calls", iconName: "PhoneCall", badge: "AI Transcribed", badgeVariant: "ai", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "voice-agent", label: "AI Voice Agent", href: "/voice-agent", iconName: "Volume2", badge: "Full-Duplex", badgeVariant: "ai", requiredRoles: ["admin", "manager", "sales_agent"] },
      { id: "ai-agents", label: "AI Agents", href: "/ai-agents", iconName: "Bot", badge: "Copilot", badgeVariant: "ai", requiredRoles: ["admin", "manager"] },
      { id: "ai-sales", label: "AI Sales Agent", href: "/ai-sales", iconName: "TrendingUp", badge: "Commercial", badgeVariant: "ai", requiredRoles: ["admin", "manager", "sales_agent"] },
    ],
  },
  {
    id: "automation",
    title: "Workflows & Intelligence",
    items: [
      { id: "workflows", label: "Workflows", href: "/workflows", iconName: "GitBranch", requiredRoles: ["admin", "manager", "sales_agent", "finance_officer"] },
      { id: "analytics", label: "Analytics", href: "/analytics", iconName: "BarChart3", requiredRoles: ALL_ROLES },
      { id: "roi", label: "ROI Dashboard", href: "/roi", iconName: "PiggyBank", requiredRoles: ["admin", "manager", "finance_officer"] },
    ],
  },
  {
    id: "governance",
    title: "Platform & Governance",
    items: [
      { id: "exceptions", label: "Exceptions & Remediation", href: "/exceptions", iconName: "AlertTriangle", badge: "6 Domains", badgeVariant: "warning", requiredRoles: ["admin", "manager", "finance_officer"] },
      { id: "audit", label: "Audit Trail", href: "/audit", iconName: "ShieldAlert", badge: "Append-Only", badgeVariant: "default", requiredRoles: ["admin", "auditor"] },
      { id: "country-packs", label: "Regional Packs", href: "/country-packs", iconName: "Globe", badge: "SG · MY · TH", badgeVariant: "ai", requiredRoles: ["admin", "manager", "finance_officer"] },
      { id: "integrations", label: "Integrations", href: "/integrations", iconName: "Cpu", requiredRoles: ["admin", "manager"] },
      { id: "settings", label: "Settings", href: "/settings", iconName: "Settings", requiredRoles: ["admin"] },
      { id: "observability", label: "Observability & Sentry", href: "/observability", iconName: "Activity", badge: "Telemetry", badgeVariant: "ai", requiredRoles: ["admin", "manager", "auditor"] },
      { id: "cicd", label: "CI/CD & Deployments", href: "/cicd", iconName: "Rocket", badge: "GCP WIF", badgeVariant: "ai", requiredRoles: ["admin", "manager", "auditor"] },
      { id: "infrastructure", label: "GCP Infrastructure", href: "/infrastructure", iconName: "Cloud", badge: "13 Services", badgeVariant: "ai", requiredRoles: ["admin", "manager", "auditor"] },
      { id: "security", label: "Enterprise Security Audit", href: "/security", iconName: "ShieldCheck", badge: "19 Domains", badgeVariant: "ai", requiredRoles: ALL_ROLES },
      { id: "e2e-audit", label: "End-to-End Platform Audit", href: "/e2e-audit", iconName: "Workflow", badge: "10 Flows", badgeVariant: "ai", requiredRoles: ALL_ROLES },
      { id: "design-system", label: "Design System", href: "/design-system", iconName: "Sparkles", requiredRoles: ALL_ROLES },
    ],
  },
];

export function hasPermission(itemRoles: UserRole[], currentRole: UserRole): boolean {
  return itemRoles.includes(currentRole);
}

export type AppPillar = "core" | "erp" | "crm" | "teli";

export function resolveActivePlatformScope(pathname?: string | null): AppPillar {
  if (pathname) {
    if (
      pathname === "/login/erp" ||
      pathname === "/erp" ||
      pathname.startsWith("/erp/")
    ) {
      return "erp";
    }
    if (
      pathname === "/login/crm" ||
      pathname === "/crm" ||
      pathname.startsWith("/crm/")
    ) {
      return "crm";
    }
    if (
      pathname === "/login/teli" ||
      pathname === "/teli" ||
      pathname.startsWith("/teli/")
    ) {
      return "teli";
    }
  }
  return (process.env.NEXT_PUBLIC_APP_PILLAR as AppPillar | undefined) || "core";
}

export function getLoginPathForPillar(pillar: AppPillar): string {
  if (pillar === "erp") return "/login/erp";
  if (pillar === "crm") return "/login/crm";
  if (pillar === "teli") return "/login/teli";
  return "/login";
}

const ERP_PREFIXES = ["/erp", "/invoices", "/payments", "/accounting", "/collections", "/inventory", "/country-packs", "/documents", "/ocr", "/workflows/collections"];
const CRM_PREFIXES = ["/crm", "/deals", "/leads", "/contacts", "/companies", "/customers", "/quotes", "/sales-flow", "/timeline", "/ai-sales", "/support", "/tickets"];
const TELI_PREFIXES = ["/ai-comms", "/whatsapp", "/conversations", "/call-center", "/voice-calls", "/voice-agent"];

export function getAppPillarForPath(href: string): AppPillar {
  if (ERP_PREFIXES.some((p) => href === p || href.startsWith(p + "/"))) return "erp";
  if (CRM_PREFIXES.some((p) => href === p || href.startsWith(p + "/"))) return "crm";
  if (TELI_PREFIXES.some((p) => href === p || href.startsWith(p + "/"))) return "teli";
  return "core";
}

const DEFAULT_PILLAR_URLS: Record<AppPillar, string> = {
  core: process.env.NEXT_PUBLIC_CORE_URL || "http://localhost:3000",
  erp: process.env.NEXT_PUBLIC_ERP_URL || "http://localhost:3001",
  crm: process.env.NEXT_PUBLIC_CRM_URL || "http://localhost:3002",
  teli: process.env.NEXT_PUBLIC_TELI_URL || "http://localhost:3003",
};

export function resolveAppHref(href: string): { href: string; external: boolean } {
  const currentPillar = (process.env.NEXT_PUBLIC_APP_PILLAR as AppPillar | undefined) || "core";
  const targetPillar = getAppPillarForPath(href);
  if (targetPillar === currentPillar) {
    return { href, external: false };
  }
  return { href: `${DEFAULT_PILLAR_URLS[targetPillar]}${href}`, external: true };
}

function prefixHref(prefix: string, href: string): string {
  if (!prefix) return href;
  if (href === prefix || href.startsWith(`${prefix}/`)) return href;
  return `${prefix}${href}`;
}

export function getGroupsForPillar(
  pillar: AppPillar,
  allowedPlatforms?: string[],
  routePrefix = ""
): NavGroup[] {
  const isAllowed = (p: AppPillar) =>
    !allowedPlatforms || allowedPlatforms.includes(p);

  const applyPrefix = (groups: NavGroup[]): NavGroup[] =>
    routePrefix
      ? groups.map((g) => ({
          ...g,
          items: g.items.map((item) => ({
            ...item,
            href: prefixHref(routePrefix, item.href),
          })),
        }))
      : groups;

  if (pillar === "erp") {
    const overviewHref = routePrefix ? "/erp/dashboard" : "/erp";
    const groups: NavGroup[] = [
      {
        id: "erp-home",
        title: "ERP Command",
        items: [
          { id: "erp-overview", label: "ERP Dashboard", href: overviewHref, iconName: "LayoutDashboard", requiredRoles: ALL_ROLES },
        ],
      },
      ...NAVIGATION_GROUPS.filter((g) => g.id === "erp" || g.id === "documents").map((g): NavGroup =>
        g.id === "erp"
          ? {
              ...g,
              items: [
                ...g.items,
                { id: "country-packs", label: "Regional Packs", href: "/country-packs", iconName: "Globe", requiredRoles: ["super_admin", "admin", "manager", "finance_officer"] as UserRole[] },
                { id: "collections-workflow", label: "Collections Flow", href: "/workflows/collections", iconName: "GitBranch", requiredRoles: ["super_admin", "admin", "manager", "finance_officer"] as UserRole[] },
              ],
            }
          : g
      ),
      {
        id: "erp-admin",
        title: "ERP Administration",
        items: [
          { id: "erp-users", label: "ERP Users & Roles", href: "/users", iconName: "Users", requiredRoles: ["super_admin", "admin", "finance_officer"] as UserRole[] },
          { id: "erp-settings", label: "ERP Settings", href: "/settings", iconName: "Settings", requiredRoles: ["super_admin", "admin", "finance_officer"] as UserRole[] },
        ],
      },
    ];
    return applyPrefix(groups);
  }
  if (pillar === "crm") {
    const overviewHref = routePrefix ? "/crm/dashboard" : "/crm";
    const groups: NavGroup[] = [
      ...NAVIGATION_GROUPS.filter((g) => g.id === "crm").map((g): NavGroup => ({
        ...g,
        items: [
          { id: "crm-overview", label: "CRM Dashboard", href: overviewHref, iconName: "LayoutDashboard", requiredRoles: ALL_ROLES },
          ...g.items.filter((i) => i.id !== "deals"),
          { id: "deals-board", label: "Deals Board", href: "/deals", iconName: "TrendingUp", requiredRoles: ["super_admin", "admin", "manager", "sales_agent"] as UserRole[] },
          { id: "ai-sales", label: "AI Sales Agent", href: "/ai-sales", iconName: "Bot", requiredRoles: ["super_admin", "admin", "manager", "sales_agent"] as UserRole[] },
        ],
      })),
      ...NAVIGATION_GROUPS.filter((g) => g.id === "core").map((g): NavGroup => ({
        ...g,
        title: "CRM Directory & Support",
        items: [
          ...g.items.filter((i) =>
            ["customers", "timeline", "companies", "contacts"].includes(i.id)
          ),
          { id: "support", label: "Customer Support", href: "/support", iconName: "LifeBuoy", requiredRoles: ["super_admin", "admin", "manager", "sales_agent"] as UserRole[] },
          { id: "tickets", label: "Support Tickets", href: "/tickets", iconName: "Ticket", requiredRoles: ALL_ROLES },
        ],
      })),
      {
        id: "crm-admin",
        title: "CRM Administration",
        items: [
          { id: "crm-users", label: "CRM Users & Roles", href: "/users", iconName: "Users", requiredRoles: ["super_admin", "admin", "manager"] as UserRole[] },
          { id: "crm-settings", label: "CRM Settings", href: "/settings", iconName: "Settings", requiredRoles: ["super_admin", "admin", "manager"] as UserRole[] },
        ],
      },
    ];
    return applyPrefix(groups);
  }
  if (pillar === "teli") {
    const overviewHref = routePrefix ? "/teli/dashboard" : "/ai-comms";
    const groups: NavGroup[] = [
      ...NAVIGATION_GROUPS.filter((g) => g.id === "comms").map((g): NavGroup => ({
        ...g,
        title: "TELI Telephony & Comms",
        items: [
          { id: "teli-overview", label: "TELI Dashboard", href: overviewHref, iconName: "LayoutDashboard", requiredRoles: ALL_ROLES },
          ...g.items.filter((i) =>
            [
              "whatsapp",
              "conversations",
              "call-center",
              "voice-calls",
              "voice-agent",
            ].includes(i.id)
          ),
          { id: "whatsapp-ai-agent", label: "WhatsApp AI Agent", href: "/whatsapp/ai-agent", iconName: "Bot", requiredRoles: ["super_admin", "admin", "manager", "call_operator"] as UserRole[] },
        ],
      })),
      {
        id: "teli-admin",
        title: "TELI Administration",
        items: [
          { id: "teli-users", label: "TELI Users & Agents", href: "/users", iconName: "Users", requiredRoles: ["super_admin", "admin", "manager"] as UserRole[] },
          { id: "teli-settings", label: "TELI Settings", href: "/settings", iconName: "Settings", requiredRoles: ["super_admin", "admin", "manager"] as UserRole[] },
        ],
      },
    ];
    return applyPrefix(groups);
  }

  // Unified ("core") mode: show authorized groups dynamically
  return NAVIGATION_GROUPS.filter((g) => {
    if (g.id === "governance") return false;
    if (g.id === "erp" || g.id === "documents") return isAllowed("erp");
    if (g.id === "crm") return isAllowed("crm");
    if (g.id === "comms") return isAllowed("teli");
    return true;
  });
}
