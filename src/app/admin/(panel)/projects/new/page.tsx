import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "New project" };

export default function Page() {
  return <EntityEditor entity="project" />;
}
