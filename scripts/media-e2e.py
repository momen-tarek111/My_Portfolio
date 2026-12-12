"""Media/resume route checks against a RUNNING production server.
  MODE=nodb       : no MONGODB_URI, no CLOUDINARY_*  (graceful degradation)
  MODE=fakeinfra  : unreachable MONGODB_URI + fake CLOUDINARY_* (error paths without real services)
Usage: MODE=nodb PW=... ADMIN_EMAIL=... BASE_URL=http://localhost:3000 python3 scripts/media-e2e.py
For the public /resume checks put any small PDF at public/resume-dev.pdf (git-ignored) when MODE=nodb."""
import html as H, json, os, re, sys, urllib.error, urllib.request, uuid

B = os.environ.get("BASE_URL", "http://localhost:3000"); PW = os.environ["PW"]; EMAIL = os.environ["ADMIN_EMAIL"]; MODE = os.environ["MODE"]
NAME = "__Host-portfolio_admin"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
def req(path, cookie=None, data=None, headers=None, method=None):
    h = dict(headers or {})
    if cookie: h["Cookie"] = cookie
    r = urllib.request.Request(B + path, data=data, headers=h, method=method or ("POST" if data is not None else "GET"))
    try:
        x = urllib.request.build_opener(NoRedirect).open(r); return x.status, x.read(), x.headers
    except urllib.error.HTTPError as e: return e.code, e.read(), e.headers
def hidden(page):
    out = {}
    for tag in re.findall(r'<input type="hidden"[^>]*>', page):
        n = re.search(r'name="([^"]*)"', tag); v = re.search(r'value="([^"]*)"', tag)
        if n: out[H.unescape(n.group(1))] = H.unescape(v.group(1)) if v else ""
    return out
def multipart(fields, files=None):
    b = uuid.uuid4().hex; parts = []
    for k, v in fields.items(): parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for k, (name, ctype, data) in (files or {}).items():
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{name}"\r\nContent-Type: {ctype}\r\n\r\n'.encode() + data + b"\r\n")
    return b"".join(parts) + f"--{b}--\r\n".encode(), f"multipart/form-data; boundary={b}"
ok = True
def check(n, c, x=""):
    global ok; ok &= bool(c); print(("  ok   " if c else "  FAIL "), n, x)
def jbody(b):
    try: return json.loads(b)
    except Exception: return {}

PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 64
PDF = b"%PDF-1.4\n" + b"0" * 64 + b"\n%%EOF\n"
SVG = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'

# sign in
def login_attempt():
    _, page, _ = req("/admin/login"); f = hidden(page.decode()); f.update(email=EMAIL, password=PW)
    body, ct = multipart(f); s, b, h = req("/admin/login", data=body, headers={"Content-Type": ct, "Origin": B})
    return b.decode(), h
if MODE == "fakeinfra":
    text, h = login_attempt()
    check("login fails CLOSED when the rate-limit store (MongoDB) is unreachable", "temporarily unavailable" in text and not any(NAME in c for c in (h.get_all("Set-Cookie") or [])))
    val = os.environ["SESSION_VALUE"]  # minted with the real signing code and the same AUTH_SECRET
else:
    _, h = login_attempt()
    val = next((c.split(";")[0].split("=", 1)[1] for c in (h.get_all("Set-Cookie") or []) if c.startswith(NAME + "=") and "Max-Age=0" not in c), "")
check("have a session", bool(val)); cookie = f"{NAME}={val}"
SAME = {"Origin": B}

def upload(path, fields, files, cookie=cookie, origin=B):
    body, ct = multipart(fields, files); hdr = {"Content-Type": ct}
    if origin: hdr["Origin"] = origin
    s, b, _ = req(path, cookie, body, hdr); return s, jbody(b)

print("Authorization")
for path in ["/api/admin/media", "/api/admin/media/upload", "/api/admin/resume/upload", "/api/admin/resume/507f1f77bcf86cd799439011"]:
    s, _, _ = req(path, method="GET" if path.endswith("media") or "507f" in path else "POST", data=None if path.endswith("media") or "507f" in path else b"")
    check(f"{path} requires a session", s == 401, f"[{s}]")
s, _ = upload("/api/admin/media/upload", {"alt": "x"}, {"file": ("a.png", "image/png", PNG)}, origin="https://evil.example")
check("cross-origin upload is refused (403)", s == 403, f"[{s}]")
s, _ = upload("/api/admin/resume/upload", {}, {"file": ("a.pdf", "application/pdf", PDF)}, origin="https://evil.example")
check("cross-origin resume upload is refused (403)", s == 403, f"[{s}]")
s, _ = upload("/api/admin/media/upload", {"alt": "x"}, {"file": ("a.png", "image/png", PNG)}, origin=None)
check("upload without an Origin header is refused (403)", s == 403, f"[{s}]")

print("Image upload paths")
s, j = upload("/api/admin/media/upload", {"alt": "x"}, {"file": ("a.png", "image/png", PNG)})
if MODE == "nodb":
    check("Cloudinary not configured -> 503 with a helpful message", s == 503 and "CLOUDINARY" in j.get("error", ""), f"[{s}] {j}")
