import { m } from "framer-motion";

/** Motion elements by tag, created once at module level (components must not be created during render). */
export const MOTION_TAGS = {
  div: m.div,
  section: m.section,
  article: m.article,
  ul: m.ul,
  ol: m.ol,
  li: m.li,
  p: m.p,
  span: m.span,
} as const;
export type MotionTag = keyof typeof MOTION_TAGS;
