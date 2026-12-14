import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

type PillarScope = "erp" | "crm" | "teli";

interface EdgeClaims {
  sub: string;
  role: string;
  allowedPlatforms: string[];
  issuedForPlatform?: string;
  exp: number;
}

const COOKIE_NAMES = {
  erp: "nexus_erp_session",
  crm: "nexus_crm_session",
  teli: "nexus_teli_session",
  unified: "nexus_unified_session",
} as const;

function getEdgeSecret(): string {
  return (
    process.env.NEXUS_AUTH_SECRET ||
    process.env.JWT_SECRET ||
    "nexus-dev-local-hmac-signing-key-32-chars!"
  );
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlDecodeUtf8(input: string): string {
  const bytes = base64UrlToUint8Array(input);
  return new TextDecoder().decode(bytes);
}

async function verifyJwtEdge(token: string | undefined): Promise<EdgeClaims | null> {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(getEdgeSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToUint8Array(signature);
    const dataBytes = enc.encode(`${header}.${payload}`);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as BufferSource,
      dataBytes as BufferSource
    );
    if (!valid) return null;

    const claims = JSON.parse(base64UrlDecodeUtf8(payload)) as EdgeClaims;
    const now = Math.floor(Date.now() / 1000);
    if (!claims || claims.exp < now) return null;
    return claims;
  } catch {
    return null;
  }
}

function detectRequiredPillar(pathname: string): PillarScope | null {
  if (pathname === "/erp" || pathname.startsWith("/erp/")) return "erp";
  if (pathname === "/crm" || pathname.startsWith("/crm/")) return "crm";
  if (pathname === "/teli" || pathname.startsWith("/teli/")) return "teli";
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const requiredPlatform = detectRequiredPillar(pathname);
  if (!requiredPlatform) {
    return NextResponse.next();
  }

  const platformToken = request.cookies.get(COOKIE_NAMES[requiredPlatform])?.value;
  const unifiedToken = request.cookies.get(COOKIE_NAMES.unified)?.value;

  const platformClaims = await verifyJwtEdge(platformToken);
  if (platformClaims) {
    const scopeOk =
      !platformClaims.issuedForPlatform ||
      platformClaims.issuedForPlatform === "unified" ||
      platformClaims.issuedForPlatform === requiredPlatform;
    const allowedOk =
      platformClaims.role === "super_admin" ||
      platformClaims.allowedPlatforms.includes(requiredPlatform);

    if (scopeOk && allowedOk) {
      return NextResponse.next();
    }
    return NextResponse.redirect(
      new URL(`/unauthorized?required=${requiredPlatform}`, request.url)
    );
  }

  const unifiedClaims = await verifyJwtEdge(unifiedToken);
  if (unifiedClaims) {
    if (
      unifiedClaims.role === "super_admin" ||
      unifiedClaims.allowedPlatforms.includes(requiredPlatform)
    ) {
      return NextResponse.next();
    }
    return NextResponse.redirect(
      new URL(`/unauthorized?required=${requiredPlatform}`, request.url)
    );
  }

  // If user holds an active session for a DIFFERENT platform (e.g. CRM user trying /erp/dashboard),
  // deny explicitly instead of silently letting them into another platform.
  for (const other of ["erp", "crm", "teli"] as PillarScope[]) {
    if (other === requiredPlatform) continue;
    const otherToken = request.cookies.get(COOKIE_NAMES[other])?.value;
    const otherClaims = await verifyJwtEdge(otherToken);
    if (otherClaims) {
      return NextResponse.redirect(
        new URL(
          `/unauthorized?required=${requiredPlatform}&from=${other}`,
          request.url
        )
      );
    }
  }

  return NextResponse.redirect(
    new URL(`/login/${requiredPlatform}`, request.url)
  );
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
