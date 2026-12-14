"use client";

import { PlatformUsersManager } from "@/components/shared/auth/platform-users-manager";

export default function CrmUsersPage() {
  return (
    <PlatformUsersManager
      platformId="crm"
      platformLabel="NEXUS CRM"
      apiBase="/api/crm"
      roleOptions={[
        { id: "sales_agent", label: "Sales Representative" },
        { id: "admin", label: "CRM Administrator" },
        { id: "manager", label: "Sales Manager" },
        { id: "auditor", label: "Read-Only Auditor" },
      ]}
    />
  );
}
