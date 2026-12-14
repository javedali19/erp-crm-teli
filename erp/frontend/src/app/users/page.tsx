"use client";

import { PlatformUsersManager } from "@/components/shared/auth/platform-users-manager";

export default function ErpUsersPage() {
  return (
    <PlatformUsersManager
      platformId="erp"
      platformLabel="NEXUS ERP"
      apiBase="/api/erp"
      roleOptions={[
        { id: "finance_officer", label: "Finance Officer" },
        { id: "admin", label: "ERP Administrator" },
        { id: "manager", label: "Operations Manager" },
        { id: "auditor", label: "Read-Only Auditor" },
      ]}
    />
  );
}
