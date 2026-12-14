"use client";

import { StandalonePlatformLogin } from "@/components/shared/auth/standalone-platform-login";
import { buildCrmLoginConfig } from "@/components/shared/auth/platform-login-configs";

export default function CrmLoginPage() {
  return <StandalonePlatformLogin config={buildCrmLoginConfig("/")} />;
}
