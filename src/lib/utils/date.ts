const fmt = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-01-01" -> "Jan 2026" */
export const formatMonth = (iso: string) => fmt.format(new Date(iso));
