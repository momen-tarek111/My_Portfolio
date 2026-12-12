"""Analytics checks against a RUNNING production server.
  MODE=nodb       : no MONGODB_URI (analytics disabled; every validation path still runs)
  MODE=fakeinfra  : unreachable MONGODB_URI + CRON_SECRET set (SESSION_VALUE = admin cookie minted with the same AUTH_SECRET)
Usage: MODE=nodb PW=... ADMIN_EMAIL=... BASE_URL=http://localhost:3000 python3 scripts/analytics-e2e.py
It deliberately trips the analytics rate limit (120/min per IP); restart the server to reset in-memory counters."""
import html as H, json, os, re, sys, time, urllib.error, urllib.request, uuid

B = os.environ.get("BASE_URL", "http://localhost:3000"); MODE = os.environ["MODE"]
PW = os.environ.get("PW", ""); EMAIL = os.environ.get("ADMIN_EMAIL", ""); NAME = "__Host-portfolio_admin"
CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
def req(path, method=None, body=None, headers=None, timeout=60):
    r = urllib.request.Request(B + path, data=body, headers=headers or {}, method=method or ("POST" if body is not None else "GET"))
    try:
        x = urllib.request.build_opener(NoRedirect).open(r, timeout=timeout); return x.status, x.read(), x.headers
    except urllib.error.HTTPError as e: return e.code, e.read(), e.headers
ok = True
def check(n, c, x=""):
    global ok; ok &= bool(c); print(("  ok   " if c else "  FAIL "), n, x)
ID = lambda: str(uuid.uuid4())
ip_n = [0]
def fresh_ip(): ip_n[0] += 1; return f"203.0.114.{ip_n[0]}"
def post(kind, payload, ip=None, origin=True, ua=CHROME, ctype="application/json", raw=None, cookie=None, timeout=60):
    body = raw if raw is not None else json.dumps(payload).encode()
    h = {"Content-Type": ctype, "X-Forwarded-For": ip or fresh_ip()}
    if ua is not None: h["User-Agent"] = ua
    if origin is True: h["Origin"] = B
    elif origin: h["Origin"] = origin
    if cookie: h["Cookie"] = cookie
    return req(f"/api/analytics/{kind}", body=body, headers=h, timeout=timeout)
ENTER = lambda **o: {"kind": "enter", "pvid": ID(), "sid": ID(), "vid": ID(), "path": "/projects/yoom?utm=1", "referrer": "https://www.google.com/search?q=x", "touch": False, **o}
tag = lambda h: h.get("X-Analytics")

print("Privacy and disclosure")
s, b, h = req("/"); home = b.decode()
check("footer carries the anonymous-analytics disclosure and a privacy link", "This site uses anonymous usage analytics to improve the experience." in home and 'href="/privacy"' in home)
s, b, h = req("/privacy"); t = b.decode().replace("<!-- -->", "")  # React splits interpolated text with comment markers
check("/privacy renders", s == 200, f"[{s}]")
check("it states what is and isn't collected", all(x in t for x in ["No cookies", "No IP addresses", "Do Not Track", "400 days", "localStorage"]))
check("sitemap lists /privacy", "/privacy" in req("/sitemap.xml")[1].decode())
for p in ["/", "/projects", "/privacy", "/contact"]:
    check(f"public {p} sets no cookies", req(p)[2].get("Set-Cookie") is None)
chunks = set(re.findall(r'/_next/static/[^"\']+\.js', home))
found = any(b"/api/analytics/pageview" in req(c)[1] for c in sorted(chunks))
check("the tracker ships in the public bundle", found, f"{len(chunks)} scripts scanned")
al = req("/admin/login")[1].decode()
achunks = set(re.findall(r'/_next/static/[^"\']+\.js', al))
check("the admin area does not load the tracker", not any(b"/api/analytics/pageview" in req(c)[1] for c in sorted(achunks)), f"{len(achunks)} scripts scanned")

