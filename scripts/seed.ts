/**
 * Seeds MongoDB from src/seed. Safe to re-run.
 *   npm run seed              insert missing documents only (never overwrites admin edits)
 *   npm run seed -- --force   overwrite seeded documents with the seed values
 *   npm run seed -- --dry-run validate the seed data and print counts, no database needed
 */
import { ZodError } from "zod";
import { connectDb, disconnectDb } from "../src/lib/db/connect";
import {
  HomeSectionModel,
  CertificateModel,
  EducationModel,
  ExperienceModel,
  ProjectModel,
  SiteSettingsModel,
  SkillModel,
} from "../src/models";
import { loadSeed } from "../src/seed";
import type { HomeSectionKey } from "../src/lib/home/sections";

const args = new Set(process.argv.slice(2));
const force = args.has("--force");
const dry = args.has("--dry-run");

const date = (s?: string) => (s ? new Date(s) : undefined);

async function main() {
  const seed = loadSeed();
  const counts = {
    settings: 1,
    projects: seed.projects.length,
    experience: seed.experience.length,
    skills: seed.skills.length,
    education: seed.education.length,
    certificates: seed.certificates.length,
    homeSections: seed.homeSections.length,
  };
  console.log("Seed data is valid:", counts);
  if (dry) return;

  if (!process.env.MONGODB_URI)
    throw new Error("MONGODB_URI is not set (put it in .env.local)");
  await connectDb();

  // Create collections + indexes before writing so unique constraints are enforced.
  await Promise.all([
    ProjectModel.init(),
    ExperienceModel.init(),
    SkillModel.init(),
    EducationModel.init(),
    CertificateModel.init(),
    SiteSettingsModel.init(),
    HomeSectionModel.init(),
  ]);

  const write = force ? "$set" : "$setOnInsert";
  const upsert = { upsert: true } as const;
  const stats = { written: 0 };
  const run = async (res: Promise<{ upsertedCount: number; modifiedCount: number }>) => {
    const r = await res;
    stats.written += r.upsertedCount + r.modifiedCount;
  };

  await run(
    SiteSettingsModel.updateOne(
      { key: "main" },
      {
        [write]: {
          ...seed.settings,
          currentStatusUpdatedAt: date(seed.settings.currentStatusUpdatedAt),
        },
      },
      upsert,
    ),
  );
  for (const p of seed.projects)
    await run(
      ProjectModel.updateOne(
        { slug: p.slug },
        { [write]: { ...p, startDate: date(p.startDate), endDate: date(p.endDate) } },
        upsert,
      ),
    );
  for (const e of seed.experience)
    await run(
      ExperienceModel.updateOne(
        { company: e.company, role: e.role, startDate: new Date(e.startDate) },
        { [write]: { ...e, startDate: new Date(e.startDate), endDate: date(e.endDate) } },
        upsert,
      ),
    );
  for (const s of seed.skills)
    await run(
      SkillModel.updateOne(
        { category: s.category, name: s.name },
        { [write]: s },
        upsert,
      ),
    );
  for (const e of seed.education)
    await run(
      EducationModel.updateOne(
        { school: e.school, degree: e.degree },
        { [write]: e },
        upsert,
      ),
    );
  for (const h of seed.homeSections)
    await run(
      HomeSectionModel.updateOne(
        { key: h.key as HomeSectionKey },
        { [write]: h },
        upsert,
      ),
    );
  for (const c of seed.certificates)
    await run(
      CertificateModel.updateOne(
        { title: c.title, issuer: c.issuer },
        { [write]: { ...c, issuedAt: date(c.issuedAt) } },
        upsert,
      ),
    );

  console.log(
    `${force ? "Overwrote/inserted" : "Inserted"} ${stats.written} document(s).`,
  );
}

main()
  .catch((err) => {
    if (err instanceof ZodError)
      console.error("Invalid seed data:\n" + JSON.stringify(err.issues, null, 2));
    else console.error(err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
