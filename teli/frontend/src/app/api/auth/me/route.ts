import { handlePlatformMeDelete, handlePlatformMeGet } from "@nexus/platform-engine";

export async function GET(request: Request) {
  return handlePlatformMeGet(request, "teli");
}

export async function DELETE(request: Request) {
  return handlePlatformMeDelete(request, "teli");
}
