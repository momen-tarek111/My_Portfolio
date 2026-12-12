import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { MediaLibrary } from "@/components/admin/media-library";
import { getCloudinaryConfig } from "@/lib/media/cloudinary";
import { isDbConfigured } from "@/services/admin";
import { listLibrary } from "@/services/media-admin";

export const metadata = { title: "Media library" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Media library" />
        <DbRequired />
      </>
    );
  const { q = "" } = await searchParams;
  const assets = await listLibrary(q);
  return (
    <>
      <PageHeader
        title="Media library"
        description="Images for projects and social sharing. Every image needs alt text."
      />
      <MediaLibrary
        assets={assets}
        q={q}
        uploadsEnabled={getCloudinaryConfig() !== null}
      />
    </>
  );
}
