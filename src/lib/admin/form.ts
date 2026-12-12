import type { ZodError } from "zod";
import type { FieldSpec } from "./fields";

/** Result of every admin form action. `values` echo the submitted strings so React's form reset doesn't wipe them. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
};

const clean = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** FormData -> plain object in the shape the zod schemas expect. Blank optional values become undefined. */
export function parseFields(fields: FieldSpec[], fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = fd.get(f.name);
    switch (f.kind) {
      case "checkbox":
        out[f.name] = raw === "on" || raw === "true";
        break;
      case "lines":
      case "mediaList":
      case "projectList":
        out[f.name] = clean(raw)
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        break;
      case "pairs": {
        const [a, b] = f.pairKeys ?? ["a", "b"];
        out[f.name] = clean(raw)
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => {
            const i = l.indexOf("|");
            return i === -1
              ? { [a]: l, [b]: "" }
              : { [a]: l.slice(0, i).trim(), [b]: l.slice(i + 1).trim() };
          });
        break;
      }
      case "number": {
        const s = clean(raw);
        out[f.name] = s === "" ? undefined : Number(s);
        break;
      }
      default: {
        const s = clean(raw);
        out[f.name] = s === "" ? undefined : s;
      }
    }
  }
  return out;
}

/** The submitted strings, for re-displaying a form after a validation error. */
export function rawValues(fields: FieldSpec[], fd: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const f of fields) {
    const raw = fd.get(f.name);
    v[f.name] =
      f.kind === "checkbox"
        ? raw === "on"
          ? "on"
          : ""
        : typeof raw === "string"
          ? raw
          : "";
  }
  return v;
}

/** Stored DTO -> form strings. */
export function toFormValues(
  fields: FieldSpec[],
  dto: Record<string, unknown> | null,
): Record<string, string> {
  const v: Record<string, string> = {};
  for (const f of fields) {
    const x = dto?.[f.name];
    if (f.kind === "checkbox") v[f.name] = x ? "on" : "";
    else if (f.kind === "lines" || f.kind === "mediaList" || f.kind === "projectList")
      v[f.name] = Array.isArray(x) ? x.join("\n") : "";
    else if (f.kind === "pairs") {
      const [a, b] = f.pairKeys ?? ["a", "b"];
      v[f.name] = Array.isArray(x) ? x.map((p) => `${p[a]} | ${p[b]}`).join("\n") : "";
    } else v[f.name] = x === undefined || x === null ? "" : String(x);
  }
  return v;
}

/** Zod issues -> one message per top-level field. */
export function fieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "_form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Splits parsed data into Mongo $set / $unset so blanked optional fields are actually removed. */
export function buildUpdate(data: Record<string, unknown>, managed: string[]) {
  const set: Record<string, unknown> = {};
  const unset: Record<string, 1> = {};
  for (const k of managed) {
    const v = data[k];
    if (v === undefined || v === null || v === "") unset[k] = 1;
    else set[k] = v;
  }
  return { set, unset };
}

/** New order values for a reordered list of ids. */
export function orderAssignments(
  ids: string[],
  base = 1,
): { id: string; order: number }[] {
  return ids.map((id, i) => ({ id, order: base + i }));
}

export const isObjectId = (s: unknown): s is string =>
  typeof s === "string" && /^[a-f0-9]{24}$/i.test(s);
