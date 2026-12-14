import {
  handlePlatformUsersGet,
  handlePlatformUsersPatch,
  handlePlatformUsersPost,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  return handlePlatformUsersGet(request, "erp");
}

export async function POST(request: Request) {
  return handlePlatformUsersPost(request, "erp");
}

export async function PATCH(request: Request) {
  return handlePlatformUsersPatch(request, "erp");
}
