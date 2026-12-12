import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "New certificate" };

export default function Page() {
  return <EntityEditor entity="certificate" />;
}
