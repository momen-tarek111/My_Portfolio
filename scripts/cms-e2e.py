"""CMS route checks against a RUNNING production server with admin env set but NO MONGODB_URI.
Usage: PW=<admin password> ADMIN_EMAIL=<email> BASE_URL=http://localhost:3000 python3 scripts/cms-e2e.py
Verifies every admin route is gated, renders, and degrades to a clear 'connect a database' state."""
import html as H, http.cookiejar, os, re, sys, urllib.error, urllib.request, uuid

B = os.environ.get("BASE_URL", "http://localhost:3000"); PW = os.environ["PW"]; EMAIL = os.environ["ADMIN_EMAIL"]
NAME = "__Host-portfolio_admin"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
def req(path, cookie=None, data=None, headers=None):
    h = dict(headers or {}); 
    if cookie: h["Cookie"] = cookie
    r = urllib.request.Request(B + path, data=data, headers=h, method="POST" if data else "GET")
    try:
        x = urllib.request.build_opener(NoRedirect).open(r); return x.status, x.read().decode(), x.headers
    except urllib.error.HTTPError as e: return e.code, e.read().decode(), e.headers
def fields(page):
    out = {}
    for tag in re.findall(r'<input type="hidden"[^>]*>', page):
        n = re.search(r'name="([^"]*)"', tag); v = re.search(r'value="([^"]*)"', tag)
        if n: out[H.unescape(n.group(1))] = H.unescape(v.group(1)) if v else ""
    return out
def post(path, f, cookie=None):
    b = uuid.uuid4().hex
    body = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in f.items()) + f"--{b}--\r\n".encode()
    return req(path, cookie, body, {"Content-Type": f"multipart/form-data; boundary={b}", "Origin": B})
ok = True
def check(n, c, x=""):
    global ok; ok &= bool(c); print(("  ok   " if c else "  FAIL "), n, x)

_, page, _ = req("/admin/login"); f = fields(page); f.update(email=EMAIL, password=PW)
_, _, h = post("/admin/login", f)
val = next((c.split(";")[0].split("=", 1)[1] for c in (h.get_all("Set-Cookie") or []) if c.startswith(NAME + "=") and "Max-Age=0" not in c), "")
check("signed in", bool(val)); cookie = f"{NAME}={val}"

ID = "507f1f77bcf86cd799439011"
routes = ["/admin", "/admin/projects", "/admin/projects/new", f"/admin/projects/{ID}", "/admin/experience", "/admin/experience/new",
          "/admin/skills", "/admin/skills/new", "/admin/education", "/admin/education/new", "/admin/certificates", "/admin/certificates/new", "/admin/settings"]
for r in routes:
    s, _, _ = req(r)
    check(f"{r} redirects to login when signed out", s in (307, 308), f"[{s}]")
    s, body, h = req(r, cookie)
    check(f"{r} renders when signed in and explains the missing database", s == 200 and "Connect a database" in body, f"[{s}]")
    check(f"{r} is not cacheable and not indexable", "no-store" in (h.get("Cache-Control") or "") and "noindex" in (h.get("X-Robots-Tag") or ""))
s, body, _ = req("/admin/projects/not-an-id", cookie)
check("a malformed id does not crash (200 db notice or 404)", s in (200, 404), f"[{s}]")
s, body, _ = req("/admin", cookie)
check("sidebar links the CMS sections", all(x in body for x in ["/admin/projects", "/admin/skills", "/admin/settings"]))
s, body, _ = req("/admin/projects/new", cookie)
check("no stack trace leaks into the page", "at Object." not in body and "node_modules" not in body)
for p in ["/", "/projects", "/projects/yoom", "/experience", "/about", "/contact", "/resume"]:
    s, _, _ = req(p); check(f"public {p} still 200", s == 200, f"[{s}]")
print("\nALL CMS ROUTE CHECKS PASSED" if ok else "\nFAILURES"); sys.exit(0 if ok else 1)
