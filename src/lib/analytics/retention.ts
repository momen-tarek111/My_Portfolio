export const DEFAULT_RETENTION_DAYS = 400;

/** ANALYTICS_RETENTION_DAYS, clamped to 30..1825; anything unusable falls back to the default. */
export function retentionDays(
  env: string | undefined = process.env.ANALYTICS_RETENTION_DAYS,
): number {
  const n = /^\d{1,4}$/.test(env?.trim() ?? "") ? Number(env!.trim()) : Number.NaN; // digits only: no 1e3, 0x20, signs or decimals
  return Number.isInteger(n) && n >= 30 && n <= 1825 ? n : DEFAULT_RETENTION_DAYS;
}

/** Raw documents carry their own expiry so the retention window can change without rebuilding database indexes. */
export const expireAtFor = (now: Date, days = retentionDays()) =>
  new Date(now.getTime() + days * 86_400_000);
