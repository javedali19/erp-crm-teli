"use client";

import { StandalonePlatformLogin } from "@/components/shared/auth/standalone-platform-login";
import { buildTeliLoginConfig } from "@/components/shared/auth/platform-login-configs";

export default function TeliLoginPage() {
  return <StandalonePlatformLogin config={buildTeliLoginConfig("/")} />;
}
