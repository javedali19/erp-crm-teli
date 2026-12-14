"use client";

import { PlatformUsersManager } from "@/components/shared/auth/platform-users-manager";

export default function TeliUsersPage() {
  return (
    <PlatformUsersManager
      platformId="teli"
      platformLabel="NEXUS TELI"
      apiBase="/api/teli"
      roleOptions={[
        { id: "call_operator", label: "Call Agent / Operator" },
        { id: "admin", label: "TELI Administrator" },
        { id: "manager", label: "Contact Center Manager" },
        { id: "auditor", label: "Read-Only Supervisor (Auditor)" },
      ]}
    />
  );
}