print("Collection endpoints")
s, b, h = post("pageview", ENTER())
if MODE == "nodb":
    check("valid page view with no database -> 204, acknowledged as off", s == 204 and tag(h) == "off", f"[{s}] {tag(h)}")
    s, b, h = post("pageview", {"kind": "leave", "pvid": ID(), "sid": ID(), "durationMs": 12000})
    check("valid leave signal -> 204", s == 204 and tag(h) == "off", f"[{s}] {tag(h)}")
    s, b, h = post("event", {"name": "github_click", "sid": ID(), "vid": ID(), "host": "github.com"})
    check("valid interaction event -> 204", s == 204 and tag(h) == "off", f"[{s}] {tag(h)}")
    s, b, h = post("pageview", ENTER(), ctype="text/plain;charset=UTF-8")
    check("text/plain bodies (default sendBeacon strings) are accepted", s == 204, f"[{s}]")
    check("responses have an empty body and are never cached", b == b"" and "no-store" in (h.get("Cache-Control") or ""))
    check("responses set no cookies", h.get("Set-Cookie") is None)
    for name in ["cv_download", "cv_view", "contact_submit", "subscriber_signup", "project_view"]:
        s, _, _ = post("event", {"name": name, "sid": ID(), "vid": ID()}); check(f"browser can't raise server-only event '{name}' (400)", s == 400, f"[{s}]")
    s, _, _ = post("event", {"name": "project_live_click", "sid": ID(), "vid": ID()}); check("project event without a project -> 400", s == 400, f"[{s}]")
    for label, p in [("empty", {}), ("short ids", ENTER(sid="x")), ("wrong kind", {"kind": "nope"}), ("bad duration", {"kind": "leave", "pvid": ID(), "sid": ID(), "durationMs": "10"})]:
        s, _, _ = post("pageview", p); check(f"invalid payload ({label}) -> 400", s == 400, f"[{s}]")
    s, _, _ = post("pageview", None, raw=b"{not json"); check("malformed JSON -> 400", s == 400, f"[{s}]")
    s, _, _ = post("pageview", ENTER(), origin="https://evil.example"); check("cross-site POST -> 403", s == 403, f"[{s}]")
    s, _, _ = post("pageview", ENTER(referrer="x" * 5000)); check("oversized body -> 413", s == 413, f"[{s}]")
    for ua in ["Googlebot/2.1", "curl/8.5.0", "HeadlessChrome/120", ""]:
        s, _, h = post("pageview", ENTER(), ua=ua); check(f"bot user agent {ua[:12]!r} -> ignored", s == 204 and tag(h) == "ignored", f"[{s}] {tag(h)}")
    s, _, _ = req("/api/analytics/pageview", method="GET"); check("GET is not allowed (405)", s == 405, f"[{s}]")
    s, _, _ = req("/api/analytics/other", method="POST", body=b"{}"); check("unknown analytics endpoint -> 404", s == 404, f"[{s}]")
    ip = "198.51.100.200"; codes = [post("pageview", ENTER(), ip=ip)[0] for _ in range(125)]
    check("rate limit: 120 per minute per IP, then 429", codes[:120].count(204) == 120 and set(codes[120:]) == {429}, f"{codes[:3]}...{codes[-3:]}")
    s, _, h = post("pageview", ENTER(), ip=ip); check("429 carries Retry-After", s == 429 and h.get("Retry-After") == "60")
    check("another IP is not affected", post("pageview", ENTER(), ip="198.51.100.201")[0] == 204)
else:
    admin = f"{NAME}={os.environ['SESSION_VALUE']}"
    s, _, h = post("pageview", ENTER(), cookie=admin)
    check("the site owner's own visit is ignored (never reaches the database)", s == 204 and tag(h) == "ignored", f"[{s}] {tag(h)}")
    s, _, h = post("event", {"name": "github_click", "sid": ID(), "vid": ID()}, cookie=admin)
    check("the site owner's clicks are ignored too", s == 204 and tag(h) == "ignored", f"[{s}] {tag(h)}")
    t0 = time.time(); s, b, h = post("pageview", ENTER(), timeout=60)
    check("database down -> 503, no body, no internals, never a crash", s == 503 and b == b"" and tag(h) == "unavailable", f"[{s}] {time.time() - t0:.1f}s")
    s, _, _ = post("pageview", ENTER(), origin="https://evil.example"); check("cross-site still refused (403)", s == 403)
    s, _, h = post("pageview", ENTER(), ua="Googlebot/2.1"); check("bots still ignored without touching the database", s == 204 and tag(h) == "ignored")

print("Cron rollup endpoint")
s, _, _ = req("/api/cron/analytics")
if MODE == "nodb":
    check("disabled (404) until CRON_SECRET is configured", s == 404, f"[{s}]")
else:
    check("no credentials -> 401", s == 401, f"[{s}]")
    s, b, _ = req("/api/cron/analytics", headers={"Authorization": "Bearer wrong-secret-value-123"}); check("wrong secret -> 401", s == 401, f"[{s}]")
    s, _, _ = req("/api/cron/analytics", headers={"Authorization": "Bearer short"}); check("secret of a different length -> 401", s == 401, f"[{s}]")
    s, _, _ = req("/api/cron/analytics", headers={"Authorization": os.environ["CRON_SECRET"]}); check("missing 'Bearer' scheme -> 401", s == 401, f"[{s}]")
    s, b, _ = req("/api/cron/analytics?days=3", headers={"Authorization": f"Bearer {os.environ['CRON_SECRET']}"}, timeout=60)
    check("correct secret + unreachable database -> clean 500, no internals", s == 500 and not re.search(rb"ECONNREFUSED|mongo|127\.0\.0\.1|at \w+ \(", b, re.I), f"[{s}] {b[:80]!r}")
    s, _, _ = req("/api/cron/analytics", method="POST", body=b""); check("POST is not allowed (405)", s == 405, f"[{s}]")

