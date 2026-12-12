/**
 * Security headers and Content-Security-Policy. No imports (and no "@/" aliases) so next.config.ts can load it.
 *
 * Two policies, on purpose:
 *  - PUBLIC pages are statically generated and cached (ISR), so they cannot carry a per-request nonce. They get a
 *    fixed policy that allows inline scripts (Next's own hydration payload and our small boot gate are inline).
 *    That is acceptable because the public site renders no user-supplied HTML, and every other directive is strict:
 *    no plugins, no <base> hijacking, forms only to ourselves, images only from us and Cloudinary, no framing by others.
 *  - ADMIN pages are always dynamic (they read the session cookie), so proxy.ts gives each request a fresh nonce and a
 *    strict policy: scripts only with that nonce ('strict-dynamic'), no inline script, no framing at all.
 */
export const CLOUDINARY_IMG = "https://res.cloudinary.com";

const isDev = process.env.NODE_ENV === "development";

const join = (d: Record<string, string[] | true>) =>
  Object.entries(d)
    .map(([k, v]) => (v === true ? k : `${k} ${v.join(" ")}`))
    .join("; ");

const common = (): Record<string, string[] | true> => ({
  "default-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:", CLOUDINARY_IMG],
  "font-src": ["'self'", "data:"],
  "connect-src": isDev ? ["'self'", "ws:", "wss:"] : ["'self'"],
  "manifest-src": ["'self'"],
  "worker-src": ["'self'", "blob:"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
});

export function publicCsp(): string {
  const d = common();
  d["script-src"] = ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])];
  d["style-src"] = ["'self'", "'unsafe-inline'"];
  d["object-src"] = ["'self'"]; // the resume page embeds /resume/view in an <object>
  d["frame-ancestors"] = ["'self'"];
  if (!isDev) d["upgrade-insecure-requests"] = true;
  return join(d);
}

export function adminCsp(nonce: string): string {
  const d = common();
  d["script-src"] = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])];
  d["style-src"] = ["'self'", `'nonce-${nonce}'`];
  d["style-src-attr"] = ["'unsafe-inline'"]; // React style="" attributes; cannot run script
  d["object-src"] = ["'none'"];
  d["frame-ancestors"] = ["'none'"];
  if (!isDev) d["upgrade-insecure-requests"] = true;
  return join(d);
}

export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/** Headers for every response. CSP for public pages is added separately (admin builds its own in proxy.ts). */
export const baseSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // Two years. No `preload` on purpose: that is an irreversible commitment the site owner should choose.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];
