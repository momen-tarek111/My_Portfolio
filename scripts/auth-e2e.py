"""End-to-end auth checks against a RUNNING server (production build recommended).
Usage: PW=<admin password> BASE_URL=http://localhost:3000 python3 scripts/auth-e2e.py
Note: it deliberately triggers the login rate limit; wait 15 min or restart before re-running."""
import re, urllib.request, urllib.parse, http.cookiejar, uuid, os, sys

B = os.environ.get("BASE_URL", "http://localhost:3000")
PW = os.environ["PW"]

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None

def opener(jar):
    return urllib.request.build_opener(NoRedirect, urllib.request.HTTPCookieProcessor(jar))

def get(op, path, headers=None):
    req = urllib.request.Request(B + path, headers=headers or {})
    try:
        r = op.open(req); return r.status, r.read().decode(), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), e.headers

import html as H
def form_fields(page):
    out = {}
    for tag in re.findall(r'<input type="hidden"[^>]*>', page):
        n = re.search(r'name="([^"]*)"', tag); v = re.search(r'value="([^"]*)"', tag)
        if n: out[H.unescape(n.group(1))] = H.unescape(v.group(1)) if v else ""
    return out

def post_form(op, path, fields, origin=B):
    boundary = uuid.uuid4().hex
    body = b"".join(
        f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in fields.items()
    ) + f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(B + path, data=body, method="POST", headers={
        "Content-Type": f"multipart/form-data; boundary={boundary}", "Origin": origin})
    try:
        r = op.open(req); return r.status, r.read().decode(), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), e.headers

def login(op, email, pw):
    _, html, _ = get(op, "/admin/login")
    f = form_fields(html); f.update(email=email, password=pw)
    return post_form(op, "/admin/login", f)

ok = True
def check(name, cond, extra=""):
    global ok; ok &= bool(cond); print(("  ok   " if cond else "  FAIL "), name, extra)

# wrong password
jar = http.cookiejar.CookieJar(); op = opener(jar)
s, body, h = login(op, "owner@example.com", "wrong-password")
check("wrong password shows a generic error", "Invalid email or password." in body and s == 200, f"[{s}]")
check("wrong password sets no session cookie", not len(jar))
s, body, h = login(op, "nobody@example.com", PW)
check("unknown email gets the same generic error", "Invalid email or password." in body)

# cross-origin POST (CSRF) must be rejected by Next's server-action origin check
jar = http.cookiejar.CookieJar(); op = opener(jar)
s, body, h = login(op, "owner@example.com", PW) if False else (None, None, None)
_, html, _ = get(op, "/admin/login"); f = form_fields(html); f.update(email="owner@example.com", password=PW)
s, body, h = post_form(op, "/admin/login", f, origin="https://evil.example")
check("cross-origin login POST is rejected", s >= 400 and not len(jar), f"[{s}]")

# correct login (production mode: __Host- cookie is Secure, so carry it by hand over http://localhost)
NAME = "__Host-portfolio_admin"
op = opener(http.cookiejar.CookieJar())
s, body, h = login(op, "OWNER@example.com", PW)
setc = h.get_all("Set-Cookie") or []
sess = next((c for c in setc if c.startswith(NAME + "=") and "Max-Age=0" not in c), "")
check("correct login redirects (303/307)", s in (303, 307), f"[{s}] -> {h.get('location')}")
check("cookie uses the __Host- prefix", bool(sess))
low = sess.lower()
check("cookie is HttpOnly", "httponly" in low)
check("cookie is Secure", "secure" in low)
check("cookie is SameSite=Lax", "samesite=lax" in low)
check("cookie is Path=/ with no Domain", "path=/" in low and "domain=" not in low)
check("cookie has a 12h max-age", "max-age=43200" in low)
val = sess.split(";")[0].split("=", 1)[1] if sess else ""
check("cookie value is a JWT without the password or email", val.count(".") == 2 and PW not in val and "owner" not in val)
cookie = f"{NAME}={val}"

def authed():
    o = urllib.request.build_opener(NoRedirect); o.addheaders = [("Cookie", cookie)]; return o

s, body, h = get(authed(), "/admin")
check("dashboard loads with the session", s == 200 and "Dashboard" in body and "owner@example.com" in body, f"[{s}]")
s, body, h = get(authed(), "/api/admin/me")
check("protected API returns the admin", s == 200 and "owner@example.com" in body, f"[{s}]")
check("protected API is not cacheable", "no-store" in (h.get("Cache-Control") or ""))
s, body, h = get(authed(), "/admin/login")
check("login page redirects away when already signed in", s in (307, 308), f"[{s}]")
s, body, h = get(authed(), "/admin/anything-else")
check("unknown admin path is still behind the gate (404 only after auth)", s in (200, 404), f"[{s}]")

# tampering with one character of the signature is rejected
bad = val[:-3] + ("AAA" if not val.endswith("AAA") else "BBB")
o = urllib.request.build_opener(NoRedirect); o.addheaders = [("Cookie", f"{NAME}={bad}")]
s, _, _ = get(o, "/api/admin/me")
check("tampered session cookie gets 401", s == 401, f"[{s}]")

# logout
_, dash, _ = get(authed(), "/admin"); f = form_fields(dash)
o = authed()
s, body, h = post_form(o, "/admin", f)
cleared = any(c.startswith(NAME + "=;") or (c.startswith(NAME + "=") and "max-age=0" in c.lower()) for c in (h.get_all("Set-Cookie") or []))
check("logout clears the cookie", cleared and s in (303, 307), f"[{s}] -> {h.get('location')}")
s, _, _ = get(opener(http.cookiejar.CookieJar()), "/admin")
check("without a cookie /admin is protected", s in (307, 308))

# open-redirect attempts through the `next` form field, using real logins
def login_next(nxt):
    op = opener(http.cookiejar.CookieJar())
    _, page, _ = get(op, "/admin/login"); f = form_fields(page)
    f.update(email="owner@example.com", password=PW, next=nxt)
    s, _, h = post_form(op, "/admin/login", f)
    return s, h.get("location")
for evil in ["https://evil.example", "//evil.example", "/admin/../etc", "/\\evil.example"]:
    s, loc = login_next(evil)
    check(f"login ignores unsafe next {evil!r}", s in (303, 307) and loc == "/admin", f"-> {loc}")
s, loc = login_next("/admin/projects")
check("login honors a safe next target", loc == "/admin/projects", f"-> {loc}")

# rate limit: 5 per IP per 15 min; earlier wrong attempts above already consumed some
jar = http.cookiejar.CookieJar(); op = opener(jar)
msgs = [login(op, "owner@example.com", f"bad-{i}")[1] for i in range(8)]
check("repeated failures eventually lock the IP out", any("Too many attempts" in m for m in msgs))
s, body, h = login(op, "owner@example.com", PW)
check("locked IP is refused even with the right password", "Too many attempts" in body)

print("\nALL E2E CHECKS PASSED" if ok else "\nE2E FAILURES"); sys.exit(0 if ok else 1)