print("Admin")
def login():
    if MODE == "fakeinfra": return os.environ["SESSION_VALUE"]
    _, page, _ = req("/admin/login"); f = {}
    for tag_ in re.findall(r'<input type="hidden"[^>]*>', page.decode()):
        n = re.search(r'name="([^"]*)"', tag_); v = re.search(r'value="([^"]*)"', tag_)
        if n: f[H.unescape(n.group(1))] = H.unescape(v.group(1)) if v else ""
    f.update(email=EMAIL, password=PW); bd = uuid.uuid4().hex
    body = b"".join(f'--{bd}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in f.items()) + f"--{bd}--\r\n".encode()
    _, _, h = req("/admin/login", body=body, headers={"Content-Type": f"multipart/form-data; boundary={bd}", "Origin": B})
    return next((c.split(";")[0].split("=", 1)[1] for c in (h.get_all("Set-Cookie") or []) if c.startswith(NAME + "=") and "Max-Age=0" not in c), "")
val = login(); check("have a session", bool(val)); ck = {"Cookie": f"{NAME}={val}"}
check("/admin/analytics requires a session", req("/admin/analytics")[0] in (307, 308))
s, b, h = req("/admin/analytics", headers=ck); t = b.decode()
if MODE == "nodb": check("/admin/analytics explains the missing database", s == 200 and "Connect a database" in t, f"[{s}]")
else: check("/admin/analytics fails safely when the database is down", s in (200, 500) and not re.search(r"ECONNREFUSED|MongooseServerSelection|127\.0\.0\.1|node_modules", t), f"[{s}]")
check("it is no-store and noindex", "no-store" in (h.get("Cache-Control") or "") and "noindex" in (h.get("X-Robots-Tag") or ""))
check("sidebar links Analytics", "/admin/analytics" in req("/admin", headers=ck)[1].decode())
print("Dashboard URLs")
URLS = ["/admin/analytics?range=today", "/admin/analytics?range=7d", "/admin/analytics?range=30d", "/admin/analytics?range=90d", "/admin/analytics?range=all",
        "/admin/analytics?range=custom&from=2026-01-01&to=2026-02-01", "/admin/analytics?range=custom&from=2026-02-30&to=x",
        "/admin/analytics?range=%3Cscript%3Ealert(1)%3C/script%3E", "/admin/analytics?range=custom&from=..%2F..%2Fetc&to=%27%20OR%201%3D1",
        "/admin/analytics?range=" + "x" * 3000, "/admin/analytics?from=2026-01-01&to=2026-01-02", "/admin/analytics?range=7d&range=all"]
for u in URLS:
    label = u.replace("/admin/analytics", "")[:48]
    check(f"{label} requires a session", req(u)[0] in (307, 308))
    s, b, h = req(u, headers=ck); t = b.decode()
    leak = re.search(r"ECONNREFUSED|MongooseServerSelection|127\.0\.0\.1|node_modules|at \w+ \(|<script>alert", t)
    if MODE == "nodb": check(f"{label} renders the 'connect a database' notice safely", s == 200 and "Connect a database" in t and not leak, f"[{s}]")
    else: check(f"{label} fails with a clear message, no internals", s in (200, 500) and not leak and (s == 500 or "reach the database" in t), f"[{s}]")


if MODE == "nodb":
    print("Resume tracking never breaks serving (needs public/resume-dev.pdf)")
    if os.path.exists("public/resume-dev.pdf"):
        s, b, h = req("/resume/view", headers={"User-Agent": CHROME}); check("/resume/view still serves the PDF", s == 200 and b.startswith(b"%PDF-"), f"[{s}]")
        s, b, h2 = req("/resume/download", headers={"User-Agent": CHROME}); check("/resume/download still serves it as an attachment", s == 200 and "attachment" in h2.get("Content-Disposition", ""), f"[{s}]")
        s, _, _ = req("/resume/view", headers={"User-Agent": CHROME, "If-None-Match": h.get("ETag"), **ck}); check("a signed-in admin's view is served normally (and not counted)", s == 304, f"[{s}]")
        s, _, _ = req("/resume/view", headers={"User-Agent": "Googlebot/2.1"}); check("bots can still fetch it", s == 200, f"[{s}]")
    else: print("   (skipped: no public/resume-dev.pdf)")
for p in ["/", "/projects", "/about", "/contact", "/resume"]:
    check(f"public {p} still 200", req(p)[0] == 200)
print("\nALL ANALYTICS CHECKS PASSED" if ok else "\nFAILURES"); sys.exit(0 if ok else 1)
