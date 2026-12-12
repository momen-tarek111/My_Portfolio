import { toProject } from "@/lib/db/mappers";
import { ProjectModel } from "@/models/project";
import type { Project } from "@/types/content";
import { byOrder, readContent } from "./source";
import { withImages } from "./media";

const seedProject = (
  p: ReturnType<typeof import("@/seed").loadSeed>["projects"][number],
): Project => ({
  id: `seed:${p.slug}`,
  ...p,
  images: [],
});

export async function getProjects(): Promise<Project[]> {
  return readContent(
    async () =>
      (
        await ProjectModel.find({ published: true }).sort({ order: 1, title: 1 }).lean()
      ).map(toProject),
    (s) =>
      s.projects
        .map(seedProject)
        .filter((p) => p.published)
        .sort(byOrder),
  );
}

export async function getFeaturedProjects(limit = 3): Promise<Project[]> {
  return readContent(
    async () =>
      (
        await ProjectModel.find({ published: true, featured: true })
          .sort({ order: 1 })
          .limit(limit)
          .lean()
      ).map(toProject),
    (s) =>
      s.projects
        .map(seedProject)
        .filter((p) => p.published && p.featured)
        .sort(byOrder)
        .slice(0, limit),
  );
}

export async function getProject(slug: string): Promise<Project | null> {
  return readContent(
    async () => {
      const d = await ProjectModel.findOne({ slug, published: true }).lean();
      return d ? (await withImages([toProject(d)]))[0] : null;
    },
    (s) => {
      const p = s.projects.find((x) => x.slug === slug && x.published);
      return p ? seedProject(p) : null;
    },
  );
}

export async function getRelatedProjects(slug: string, limit = 3): Promise<Project[]> {
  return (await getProjects()).filter((p) => p.slug !== slug).slice(0, limit);
}

/** Published projects in exactly the order of `ids` (missing, unpublished or deleted ones are skipped). */
export async function getProjectsByIds(ids: string[]): Promise<Project[]> {
  if (ids.length === 0) return [];
  const all = await readContent(
    async () => {
      const valid = ids.filter((id) => /^[a-f0-9]{24}$/i.test(id));
      if (valid.length === 0) return [];
      return withImages(
        (await ProjectModel.find({ _id: { $in: valid }, published: true }).lean()).map(
          toProject,
        ),
      );
    },
    (s) => s.projects.map(seedProject).filter((p) => p.published),
  );
  const byId = new Map(all.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is Project => Boolean(p));
}
