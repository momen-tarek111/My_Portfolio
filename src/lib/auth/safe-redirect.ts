/** Only same-site admin paths are allowed as post-login targets (prevents open redirects). */
export function safeAdminPath(value: unknown): string {
  if (typeof value !== "string") return "/admin";
  if (!/^\/admin(?:\/[A-Za-z0-9_-]+)*\/?$/.test(value)) return "/admin";
  if (value.startsWith("/admin/login")) return "/admin";
  return value;
}
