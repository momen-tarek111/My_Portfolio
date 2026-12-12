/**
 * Availability status (spec §28). Client-safe and pure. The status lives in Site settings
 * (currentStatus / currentStatusLabel / currentStatusUpdatedAt) and is edited at /admin/availability.
 * Nothing here hardcodes the current status: with no status stored, no badge is shown anywhere.
 */
export const AVAILABILITY_STATUSES = [
  "employed_office",
  "employed_remote",
  "open_to_work",
  "freelance_available",
] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const isAvailabilityStatus = (v: unknown): v is AvailabilityStatus =>
  typeof v === "string" && (AVAILABILITY_STATUSES as readonly string[]).includes(v);

/** What the admin sees as the option name. */
export const STATUS_OPTION_LABEL: Record<AvailabilityStatus, string> = {
  employed_office: "Employed, working on-site",
  employed_remote: "Employed, working remotely",
  open_to_work: "Open to new opportunities",
  freelance_available: "Available for freelance / contract work",
};

/** Shown when no custom label is set. */
export const DEFAULT_LABELS: Record<AvailabilityStatus, string> = {
  employed_office: "Currently working full-time",
  employed_remote: "Working remotely",
  open_to_work: "Open to new opportunities",
  freelance_available: "Available for freelance / contract work",
};

/** "open" statuses use the accent colour (an invitation); employed ones the secondary accent. */
export const STATUS_TONE: Record<AvailabilityStatus, "open" | "busy"> = {
  employed_office: "busy",
  employed_remote: "busy",
  open_to_work: "open",
  freelance_available: "open",
};

export const MAX_LABEL = 120;

export type Availability = {
  status: AvailabilityStatus;
  label: string;
  tone: "open" | "busy";
  updatedAt?: string;
};

/** Control, zero-width and bidi-override characters out, whitespace collapsed. Length is not changed (validation rejects long labels). */
export const normalizeLabel = (s: string) =>
  s
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** normalizeLabel plus a hard length cap, for display (a bad stored value can never break the layout). */
export const cleanLabel = (s: string) => normalizeLabel(s).slice(0, MAX_LABEL);

/** Stored fields -> what to display, or null when no valid status is set (then nothing is shown). */
export function resolveAvailability(s: {
  currentStatus?: string;
  currentStatusLabel?: string;
  currentStatusUpdatedAt?: string;
}): Availability | null {
  if (!isAvailabilityStatus(s.currentStatus)) return null;
  const custom = s.currentStatusLabel ? cleanLabel(s.currentStatusLabel) : "";
  return {
    status: s.currentStatus,
    label: custom || DEFAULT_LABELS[s.currentStatus],
    tone: STATUS_TONE[s.currentStatus],
    updatedAt: s.currentStatusUpdatedAt,
  };
}
