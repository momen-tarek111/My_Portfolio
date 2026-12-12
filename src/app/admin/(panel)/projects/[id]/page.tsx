import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "Edit project" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EntityEditor entity="project" id={id} />;
}
