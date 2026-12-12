import { EntityListPage } from "@/components/admin/entity-pages";

export const metadata = { title: "Certificates" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  return <EntityListPage entity="certificate" saved={saved} />;
}
