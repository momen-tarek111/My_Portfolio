import { EntityEditor } from "@/components/admin/entity-pages";

export const metadata = { title: "New experience" };

export default function Page() {
  return <EntityEditor entity="experience" />;
}
