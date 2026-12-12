"""Contact system checks against a RUNNING production server.
  MODE=nodb       : no MONGODB_URI, no RESEND_API_KEY
  MODE=fakeinfra  : unreachable MONGODB_URI + fake RESEND_API_KEY (needs SESSION_VALUE minted with the same AUTH_SECRET)
Usage: MODE=nodb PW=... ADMIN_EMAIL=... BASE_URL=http://localhost:3000 python3 scripts/contact-e2e.py
Note: it deliberately trips the contact rate limit (5 per IP per hour). Restart the server to reset the in-memory counters."""
import html as H, json, os, re, sys, urllib.error, urllib.parse, urllib.request, uuid

B = os.environ.get("BASE_URL", "http://localhost:3000"); MODE = os.environ["MODE"]
PW = os.environ.get("PW", ""); EMAIL = os.environ.get("ADMIN_EMAIL", ""); NAME = "__Host-portfolio_admin"
HOST = B.split("://", 1)[1]
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
def req(path, method=None, body=None, headers=None, timeout=60):
    r = urllib.request.Request(B + path, data=body, headers=headers or {}, method=method or ("POST" if body is not None else "GET"))
    try:
        x = urllib.request.build_opener(NoRedirect).open(r, timeout=timeout); return x.status, x.read().decode(), x.headers
    except urllib.error.HTTPError as e: return e.code, e.read().decode(), e.headers
ok = True
def check(n, c, x=""):
    global ok; ok &= bool(c); print(("  ok   " if c else "  FAIL "), n, x)
def j(t):
    try: return json.loads(t)
    except Exception: return {}
GOOD = {"name": "Sara Ahmed", "email": "sara@example.com", "subject": "Project inquiry", "message": "Hi Momen, I would like to talk about a project."}
ip_n = [0]
def fresh_ip():
    ip_n[0] += 1; return f"203.0.113.{ip_n[0]}"
def post(payload, ip=None, origin=True, ctype="application/json", raw=None):
    if raw is not None: body = raw
    elif ctype == "application/json": body = json.dumps(payload).encode()
    else: body = urllib.parse.urlencode(payload).encode()
    h = {"Content-Type": ctype, "X-Forwarded-For": ip or fresh_ip()}
    if origin is True: h["Origin"] = B
    elif origin: h["Origin"] = origin
    return req("/api/contact", body=body, headers=h)

print("Contact page and form")
s, page, h = req("/contact")
check("contact page renders", s == 200, f"[{s}]")
check("form posts to the API even without JavaScript", 'method="post"' in page and 'action="/api/contact"' in page)
check("every field has a visible label", all(re.search(rf'<label[^>]*for="[^"]+"[^>]*>{x}<', page) for x in ["Name", "Email", "Subject", "Message"]))
check("honeypot field exists, is off-screen, aria-hidden and not tabbable", 'name="website"' in page and 'aria-hidden="true"' in page and 'tabindex="-1"' in page and "-left-[9999px]" in page)
check("no mailto-form leftovers: the message is not placed in a URL", "mailto:?subject" not in page)
for p in ["/contact/sent", "/contact/problem"]:
    s, t, h = req(p); check(f"{p} renders and is noindex", s == 200 and "noindex" in t.lower(), f"[{s}]")

print("Contact API")
s, t, h = post(GOOD)
r = j(t)
if MODE == "nodb":
    check("valid message without a database -> 503 with a human message", s == 503 and "email me directly" in r.get("error", "").lower(), f"[{s}] {r}")
else:
    check("valid message with an unreachable store fails closed (503), not open", s == 503, f"[{s}] {r}")
