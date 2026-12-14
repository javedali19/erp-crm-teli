import {
  handlePlatformPasswordResetComplete,
  handlePlatformPasswordResetRequest,
} from "@nexus/platform-engine";

export async function POST(request: Request) {
  return handlePlatformPasswordResetRequest(request, "teli");
}

export async function PATCH(request: Request) {
  return handlePlatformPasswordResetComplete(request, "teli");
}