else:
    s2, j2 = upload("/api/admin/media/upload", {"alt": "x"}, {"file": ("logo.png", "image/png", SVG)})
    check("SVG disguised as PNG -> 400", s2 == 400 and "PNG, JPEG, WebP or GIF" in j2.get("error", ""), f"[{s2}] {j2}")
    s2, j2 = upload("/api/admin/media/upload", {"alt": "x"}, {"file": ("cv.jpg", "image/jpeg", PDF)})
    check("PDF disguised as JPEG -> 400", s2 == 400, f"[{s2}]")
    s2, j2 = upload("/api/admin/media/upload", {"alt": ""}, {"file": ("a.png", "image/png", PNG)})
    check("missing alt text -> 400", s2 == 400 and "alt" in j2.get("error", "").lower(), f"[{s2}] {j2}")
    s2, j2 = upload("/api/admin/media/upload", {"alt": "x"}, {})
    check("no file -> 400", s2 == 400, f"[{s2}]")
    s2, j2 = upload("/api/admin/media/upload", {"alt": "x"}, {"file": ("big.png", "image/png", PNG + b"\0" * (4 * 1048576))})
    check("over 4 MB -> 413", s2 == 413, f"[{s2}]")
    check("valid PNG reaches Cloudinary; unreachable -> 502 with a clear message", s == 502 and "Cloudinary" in j.get("error", ""), f"[{s}] {j}")
    check("no secrets or stack traces in the error", "fake-secret" not in json.dumps(j) and "at " not in j.get("error", ""))

print("Resume upload paths")
s, j = upload("/api/admin/resume/upload", {}, {"file": ("cv.pdf", "application/pdf", PNG)})
check("PNG renamed .pdf -> 400", s == 400 and "PDF" in j.get("error", ""), f"[{s}] {j}")
s, j = upload("/api/admin/resume/upload", {}, {})
check("no file -> 400", s == 400, f"[{s}]")
s, j = upload("/api/admin/resume/upload", {}, {"file": ("cv.pdf", "application/pdf", PDF)})
check("valid PDF but database unavailable -> 503, no crash", s == 503, f"[{s}] {j}")

print("Admin pages")
for p in ["/admin/media", "/admin/resume"]:
    s, b, h = req(p, cookie); t = b.decode()
    if MODE == "nodb": check(f"{p} explains the missing database", s == 200 and "Connect a database" in t, f"[{s}]")
    else: check(f"{p} fails gracefully when the database is down (no stack trace)", s in (200, 500) and "node_modules" not in t and "ECONNREFUSED" not in t, f"[{s}]")
    check(f"{p} is gated when signed out", req(p)[0] in (307, 308))
s, b, _ = req("/admin", cookie); t = b.decode()
if MODE == "nodb": check("sidebar links Media Library and Resume", "/admin/media" in t and "/admin/resume" in t)
else:
    check("dashboard degrades to an inline message with the sidebar intact when the database is down", s == 200 and "reach the database" in t and "/admin/media" in t, f"[{s}]")
    check("and leaks no connection details", "ECONNREFUSED" not in t and "127.0.0.1" not in t and "MongooseServerSelectionError" not in t)

if MODE == "nodb":
    print("Public resume (needs public/resume-dev.pdf)")
    have = os.path.exists("public/resume-dev.pdf")
    s, b, h = req("/resume/view")
    if have:
        check("/resume/view serves the PDF inline", s == 200 and h.get("Content-Type") == "application/pdf" and "inline" in h.get("Content-Disposition", ""), f"[{s}] {h.get('Content-Disposition')}")
        check("/resume/download serves it as an attachment", "attachment" in req("/resume/download")[2].get("Content-Disposition", ""))
        check("filename is safe and based on the site name", 'filename="Momen-Tarek-CV.pdf"' in h.get("Content-Disposition", ""), h.get("Content-Disposition"))
        check("body is a real PDF", b.startswith(b"%PDF-"))
        check("nosniff is set", h.get("X-Content-Type-Options") == "nosniff")
        et = h.get("ETag"); s2, _, _ = req("/resume/view", headers={"If-None-Match": et})
        check("conditional request returns 304", s2 == 304, f"[{s2}]")
        check("framing is allowed for our own pages only (SAMEORIGIN)", h.get("X-Frame-Options") == "SAMEORIGIN")
        page = req("/resume")[1].decode()
        check("/resume embeds the viewer and offers open + download", 'data="/resume/view"' in page and 'href="/resume/download"' in page and 'href="/resume/view"' in page)
        check("home page offers a Download CV link", 'href="/resume/download"' in req("/")[1].decode())
    else:
        check("/resume/view -> 404 when no resume exists", s == 404, f"[{s}]")
        check("/resume/download -> 404 when no resume exists", req("/resume/download")[0] == 404)
        page = req("/resume")[1].decode()
        check("/resume shows 'coming soon' and no download button", "Resume coming soon" in page and "/resume/download" not in page)
        check("home page hides Download CV", "/resume/download" not in req("/")[1].decode())
    for p in ["/", "/projects", "/projects/yoom", "/about", "/contact", "/experience"]:
        check(f"public {p} still 200", req(p)[0] == 200)
print("\nALL MEDIA ROUTE CHECKS PASSED" if ok else "\nFAILURES"); sys.exit(0 if ok else 1)
