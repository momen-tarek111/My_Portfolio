import { EntityListPage } from "@/components/admin/entity-pages";

export const metadata = { title: "Skills" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  return <EntityListPage entity="skill" saved={saved} />;
}