check("API responses are never cached", "no-store" in (h.get("Cache-Control") or ""))
check("error body leaks nothing internal", not re.search(r"ECONNREFUSED|mongo|127\.0\.0\.1|at \w+ \(|node_modules|stack", t, re.I), t[:120])
if MODE == "nodb":
    s, t, _ = post({**GOOD, "email": "nope", "message": "short"})
    e = j(t).get("errors", {})
    check("invalid fields -> 422 with per-field messages", s == 422 and set(e) == {"email", "message"} and "valid email" in e["email"], f"[{s}] {e}")
    s, t, _ = post({})
    check("empty submission -> 422 naming all four fields", s == 422 and set(j(t).get("errors", {})) == {"name", "email", "subject", "message"}, f"[{s}]")
    s, t, _ = post({**GOOD, "website": "http://spam.example"})
    check("honeypot -> looks like success, nothing exposed", s == 200 and j(t) == {"ok": True}, f"[{s}] {t}")
    s, t, _ = post(GOOD, origin="https://evil.example")
    check("cross-site POST -> 403", s == 403, f"[{s}]")
    s, t, _ = post(None, raw=b"{not json")
    check("malformed JSON -> 400", s == 400, f"[{s}]")
    s, t, _ = post({**GOOD, "message": "x" * 20000})
    check("oversized body -> 413", s == 413, f"[{s}]")
    s, t, _ = post({**GOOD, "message": "x" * 12000 + " padding to exceed"}, ip=fresh_ip())
    check("a 12 KB message body is refused or limited, never crashes", s in (413, 422), f"[{s}]")
    s, t, h = post(GOOD, ctype="application/x-www-form-urlencoded")
    check("no-JS form post -> 303 to the 'problem' page when it can't be stored", s == 303 and h.get("Location") == "/contact/problem", f"[{s}] {h.get('Location')}")
    s, t, h = post({**GOOD, "website": "bot"}, ctype="application/x-www-form-urlencoded")
    check("no-JS honeypot post -> 303 to the 'sent' page (bots learn nothing)", s == 303 and h.get("Location") == "/contact/sent", f"[{s}] {h.get('Location')}")
    s, t, _ = req("/api/contact", method="GET")
    check("GET /api/contact is not allowed (405)", s == 405, f"[{s}]")
    ip = "198.51.100.77"; codes = []
    for i in range(7): codes.append(post({**GOOD, "email": f"r{i}@example.com", "message": f"rate limit probe number {i} here"}, ip=ip)[0])
    check("IP rate limit: 5 attempts then 429", codes[:5] == [503] * 5 and codes[5:] == [429, 429], str(codes))
    s, t, h = post(GOOD, ip=ip)
    check("429 carries Retry-After and a friendly message", s == 429 and h.get("Retry-After", "").isdigit() and "try again" in j(t).get("error", "").lower(), f"[{s}] {h.get('Retry-After')}")
    s, _, _ = post({**GOOD, "email": "other@example.com"}, ip="198.51.100.78")
    check("another IP is not affected", s == 503, f"[{s}]")
    s, t, _ = post({**GOOD, "website": "x"}, ip=ip)
    check("honeypot still short-circuits for a limited IP (no information given to bots)", s == 200)
else:
    s, t, _ = post({**GOOD, "website": "http://spam.example"})
    check("honeypot works even when the database is down", s == 200 and j(t) == {"ok": True}, f"[{s}]")
    s, t, _ = post(GOOD, origin="https://evil.example")
    check("cross-site POST -> 403 even when the database is down", s == 403, f"[{s}]")

print("Messages are private")
for p in ["/api/messages", "/api/messages/1", "/messages", "/admin/messages.json"]:
    s, t, _ = req(p); check(f"{p} is not a public endpoint", s in (404, 307, 308) , f"[{s}]")
for p in ["/admin/messages", "/admin/messages/507f1f77bcf86cd799439011", "/admin/messages?filter=unread&q=x"]:
    s, _, _ = req(p); check(f"{p} requires a session", s in (307, 308), f"[{s}]")

print("Admin inbox")
def login():
    if MODE == "fakeinfra": return os.environ["SESSION_VALUE"]
    _, page, _ = req("/admin/login"); f = {}
    for tag in re.findall(r'<input type="hidden"[^>]*>', page):
        n = re.search(r'name="([^"]*)"', tag); v = re.search(r'value="([^"]*)"', tag)
        if n: f[H.unescape(n.group(1))] = H.unescape(v.group(1)) if v else ""
    f.update(email=EMAIL, password=PW); b = uuid.uuid4().hex
    body = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in f.items()) + f"--{b}--\r\n".encode()
    _, _, h = req("/admin/login", body=body, headers={"Content-Type": f"multipart/form-data; boundary={b}", "Origin": B})
    return next((c.split(";")[0].split("=", 1)[1] for c in (h.get_all("Set-Cookie") or []) if c.startswith(NAME + "=") and "Max-Age=0" not in c), "")
val = login(); check("have a session", bool(val)); ck = {"Cookie": f"{NAME}={val}"}
for p in ["/admin/messages", "/admin/messages/507f1f77bcf86cd799439011"]:
    s, t, h = req(p, headers=ck)
    if MODE == "nodb": check(f"{p} explains the missing database", s == 200 and "Connect a database" in t, f"[{s}]")
    else: check(f"{p} fails safely when the database is down (no internals leaked)", s in (200, 404, 500) and not re.search(r"ECONNREFUSED|MongooseServerSelection|127\.0\.0\.1|node_modules", t), f"[{s}]")
    check(f"{p} is no-store and noindex", "no-store" in (h.get("Cache-Control") or "") and "noindex" in (h.get("X-Robots-Tag") or ""))
s, t, _ = req("/admin/messages/not-an-id", headers=ck)
check("a malformed message id does not crash", s in (200, 404), f"[{s}]")
s, t, _ = req("/admin", headers=ck)
check("sidebar links Messages", "/admin/messages" in t, f"[{s}]")
for p in ["/", "/projects", "/about", "/resume", "/experience"]:
    check(f"public {p} still 200", req(p)[0] == 200)
print("\nALL CONTACT CHECKS PASSED" if ok else "\nFAILURES"); sys.exit(0 if ok else 1)
