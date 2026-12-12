import type { FieldSpec, SectionSpec } from "@/lib/admin/fields";

export const allFieldsOf = (sections: SectionSpec[]): FieldSpec[] =>
  sections.flatMap((s) => s.fields);
