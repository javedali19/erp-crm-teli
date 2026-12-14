import {
  handlePlatformUsersGet,
  handlePlatformUsersPatch,
  handlePlatformUsersPost,
} from "@nexus/platform-engine";

export async function GET(request: Request) {
  return handlePlatformUsersGet(request, "teli");
}

export async function POST(request: Request) {
  return handlePlatformUsersPost(request, "teli");
}

export async function PATCH(request: Request) {
  return handlePlatformUsersPatch(request, "teli");
}
