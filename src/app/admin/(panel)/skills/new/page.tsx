import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "New skill" };

export default function Page() {
  return <EntityEditor entity="skill" />;
}
