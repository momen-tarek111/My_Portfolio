# Content still needed (the seed is verified-facts-only)

Since Phase 5 you can fill all of this in at `/admin` (needs `MONGODB_URI`) instead of editing files.

Per spec §54 nothing below was invented. Fill these in `src/seed/*.ts` (then `npm run seed -- --force`, or edit in the admin once built) (or the admin once built).

## Projects (all six)
For each: `overview`, `techStack`, `role`, `features`, `githubUrl` / `liveUrl`, and optionally
`problem`, `solution`, `architecture`, `challenges`, `decisions`, `outcome`. Empty fields don't render.
Project images/screenshots arrive with the media system (Phase 6).

## Experience (Quantum Skillup, UE Technology)
`summary`, 3–5 `bullets` and `technologies` for each role.

## Other
- Certificates: issue `date` and `verifyUrl` if available.
- Resume: upload the PDF at `/admin/resume`. Project images: `/admin/media`, then pick them on each project.
- Availability status: choose it at `/admin/availability`. Nothing is shown until you do (it is deliberately not seeded).
- Production URL: set `NEXT_PUBLIC_SITE_URL`.
