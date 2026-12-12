"""Home page rendering checks against a RUNNING production server (no database needed).
  MODE=default : the starting layout
  MODE=custom  : src/seed/home.ts temporarily replaced with scripts/home-custom-seed.ts before building
Also checks the admin Home builder routes are gated and degrade cleanly without a database.
Usage: MODE=default PW=... ADMIN_EMAIL=... BASE_URL=http://localhost:3000 python3 scripts/home-e2e.py"""
import html as H, os, re, sys, urllib.error, urllib.request, uuid

B = os.environ.get("BASE_URL", "http://localhost:3000"); MODE = os.environ.get("MODE", "default")
PW = os.environ["PW"]; EMAIL = os.environ["ADMIN_EMAIL"]; NAME = "__Host-portfolio_admin"
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
def req(path, cookie=None, data=None, headers=None):
    h = dict(headers or {})
    if cookie: h["Cookie"] = cookie
    r = urllib.request.Request(B + path, data=data, headers=h, method="POST" if data is not None else "GET")
    try:
        x = urllib.request.build_opener(NoRedirect).open(r); return x.status, x.read().decode(), x.headers
    except urllib.error.HTTPError as e: return e.code, e.read().decode(), e.headers
ok = True
def check(n, c, x=""):
    global ok; ok &= bool(c); print(("  ok   " if c else "  FAIL "), n, x)

s, home, h = req("/")
check("home renders", s == 200, f"[{s}]")
check("exactly one h1", len(re.findall(r"<h1[\s>]", home)) == 1)
check("Person structured data present", "application/ld+json" in home and '"@type":"Person"' in home)
IDS = ["about", "projects", "skills", "experience", "education", "certificates", "resume-cta", "contact-cta"]
pos = {i: m.start() for i in IDS if (m := re.search(rf'<h2[^>]*id="{i}"', home))}
order = [k for k, _ in sorted(pos.items(), key=lambda kv: kv[1])]
cards = re.findall(r"~/projects/(?:<!-- -->)?([a-z0-9-]+)", home)
role = len(re.findall(r"<h3[^>]*>Full Stack Developer</h3>", home))  # one timeline entry each

if MODE == "default":
    check("sections appear in the default order", order == IDS, str(order))
    check("featured projects show (3 cards)", cards == ["quick-show", "crane-lift-planning", "oral-cancer-ai"], str(cards))
    check("terminal card is shown", "whoami" in home)
    check("hero buttons use the default links", all(f'href="{x}"' in home for x in ["/projects", "/resume", "/contact"]))
    check("both experience roles shown", role == 2, f"roles={role}")
else:
    EXPECT = ["projects", "about", "contact-cta", "resume-cta", "experience", "certificates"]
    check("sections follow the configured order", order == EXPECT, str(order))
    check("hidden sections are absent (skills, education)", "skills" not in pos and "education" not in pos)
    check("picked projects show in the picked order", cards == ["yoom", "musify"], str(cards))
    check("terminal card is hidden", "whoami" not in home)
    check("experience limited to 1 role", role == 1, f"roles={role}")
    check("custom button text rendered", "See what I built" in home and "Say hello" in home)
    m = re.search(r'<a[^>]*href="https://github\.com/momen-tarek111"[^>]*>', home)
    check("external hero link opens in a new tab safely", bool(m) and 'target="_blank"' in m.group(0) and "noopener" in m.group(0), m.group(0) if m else "link missing")
    check("custom heading rendered", "Things I have shipped" in home)
    check("no script injection from content", "<script>alert" not in home)

print("Admin builder routes")
_, page, _ = req("/admin/login")
f = {}
for tag in re.findall(r'<input type="hidden"[^>]*>', page):
    n = re.search(r'name="([^"]*)"', tag); v = re.search(r'value="([^"]*)"', tag)
    if n: f[H.unescape(n.group(1))] = H.unescape(v.group(1)) if v else ""
f.update(email=EMAIL, password=PW)
b = uuid.uuid4().hex
body = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in f.items()) + f"--{b}--\r\n".encode()
_, _, h = req("/admin/login", data=body, headers={"Content-Type": f"multipart/form-data; boundary={b}", "Origin": B})
val = next((c.split(";")[0].split("=", 1)[1] for c in (h.get_all("Set-Cookie") or []) if c.startswith(NAME + "=") and "Max-Age=0" not in c), "")
cookie = f"{NAME}={val}"; check("signed in", bool(val))
for p in ["/admin/home", "/admin/home/hero", "/admin/home/projects", "/admin/home/contact"]:
    check(f"{p} is gated when signed out", req(p)[0] in (307, 308))
    s, t, h = req(p, cookie)
    check(f"{p} renders and explains the missing database", s == 200 and "Connect a database" in t, f"[{s}]")
    check(f"{p} is no-store and noindex", "no-store" in (h.get("Cache-Control") or "") and "noindex" in (h.get("X-Robots-Tag") or ""))
for bad in ["/admin/home/nope", "/admin/home/__proto__", "/admin/home/..%2Fsettings"]:
    s, _, _ = req(bad, cookie); check(f"unknown section {bad} -> 404", s == 404, f"[{s}]")
s, t, _ = req("/admin", cookie); check("sidebar links the Home page builder", "/admin/home" in t)
for p in ["/projects", "/about", "/contact", "/experience", "/resume", "/projects/yoom"]:
    check(f"public {p} still 200", req(p)[0] == 200)
print("\nALL HOME CHECKS PASSED" if ok else "\nFAILURES"); sys.exit(0 if ok else 1)
