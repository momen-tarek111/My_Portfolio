import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/session";
import { adminCsp, makeNonce } from "@/lib/security/headers";

/**
 * Optimistic gate only: a fast redirect/401 for unauthenticated requests. Real authorization is
 * re-checked server-side in requireAdmin() and withAdmin(); never rely on this file alone.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const isLogin = pathname === "/admin/login";

  // Strict per-request CSP for the admin UI. Next reads the nonce from the request's CSP header and applies it to its scripts.
  const nonce = makeNonce();
  const csp = adminCsp(nonce);
  const passThrough = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
    const r = NextResponse.next({ request: { headers: requestHeaders } });
    r.headers.set("Content-Security-Policy", csp);
    r.headers.set("X-Frame-Options", "DENY");
    return r;
  };

  let res: NextResponse;
  if (pathname.startsWith("/api/admin")) {
    res = session
      ? NextResponse.next()
      : NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  } else if (isLogin && session) {
    res = NextResponse.redirect(new URL("/admin", request.url));
  } else if (!isLogin && !session) {
    const url = new URL("/admin/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname);
    res = NextResponse.redirect(url);
  } else {
    res = passThrough();
  }
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
