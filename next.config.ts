import type { NextConfig } from "next";

// Security headers applied to every response Next.js serves (HTML pages,
// API routes and static assets). CSP is Report-Only on purpose: it logs
// violations without blocking anything, so it can be tightened and enforced
// later without risking breakage.
const SECURITY_HEADERS: { key: string; value: string }[] = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Kept because the CSP below is Report-Only, so frame-ancestors there does
  // not actually enforce framing protection yet.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline'",
      // 'unsafe-inline' is required for Next.js inline bootstrap scripts and
      // the JSON-LD block in app/layout.tsx.
      "script-src 'self' 'unsafe-inline' https:",
      // Supabase (NEXT_PUBLIC_SUPABASE_URL) and third-party wearable APIs.
      "connect-src 'self' https: wss: https://*.supabase.co",
      "font-src 'self' data: https:",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https:",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
      {
        // Indexing hints only; access checks remain responsible for privacy.
        source: "/shared/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Unlisted briefing. Keep the secret slug out of robots.txt; headers cover every /deck path.
        source: "/deck/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      ...[
        "/", "/share/:path*", "/checkout/:path*", "/onboarding/:path*",
        "/signin/:path*", "/signup/:path*", "/welcome/:path*", "/trends/:path*",
        "/coach/:path*", "/community/:path*", "/connectors/:path*", "/focus/:path*",
        "/more/:path*", "/vital-id/:path*", "/wellness/:path*",
      ].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      })),
    ];
  },
};

export default nextConfig;
