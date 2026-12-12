import { notFound } from "next/navigation";
import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { EntityForm } from "@/components/admin/entity-form";
import { saveHomeSection } from "@/lib/admin/home-actions";
import { toFormValues } from "@/lib/admin/form";
import { allFieldsOf } from "@/lib/home/helpers";
import { homeFieldSections, isHomeSectionKey, sectionMeta } from "@/lib/home/sections";
import { adminProjectOptions, isDbConfigured } from "@/services/admin";
import { getAllHomeSections } from "@/services/home";

export const metadata = { title: "Edit home section" };

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isHomeSectionKey(key)) notFound();
  const meta = sectionMeta[key];
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title={meta.title} />
        <DbRequired />
      </>
    );

  const section = (await getAllHomeSections()).find((s) => s.key === key)!;
  const projectOptions = key === "projects" ? await adminProjectOptions() : [];
  return (
    <>
      <PageHeader
        title={`Edit: ${meta.title}`}
        description={meta.description}
        action={undefined}
      />
      <EntityForm
        sections={homeFieldSections[key]}
        action={saveHomeSection.bind(null, key)}
        initial={toFormValues(
          allFieldsOf(homeFieldSections[key]),
          section.content as unknown as Record<string, unknown>,
        )}
        projectOptions={projectOptions}
        submitLabel="Save section"
        cancelHref="/admin/home"
      />
    </>
  );
}
