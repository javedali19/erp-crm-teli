"use client";

import { StandalonePlatformLogin } from "@/components/shared/auth/standalone-platform-login";
import { buildErpLoginConfig } from "@/components/shared/auth/platform-login-configs";

export default function ErpUrlLoginPage() {
  return <StandalonePlatformLogin config={buildErpLoginConfig("/erp/dashboard")} />;
}
