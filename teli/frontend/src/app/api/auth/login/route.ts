import { handlePlatformLogin } from "@nexus/platform-engine";

export async function POST(request: Request) {
  return handlePlatformLogin(request, "teli");
}
