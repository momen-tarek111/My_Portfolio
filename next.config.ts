import type { NextConfig } from "next";
import { baseSecurityHeaders, publicCsp } from "./src/lib/security/headers";

// Canonical URLs, the sitemap, Open Graph and structured data all derive from this. A production build that still points at localhost
// would publish wrong URLs, so say so loudly (it does not fail the build: local production builds are normal).
if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL && process.argv.includes("build")) {
  console.warn("\n[seo] NEXT_PUBLIC_SITE_URL is not set: canonical URLs, sitemap and social tags will use http://localhost:3000.\n");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: baseSecurityHeaders },
      // Public pages: SAMEORIGIN framing (the resume page embeds its own PDF) and the static CSP.
      // /admin is excluded: proxy.ts sets its stricter, nonce-based CSP and DENY framing.
      {
        source: "/((?!admin(?:/|$)).*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: publicCsp() },
        ],
      },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
