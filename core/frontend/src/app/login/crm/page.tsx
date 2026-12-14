"use client";

import { StandalonePlatformLogin } from "@/components/shared/auth/standalone-platform-login";
import { buildCrmLoginConfig } from "@/components/shared/auth/platform-login-configs";

export default function CrmUrlLoginPage() {
  return <StandalonePlatformLogin config={buildCrmLoginConfig("/crm/dashboard")} />;
}
