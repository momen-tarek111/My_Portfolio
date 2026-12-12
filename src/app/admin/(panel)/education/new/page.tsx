import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "New education" };

export default function Page() {
  return <EntityEditor entity="education" />;
}
