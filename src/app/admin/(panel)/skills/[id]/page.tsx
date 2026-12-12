import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "Edit skill" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EntityEditor entity="skill" id={id} />;
}
