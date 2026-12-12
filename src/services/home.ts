import { connectDb } from "@/lib/db/connect";
import {
  type HomeSection,
  type HomeSectionKey,
  mergeSections,
} from "@/lib/home/sections";
import { HomeSectionModel } from "@/models/home-section";
import { readContent } from "./source";

/** Every section (hidden ones included), merged with defaults and sorted. Never throws on bad stored content. */
export async function getAllHomeSections(): Promise<HomeSection[]> {
  return readContent(
    async () => {
      const docs = await HomeSectionModel.find().lean();
      return mergeSections(
        docs.map((d) => ({
          key: d.key,
          visible: d.visible,
          order: d.order,
          content: d.content,
        })),
        (key: HomeSectionKey) =>
          console.warn(`[home] invalid stored content for "${key}"; using defaults`),
      );
    },
    (seed) => mergeSections(seed.homeSections),
  );
}

export async function getVisibleHomeSections(): Promise<HomeSection[]> {
  return (await getAllHomeSections()).filter((s) => s.visible);
}

export async function getHomeSection<K extends HomeSectionKey>(
  key: K,
): Promise<Extract<HomeSection, { key: K }>> {
  const found = (await getAllHomeSections()).find((s) => s.key === key);
  return found as Extract<HomeSection, { key: K }>;
}

export { connectDb };
