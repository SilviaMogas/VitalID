import { NextResponse, type NextRequest } from "next/server";
import { isStrictSameOrigin } from "@/lib/same-origin";

// Rolls an expired member access token over before any server component or
// route handler reads it, so an idle member is never resolved as the
// unauthenticated (Fatima demo) request.

const ACCESS_COOKIE = "vitalid_at";
const REFRESH_COOKIE = "vitalid_rt";
const YEAR = 60 * 60 * 24 * 365;
const REFRESH_SKEW_SECONDS = 60;

// Non-browser callers that authenticate without cookies (signatures or bearer tokens).
const CSRF_EXEMPT_PREFIXES = [
  "/api/stripe/webhook",
  "/api/connectors/wearables/ingest",
  "/api/connectors/pocket/webhook/",
  "/api/mobile/v1/",
  "/api/mcp/",
];
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Hosts that must never be redirected to HTTPS (local dev, tests, previews).
const INSECURE_LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

// Redirect plain-HTTP requests to HTTPS. Only fires when the edge/origin
// explicitly reports a non-https protocol via x-forwarded-proto, so local
// dev (no such header) and health checks that hit the origin directly are
// left untouched. 308 keeps the HTTP method and body intact.
export function httpsRedirect(request: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV !== "production") return null;

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (!forwardedProto || forwardedProto === "https") return null;

  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const hostname = host.split(":")[0];
  if (!hostname) return null;
  if (INSECURE_LOCAL_HOSTS.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    return null;
  }

  const redirectUrl = new URL(request.url);
  redirectUrl.protocol = "https:";
  if (redirectUrl.port === "80") redirectUrl.port = "";
  return NextResponse.redirect(redirectUrl, 308);
}

export function csrfRejection(request: NextRequest): NextResponse | null {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith("/api/") || SAFE_METHODS.has(request.method)) return null;
  if (CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;
  if (isStrictSameOrigin(request)) return null;
  return NextResponse.json(
    { error: "forbidden" },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}

function accessTokenExpiry(token: string): number | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

function needsRefresh(accessToken: string | undefined): boolean {
  if (!accessToken) return true;
  const exp = accessTokenExpiry(accessToken);
  if (exp === null) return true;
  return exp - Date.now() / 1000 < REFRESH_SKEW_SECONDS;
}

async function refreshTokens(
  refreshToken: string,
): Promise<{ access_token: string; refresh_token: string } | null> {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !apiKey) return null;
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: apiKey },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string; refresh_token?: string };
    if (!data.access_token || !data.refresh_token) return null;
    return { access_token: data.access_token, refresh_token: data.refresh_token };
  } catch {
    return null;
  }
}

function cookieOpts(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  const headers: [string, string][] = [
    ["Strict-Transport-Security", "max-age=63072000; includeSubDomains"],
    ["X-Content-Type-Options", "nosniff"],
    ["X-Frame-Options", "SAMEORIGIN"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ];
  for (const [key, value] of headers) {
    if (!response.headers.has(key)) response.headers.set(key, value);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const redirected = httpsRedirect(request);
  if (redirected) return redirected;

  const rejected = csrfRejection(request);
  if (rejected) return applySecurityHeaders(rejected);

  const at = request.cookies.get(ACCESS_COOKIE)?.value;
  const rt = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!rt || !needsRefresh(at)) return applySecurityHeaders(NextResponse.next());

  const refreshed = await refreshTokens(rt);
  if (!refreshed) {
    // Dead session: drop the cookies so downstream code sees a signed-out
    // request instead of a member with an unusable token.
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request });
    response.cookies.delete(ACCESS_COOKIE);
    response.cookies.delete(REFRESH_COOKIE);
    return applySecurityHeaders(response);
  }

  request.cookies.set(ACCESS_COOKIE, refreshed.access_token);
  request.cookies.set(REFRESH_COOKIE, refreshed.refresh_token);
  const response = NextResponse.next({ request });
  response.cookies.set(ACCESS_COOKIE, refreshed.access_token, cookieOpts(YEAR));
  response.cookies.set(REFRESH_COOKIE, refreshed.refresh_token, cookieOpts(YEAR));
  return applySecurityHeaders(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|demo/|companions/|brand/).*)"],
};
