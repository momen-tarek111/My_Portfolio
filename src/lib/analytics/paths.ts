/**
 * Only real public routes are recorded. This keeps random or malicious paths out of the data
 * (the endpoint is public), and query strings/hashes (which can hold personal data) are dropped.
 */
const STATIC = new Set([
  "/",
  "/projects",
  "/experience",
  "/about",
  "/contact",
  "/contact/sent",
  "/contact/problem",
  "/resume",
  "/privacy",
]);
const PROJECT = /^\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function normalizePath(input: unknown): string | null {
  if (typeof input !== "string" || input.length === 0 || input.length > 200) return null;
  let p = input.split(/[?#]/)[0];
  if (!p.startsWith("/") || p.startsWith("//") || /[\\\s\u0000-\u001f%]/.test(p))
    return null;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  p = p.toLowerCase();
  if (STATIC.has(p)) return p;
  return PROJECT.test(p) && p.length <= 100 ? p : null;
}

export const projectSlugFromPath = (path: string): string | null =>
  PROJECT.exec(path)?.[1] ?? null;
