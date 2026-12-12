# Momen Tarek — Developer Portfolio

Phases 0–18 complete: Next.js 16, strict TypeScript, Tailwind v4, design tokens, core UI primitives, the public site, and a MongoDB content layer (Mongoose models, zod validation, seed script, services), a secured `/admin` (single account, signed httpOnly session, rate-limited login), an admin CMS for projects, experience, skills, education, certificates and site settings, a Cloudinary-backed media library, managed resume versions, a Home page builder, a contact system with an admin inbox, a first-party analytics engine, a private analytics dashboard, an email subscriber system, a dynamic availability status, a restrained motion system, a lazy-loaded 3D hero, a first-visit boot sequence, a UX / accessibility polish pass, a security hardening pass, and an SEO / performance / accessibility pass.
Routes: `/design-system` (tokens) and `/showcase` (components, nav, toasts, modal).

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # typecheck + lint
npm run format     # prettier
```

## Database (Phase 3)

Without `MONGODB_URI` the site serves the validated seed data in `src/seed`, so it runs on a fresh clone.
With it set, MongoDB is the source of truth and any connection error fails loudly (no silent fallback).

```bash
cp .env.example .env.local      # then set MONGODB_URI (and optionally MONGODB_DB)
npm run seed:check              # validate seed data, no database needed
npm run seed                    # insert missing documents only (keeps admin edits)
npm run seed -- --force         # overwrite seeded documents with seed values
```

Layout: `src/models` (Mongoose + indexes), `src/lib/validation` (zod), `src/lib/db` (connection, mappers),
`src/services` (the only code pages call), `src/types/content.ts` (UI-facing types).

## Admin sign-in (Phase 4)

Single admin account. No credentials live in the repo; you generate them locally:

```bash
npm run admin:secret    # prints AUTH_SECRET=...
npm run admin:hash      # asks for a password (12+ chars, hidden) and prints ADMIN_PASSWORD_HASH=b64:...
# add both, plus ADMIN_EMAIL=you@example.com, to .env.local and to your host's environment settings
```

Then open `/admin`. Checks: `npm run test:auth` (offline unit checks) and, against a running
production build, `PW=<password> python3 scripts/auth-e2e.py` (login flow) and `scripts/cms-e2e.py` (admin routes).

How it is protected: bcrypt (cost 12) hash in an env var; HS256-signed JWT in an httpOnly, SameSite=Lax cookie
(`__Host-` prefixed and Secure in production), 12 h absolute expiry; `proxy.ts` redirects/401s early but
`requireAdmin()` and `withAdmin()` re-check on the server; login is rate limited (5 attempts per IP per 15 min,
30 per hour overall; MongoDB-backed when `MONGODB_URI` is set, otherwise in memory); server actions get Next's
origin check and `withAdmin` rejects cross-origin mutations. **Every future `/api/admin/*` route must be
exported through `withAdmin`.** Rotating `AUTH_SECRET` or changing `ADMIN_EMAIL` signs everyone out.

## Admin CMS (Phase 5)

Needs `MONGODB_URI` (without it `/admin` explains this and the site keeps serving seed data). First run: `npm run seed`
(or fill in `/admin/settings`, which creates the settings document on first save).

- `/admin/projects`, `/experience`, `/skills`, `/education`, `/certificates`: list, create, edit, delete (confirmation dialog),
  drag-and-drop or arrow-button reordering that saves immediately. Skills are grouped by category and categories can be renamed.
- `/admin/settings`: name, hero text, bios, links, focus areas, languages, strengths, community roles, SEO.
- Every save validates with the same zod schemas as the seed script and calls `revalidatePath("/", "layout")`, so the
  public site updates without a redeploy. Drafts (`published` off) and hidden items never reach the public site.
- Forms are generated from one field spec per content type (`src/lib/admin/fields.ts`), which also drives the server-side parsing,
  so the form and the validation cannot drift apart. To add a field: add it to the spec, the zod schema and the Mongoose model.
- Mutations are server actions in `src/lib/admin/actions.ts`. **Every exported action must start with `await requireAdmin()`**;
  `npm run test:admin` fails if one doesn't. `npm run check` runs typecheck, lint and both offline test suites.

## Media and resume (Phase 6)

**Images** (`/admin/media`): upload to Cloudinary, search, edit alt text and caption, copy URL, delete. Needs
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (server-side only, never sent to the browser).
Uploads are signed server-side with the REST API; files are identified by their bytes (PNG, JPEG, WebP, GIF only, no SVG),
max 4 MB, alt text required. Projects pick a hero image and gallery from the library; `/admin/settings` picks the social share
image. Deleting an image that is in use shows where, requires explicit confirmation, and removes it from those places.
Public pages use `f_auto,q_auto` with a responsive `srcset` and lazy loading.

**Resume** (`/admin/resume`): upload PDFs (up to 10 versions), pick the current one, preview or delete any. PDFs are stored in
MongoDB and served by our own routes: `/resume/view` (inline) and `/resume/download` (attachment), kept separate so Phase 13
analytics can tell them apart. `/resume` embeds the viewer on desktop and offers open/download everywhere.
Offline dev: a PDF at `public/resume-dev.pdf` (git-ignored) stands in when no resume is uploaded.

Tests: `npm run test:media` (offline). Against a running production build: `scripts/media-e2e.py` (see its header).
Known limit: the 4 MB cap fits serverless request limits; larger images would need browser-direct signed uploads.

## Home page builder (Phase 7)

`/admin/home` lists the home sections: Hero, About, Selected projects, Skills, Experience, Education, Certificates,
Resume CTA, Contact CTA. For each you can switch visibility, drag (or use the arrows) to reorder, and edit its content.
Everything saves immediately and the public site updates without a redeploy.

- Content is typed and validated per section (`src/lib/home/sections.ts`): plain text, numbers, toggles, project picks
  and links. Links must be a site path (`/projects`) or a full `https://` URL; `javascript:`, `http:` and `//host` are rejected.
  There is deliberately no free-form HTML.
- Selected projects: show the projects marked featured, or hand-pick up to 6 in your order.
- The hero is always visible (it holds the page's only `h1`). Your name, title, statement and bio are edited in Site settings.
- Missing or invalid stored content falls back to the defaults, so a bad record can never break the home page.
- Without `MONGODB_URI` the layout comes from `src/seed/home.ts`. `npm run seed` stores it in MongoDB.
- Adding a section later is (the Phase 11 subscriber box is an example): a key, a schema, default content, form fields and one `case` in
  `src/components/home/home-sections.tsx`.

Tests: `npm run test:home` (offline). Against a running build: `scripts/home-e2e.py` (see its header; `MODE=custom`
needs `scripts/home-custom-seed.ts` copied over `src/seed/home.ts` before building).

## Contact and messages (Phase 8)

The contact form posts to `POST /api/contact`. Needs `MONGODB_URI` (without it the form says it is unavailable and shows your email).
Order of checks: cross-site Origin refused, size limit (16 KB), honeypot (bots get a fake success, nothing stored), rate limits
(5 per IP, 3 per email address, 60 overall, per hour; a broken limiter fails closed), validation with per-field messages,
duplicate ignored (same sender and text within 10 minutes). Suspicious messages (sent in under 1.5 s, more than 2 links, link in
name or subject, character floods) are **stored as Archived with a flag and no notification**, so a real person is never lost.
Raw IPs are never stored (salted hash only); visitor text is stored as plain text and escaped when shown or emailed.

Notification email uses Resend (`RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_NOTIFY_EMAIL`). It is sent after the response, so a
failure never affects the visitor; each message records whether its email was sent, failed or skipped. Replying to the email
replies to the visitor.

`/admin/messages`: Inbox / Unread / Read / Archived tabs with counts, search, pagination, message detail, mark read/unread,
archive, reply by email, delete (with confirmation). Opening an unread message marks it read. The sidebar shows an unread badge
and the dashboard an unread tile. Messages are never exposed publicly.

Tests: `npm run test:contact` (offline). Against a running build: `scripts/contact-e2e.py` (it trips the rate limit on purpose;
restart the server to reset in-memory counters). Behind a proxy, rate limiting trusts `X-Forwarded-For` from your host.

## Analytics (Phase 9)

First-party and anonymous. Needs `MONGODB_URI` (without it the endpoints acknowledge and drop everything).
The public layout loads a small tracker that sends, with `sendBeacon`: a page view when a route opens, the active time on the page
when it is left or hidden, and clicks on GitHub / LinkedIn / email / WhatsApp / project links. Sessions restart after 30 idle minutes.

- **Privacy:** no cookies, no IP addresses, no user-agent strings, no query strings or search terms. A random id lives in
  `localStorage`; the referrer is reduced to its domain; device/browser/OS are coarse buckets. Do Not Track and Global Privacy
  Control disable collection. `/privacy` and the footer disclose all of this. Your own visits are never counted while you are
  signed in to `/admin` (use a private window to test).
- **Reliability and abuse:** the endpoints validate every field, only accept real site routes, drop bots, cap pages and events
  per session, rate-limit per IP (120/min, per instance), and refuse cross-site posts. Conversion events (`cv_view`,
  `cv_download`, `contact_submit`) are recorded **server-side** where the action happens, and the browser cannot send them.
  Resume views and downloads are separate URLs, so they are counted separately.
- **Collections:** `pageViews`, `visitorSessions`, `analyticsEvents` (raw, auto-deleted after `ANALYTICS_RETENTION_DAYS`, default 400)
  and `analyticsDaily` (one summary per UTC day, kept).
- **Daily summaries:** visits, unique/new/returning visitors, page views, bounces (one page and no interaction), average
  durations, top pages, sources, referrers, devices, browsers, events and per-project stats. Computed by a pure, tested function and
  idempotent. Schedule one of: `npm run analytics:rollup` (cron on your server), or call
  `GET /api/cron/analytics` with `Authorization: Bearer $CRON_SECRET` from any scheduler (Vercel Cron, GitHub Actions...). It is
  disabled (404) until `CRON_SECRET` is set. `/admin/analytics` shows collection status and a "recompute" button.
- In `npm run dev` React Strict Mode runs effects twice, so dev page views are doubled. Production is not affected.

Tests: `npm run test:analytics` (offline). Against a running build: `scripts/analytics-e2e.py`. The e2e scripts share the server's
in-memory rate limits: run `auth-e2e.py` last, or restart the server between suites.

## Analytics dashboard (Phase 10)

`/admin/analytics` (private). Top to bottom: date filter (Today, 7, 30, 90 days, All time, or a custom range, max 366 days);
fixed Today / 7 days / 30 days / All time cards; KPIs for the selected period with change versus the equally long period before it
(visits, unique visitors, page views, average session, average time on page, bounce rate); four charts (visits, unique visitors,
page views, average session duration); top pages (views, visitors, average time) and top projects (views, GitHub and live clicks);
traffic sources, referring sites, devices and browsers; conversions (CV downloads and views, contact submissions, GitHub,
LinkedIn, email and WhatsApp clicks, subscriber sign-ups). Data collection status is in a collapsible section at the bottom.

- Charts are plain server-rendered SVG (no chart library, no client JavaScript), follow the light/dark theme, have a text summary and
  a "View data as a table" fallback, and tooltips on every point.
- Past days come from the stored daily summaries. Today, and any of the last 35 days without a summary, are computed live from raw
  data, so the page is current without the scheduled job. Days with neither a summary nor raw data left show as zero with a notice.
- Unique visitors are exact (distinct ids over raw sessions) while raw data covers the period, and marked "≈" (daily counts added up)
  when it no longer does. Top-page and top-project "visitors" are daily unique counts added together.
- Subscriber sign-ups show the `subscriber_signup` count (recorded when a visitor confirms their email).
- Days are UTC. The page only reads data; nothing is written when you view it.

Tests: `npm run test:dashboard` (ranges, merging, formatting, charts and the full view rendered with synthetic data).
`scripts/analytics-e2e.py` also covers the dashboard URLs. There is no sample-data mode: to see charts before real traffic, browse the
public site in a private window.

## Subscribers (Phase 11)

Needs `MONGODB_URI`, a token secret (`AUTH_SECRET`, or `SUBSCRIBER_SECRET` to keep unsubscribe links working if you ever rotate `AUTH_SECRET`)
and, to actually send, `RESEND_API_KEY` (+ `CONTACT_FROM_EMAIL`, shared with the contact form). Without them the form says sign-up is
temporarily unavailable and nothing is stored.

**Sign-up (double opt-in).** The Home "Subscribe box" section (edit its text, button or visibility at `/admin/home`) posts to
`POST /api/subscribers`: same-origin check, honeypot, 2 KB limit, rate limits (5 per IP, 3 per email, 100 overall, per hour; a broken
limiter fails closed) and zod validation. It creates an **unconfirmed** subscriber and emails a confirmation link (valid 48 h). The
visitor gets the identical answer whether the address is new, pending or already confirmed, so the form can't be used to discover who is
subscribed. A repeat sign-up inside 5 minutes sends nothing new; later it replaces the old link. Unconfirmed sign-ups are deleted
automatically after 14 days (TTL index). Works without JavaScript too.

**Confirm / unsubscribe.** Emails link to `/subscribe/confirm?token=…` and `/subscribe/unsubscribe?token=…`, pages with a button.
`GET /api/subscribers/confirm|unsubscribe` only redirect there; the change happens on `POST`, so email security scanners that open every
link cannot confirm or unsubscribe anyone. Notification emails also carry `List-Unsubscribe` / `List-Unsubscribe-Post` headers (RFC 8058
one-click, https sites only), which the mail app's Unsubscribe button POSTs to the API. Unsubscribing **deletes** the record.

**Tokens.** Never stored in plain text: confirmation = 32 random bytes (SHA-256 stored); unsubscribe = HMAC(secret, email) (SHA-256
stored), so each email can carry a working link without keeping it. Rotating the secret invalidates old unsubscribe links, hence
`SUBSCRIBER_SECRET`. Token pages are `noindex` and send no referrer.

**Admin.** `/admin/subscribers`: total / confirmed / unconfirmed, filters, email search, pagination, resend confirmation link, remove (with
confirmation), and a "recent update emails" log. The dashboard shows confirmed subscribers.

**Update emails.** The project and experience forms have **Notify subscribers about this publication** (off by default, never stored).
Ticking it on a _public_ item emails confirmed subscribers after the save. Each (item, subscriber) pair has a unique `notificationLogs` row
claimed _before_ sending, so nobody is emailed twice for the same item, overlapping runs can't double-send, and saving again only retries
failed or skipped sends. Logs hold status, Resend message id and error text, never an email address. Capped at 500 recipients per run,
sent in the background after the save.

Analytics: `subscriber_signup` is recorded when someone **confirms**, not when the form is submitted. `/privacy` describes what is stored.
Not included (not requested): CSV export, bulk email, a "send test" button.

Tests: `npm run test:subscribers` (offline: lifecycle, tokens, request handling, emails, notification dedupe, wiring).

## Availability status (Phase 12)

`/admin/availability`: pick one of four statuses (employed on-site, employed remote, open to new opportunities, available for
freelance / contract work) or "Don't show a status", optionally write your own label, see a live preview, save. No redeploy.

- **Shown in:** the site header (full text from 1024 px up, a dot with the text as its label and tooltip on smaller screens, full text at
  the top of the mobile menu), the Home hero and the Contact page. The dot is decorative: the status is always readable as text.
- **Nothing is hardcoded.** The seed stores no status, so a fresh site shows no badge until you choose one. A missing, blank or invalid
  stored value hides it everywhere. Labels are cleaned (control/zero-width characters, spacing) and limited to 120 characters.
- **Stored in** Site settings (`currentStatus`, `currentStatusLabel`, `currentStatusUpdatedAt`) but edited only on this page, so saving
  Site settings can't overwrite it. Needs the settings document to exist (`npm run seed`).
- **Boot sequence (Phase 15):** `GET /api/availability` returns `{ status, label, updatedAt }` (all `null` when nothing is set), cached for
  60 s, so the boot sequence can inject the live status. Shared logic lives in `src/lib/availability.ts` (`resolveAvailability`).

Tests: `npm run test:availability` (offline).

## Motion (Phase 13)

Framer Motion layered on the finished site (public pages only; the admin has no motion). Everything is an enhancement: the server HTML is
complete and visible, and each effect switches itself off for `prefers-reduced-motion`, touch devices or no JavaScript.

- **Primitives** (`src/components/motion`, timing tokens in `src/lib/motion.ts`): `Reveal`, `FadeIn`, `SlideIn`, `ScaleIn`,
  `StaggerContainer` / `StaggerItem`, `TextReveal`, `PageTransition`, `TiltCard`, `Magnetic`, `GlitchText`, `CustomCursor`.
  Add motion by using these, not one-off animation code.
- **Scroll reveal never hides content by accident.** Nothing is hidden in the server HTML. After hydration only elements that start
  _entirely below the fold_ are hidden (marked `data-reveal="pending"`) and revealed as they scroll in; anything visible at load is
  untouched, so nothing flashes and the first paint is unchanged. Print forces them visible.
- **Where:** Home sections fade up (hero, projects and experience excluded: projects and the experience timeline stagger their own items,
  also on `/projects` and `/experience`), section titles reveal word by word, page changes do a short fade (not on the first load).
- **Project cards:** tilt up to 5° with a small lift, mouse only. **Hero and call-to-action buttons:** a magnetic pull of up to 10 px,
  mouse only. The link or button inside is unchanged, so keyboard and screen-reader behaviour are the same.
- **Hero name:** a CSS-only glitch once shortly after load and on hover/focus; the colour slices have empty alt text so assistive tech
  hears the heading once.
- **Theme switch:** a circle grows from the toggle (View Transitions API). Browsers without it, and reduced motion, switch instantly.
- **Cursor:** a small dot and trailing ring drawn _over_ the real cursor, never replacing it (`pointer-events: none`, no `cursor: none`).
  The ring grows on links and project cards, shows an arrow on external links and steps aside over text fields. Desktop mouse only.
- **Reduced motion:** the provider uses `reducedMotion="user"`, our components also check it, and all CSS animation is inside
  `prefers-reduced-motion: no-preference`.

Tests: `npm run test:motion` (offline: tokens and maths, cursor rules, server output is never hidden, reduced-motion wiring).
Verified in a real browser on a production build: reveal only below the fold, reveal after scroll, tilt/magnetic capped and reset, cursor
states, theme transition, page transition, reduced motion, touch and JavaScript-off all behave as above, with no console errors.

## Developer Universe (Phase 14)
A React Three Fiber scene in the hero: a shader-driven computational core, abstract nodes orbiting on three tilted rings, connection
lines, particles and technology labels (taken from your visible Skills, preferred stack first; never invented).

- **Never blocks content.** The server HTML contains a static SVG version of the same composition. After hydration and an idle moment,
  capable devices lazy-load the scene (`next/dynamic`, `ssr: false`, separate chunk) and it fades in over the SVG after its first frame.
  Any failure (no WebGL, lost GPU context, an error, sustained low frame rate) leaves the SVG in place.
- **Quality tiers** (`chooseQuality` in `src/lib/universe.ts`): *static* for reduced motion, data saver, no WebGL or 2 or fewer cores / 2 GB or less;
  *lite* (about 7 nodes, 140 particles, no hover) for touch devices, small screens or modest hardware; *full* otherwise (12 nodes, 650 particles).
  `PerformanceMonitor` lowers the pixel ratio when frames drop, and rendering pauses off-screen or in a hidden tab.
- **Interaction (full tier):** camera parallax with the mouse, nodes near the pointer drift toward it, hovering a node lights it and its
  neighbours, and scrolling pulls the camera back and widens the orbits. Colours follow the light and dark theme.
- **Admin:** `/admin/home` > Hero > *Show the 3D Developer Universe* (on by default; replaces the terminal card).
- The whole visual is `aria-hidden`; it carries no information the page text doesn't already have.

Tests: `npm run test:universe` (offline: tiers, labels, layout, scroll/pointer maths, static output, wiring).
Verified on a production build in headless Chromium (software GL): headline visible before the scene, scene reaches 3D, reduced motion and
JavaScript-off stay static, mobile gets the lite scene with no horizontal scroll, no console errors. Real-GPU frame rates were not measured.

## Boot sequence and route transitions (Phase 15)
- **Boot intro** (`src/lib/boot.ts`, `src/components/boot`): a short terminal sequence (`initializing portfolio...`, `whoami`, `role`, `status`) that
  wipes away into the Home page. The name and title come from Site settings and the `status` line from the live availability status
  (`/admin/availability`); with no status set that line is simply left out. About 1.7 seconds in total.
- **First visit only, Home only.** A tiny inline script runs before first paint and arms the overlay (`data-boot="pending"` on `<html>`) only when the
  path is `/`, the visitor has not reduced motion, nothing is stored under `mt:boot:v1` (local or session storage) and storage works. The visit is
  remembered the moment the intro starts, so a reload never repeats it. Bump the key suffix in `BOOT_KEY` to show it to everyone again.
- **Never in the way.** The overlay is hidden by CSS unless armed, so no-JS visitors, crawlers, repeat visitors, deep links and reduced motion never see
  it. Skip with the button (focused), Esc, Enter, Space, a click, or by navigating away. If scripts never take over, a CSS-only failsafe removes it after 4 s.
- **Route transitions:** pages fade, rise and de-blur in, and a thin accent line sweeps across the top (reduced motion: none).
- **CSP:** the inline gate script runs on public pages under the Phase 17 policy (which allows inline scripts there; see Security below).

Tests: `npm run test:boot` (offline: lines and timing, gate rules run against the real script, storage, server output, wiring).
Verified on a production build in headless Chromium: first visit plays once and finishes in about 1.8 s, reload and `/projects` do not arm it, Esc and the
button skip it, reduced motion and no-JS never show it, the failsafe clears it when scripts are blocked, and the route sweep appears; no console errors.

## Fix after Phase 18: two development-mode console errors
Reported when running `npm run dev`: (1) a hydration mismatch in the hero's still SVG (the server and the browser compute `Math.sin/cos` with different last digits, so
un-rounded coordinates differ); coordinates are now rounded. (2) "Attempted to synchronously unmount a root" from drei's `<Html>` labels in the 3D scene under React 19; labels are now
plain DOM elements positioned from the frame loop. The camera also sits a little further back so the outer nodes are never cut off. Left as is: a `THREE.Clock` deprecation
warning that comes from inside `@react-three/fiber` (harmless; goes away when that library updates).

## Final UX / admin polish (Phase 16)
Audited the public site in a real browser (axe-core WCAG 2.1 AA + best practice on every public page in dark and light themes, horizontal overflow
at 320 / 375 / 390 / 430 / 768 / 1024 / 1280 / 1440 px, tap-target sizes) and reviewed the admin in code. Fixed:
- **Light-theme contrast.** The accent was 3:1 on the light background; it is now `#047857` (and `--accent-2` `#0369a1`), so text and buttons pass AA in both
  themes. `npm run test:polish` computes the ratios from the real CSS tokens, so a future colour change that breaks AA fails the suite.
- **Mobile overflow.** Project cards pushed the page wider at 320 px (long mono text in an auto-sized grid column). Every responsive grid now starts from one
  shrinkable column (`grid-cols-1`), and the suite scans the whole `src` tree for any that don't.
- **Heading order.** `/projects` and `/experience` jumped from h1 to h3; cards and timeline titles take a `headingLevel` prop (h2 there, h3 under a section's h2).
- **Tap targets.** Header brand, footer, contact and back links have more room.
- **Error and loading UX.** Public error page (friendly, retry + home, a reference id only, never the message or stack), `global-error` for a failed root
  layout, public and admin loading skeletons (`role="status"`), and an admin analytics table that scrolls instead of overflowing.
- The subscriber email button colour was darkened for contrast.
Already in good shape and left alone: delete confirmation dialogs (native `<dialog>`: focus trap, Esc), toasts and banners, per-field validation errors,
empty states, the admin error boundary, skip link and visible focus.
Not covered (needs a database and a signed-in session): the admin was reviewed in code, not clicked through in a browser. Lighthouse and the remaining
accessibility/SEO checks are Phase 18.

Tests: `npm run test:polish` (contrast of the tokens, boundaries exist and never print internals, heading levels, grid safety, tap-target classes).

## Security and hardening (Phase 17)
- **Dependencies patched.** `npm audit` showed a *critical* `next` 16.3.8 advisory set (RCE via SVG image optimisation and `use cache`, Server Actions DoS)
  and a high `zod` one. Now `next` 16.4.5 and `zod` 4.6.7; production audit is clean. One moderate advisory remains in dev-only lint tooling (`minimatch`
  inside `typescript-eslint`); it never ships, and the only offered fix downgrades `eslint-config-next`, so it was left.
- **Content-Security-Policy and headers** (`src/lib/security/headers.ts`, `next.config.ts`, `src/proxy.ts`). Two policies on purpose. *Public pages* are static and
  cached, so they cannot take a per-request nonce; they get a fixed policy that allows inline scripts (Next's hydration data, the boot gate) but is otherwise strict:
  same-origin only, images from us and Cloudinary, no third-party scripts, no plugins beyond our own PDF `<object>`, `base-uri`/`form-action` self, framing by self
  only. *Admin* pages are always dynamic, so `proxy.ts` gives each request a fresh nonce and a strict policy: scripts only with the nonce (`strict-dynamic`), no
  inline script, no framing, `X-Frame-Options: DENY`. (To get a strict policy on public pages too you would move to nonces and give up static caching, or
  try Next's experimental SRI mode.) Everywhere: `nosniff`, `Referrer-Policy`, `Permissions-Policy` (camera, microphone, geolocation, payment, usb off),
  `Cross-Origin-Opener-Policy: same-origin`, HSTS for two years (no `preload`: that is an irreversible choice, add it yourself if you want it), and `X-Powered-By` removed.
  The admin theme script/style carry the nonce, so `ThemeProvider` now lives in the site, admin and a few standalone layouts instead of the root layout.
- **Real bugs fixed.** (1) Rate limits keyed on the *leftmost* `X-Forwarded-For` value, which a client can set to anything, so per-IP limits (login, contact,
  subscribe, analytics) could be dodged by rotating a fake header. All four now use one helper (`src/lib/http/client-ip.ts`): the platform's own header first,
  otherwise the rightmost entry added by the nearest proxy. (2) `z.url()` accepts `javascript:`, `data:` and `file:` links, so project, certificate and social URLs
  could carry them; they are now `http(s)` only. (3) `/showcase` and `/design-system` returned 200 in production; they now 404 unless `SHOW_DEV_PAGES=true` is set at build time.
- **Reviewed and already sound (no change):** session cookie (`__Host-`, HttpOnly, SameSite, 12 h absolute, signed with a pinned algorithm), constant-time password
  check with a dummy hash for unknown emails, login limits that fail closed, post-login redirects restricted to `/admin/...`, every admin route and action
  re-checking the session (plus the proxy gate), same-origin checks on mutations, body-size limits, file uploads sniffed by content rather than extension,
  email HTML escaping, Mongo queries built from validated values only, the cron endpoint's constant-time secret comparison and 404-until-configured behaviour,
  JSON-LD escaping, and secrets: all server-only, only `NEXT_PUBLIC_SITE_URL` is public, `.env*` ignored.
- **Known limits.** The login has a global cap (30 per hour) so a distributed attack cannot brute-force freely, which also means one attacker could lock the owner out for
  up to an hour; the owner can wait or raise `GLOBAL_LIMIT` in `src/lib/auth/actions.ts`. Rate limiting is only as good as the platform's forwarding headers: behind an
  unknown proxy, check which header carries the real client IP. No third-party penetration test was done.

Tests: `npm run test:security` (offline: IP helper, link schemes, both CSPs, headers, wiring, secrets scan).
Verified on a production build in headless Chromium: zero CSP violations across the public pages (3D scene, boot intro and theme switch included) and the signed-in admin
(login, projects, settings, media, analytics); headers present; cross-site contact post refused; admin API 401 when signed out; cron 404 when unconfigured.

## SEO, performance and accessibility (Phase 18)
Measured first (Lighthouse 13 on a production build, mobile and desktop, on `/`, `/projects` and `/about`; axe-core on every public page in both themes; overflow checks at
eight widths; head-tag inspection), then fixed what the numbers showed.
- **Lighthouse after the pass** (this sandbox, software-rendered Chromium, so treat as relative): Accessibility 100, Best Practices 100, SEO 100 on all pages tested;
  Performance 100 on desktop and 90 to 98 on mobile (LCP about 0.8 to 0.9 s, CLS 0). Mobile TBT varies 180 to 400 ms between runs, almost all of it React and Next's own runtime under 4x CPU throttling.
- **Zod no longer ships to browsers.** The analytics tracker imported an event-name helper from a file that also built zod schemas, so every visitor downloaded about 40 KB of zod.
  The names now live in `src/lib/analytics/events.ts`. This also removed the Best Practices "Content Security Policy" issue: zod tries to compile with `eval`, which the CSP blocks (it falls back harmlessly, but Chrome logs it).
- **Social previews fixed.** Inner pages used to share the site-wide Open Graph title and description (Next doesn't copy a page's title into its OG tags) and no page had an image. `src/lib/seo.ts` (`pageMetadata`) now builds
  canonical URL, `og:*` and `twitter:*` for every page, so adding an image to a page never wipes the rest. A generated 1200x630 card (`src/app/opengraph-image.tsx`, name and title only, nothing invented), a Twitter card and an
  Apple touch icon were added. Project pages use their hero image when one exists; the home page uses the "social image" from Site settings.
- **Structured data.** Home: `Person` (name, title, url, `sameAs` from the GitHub and LinkedIn links saved in settings only). Project pages: `CreativeWork` (+ `BreadcrumbList`) with the title, summary, tech stack as keywords and hero image.
- **Layout shift.** Metric-matched fallback fonts, so the web-font swap doesn't move text (one intermittent 0.06 shift on `/projects` was traced to font swap).
- **Set `NEXT_PUBLIC_SITE_URL` before deploying.** Canonical URLs, the sitemap, Open Graph and structured data all derive from it; a production build without it prints a warning and uses `http://localhost:3000`.
- Already good and kept: 3D loaded lazily and only through one file (so Three.js is never in the page's initial JavaScript), responsive images with srcset, intrinsic size and lazy loading, one `h1` per page, sitemap and robots, reduced motion
  (no intro, no canvas, no infinite animations, nothing hidden for reveal; every CSS animation is inside `prefers-reduced-motion: no-preference`).
- Not done: real-device performance (no GPU or real phones here), the Facebook/LinkedIn/X card validators and Google's Rich Results test (they need a public URL: run them after deploying), and the remaining ~25 KB "unused JavaScript" is React's own runtime chunk.

Tests: `npm run test:quality` (offline: metadata helper, every page uses it, social card files, sitemap/robots, structured data, no zod in client bundles, Three.js only behind the lazy loader, image attributes, font fallbacks, animations only under no-preference).

## Continue with Claude Code

The full spec is in `docs/SPEC.md`. Open this folder in Claude Code and paste:

> Read docs/SPEC.md completely. Phases 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17 and 18 are done. Inspect the repo, confirm its state,
> summarize the Phase 19 (Deployment) plan, then implement Phase 19 only. Run typecheck, lint
> and the app, fix issues, summarize changed files, and stop at the phase boundary.

Note: Next.js 16 has breaking changes — read `node_modules/next/dist/docs/` (see AGENTS.md) first.

See `docs/CONTENT_TODO.md` for the content that still needs your input.
