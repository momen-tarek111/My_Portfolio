import {
  HOME_SECTION_KEYS,
  defaultSections,
  type StoredSection,
} from "@/lib/home/sections";

/** The starting Home layout: every section visible, in the default order, with default copy. */
export const homeSectionsSeed: StoredSection[] = HOME_SECTION_KEYS.map((key) => ({
  key,
  visible: defaultSections[key].visible,
  order: defaultSections[key].order,
  content: defaultSections[key].content,
}));
