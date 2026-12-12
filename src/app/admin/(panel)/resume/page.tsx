import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { ResumeManager } from "@/components/admin/resume-manager";
import { isDbConfigured } from "@/services/admin";
import { listResumes } from "@/services/media-admin";

export const metadata = { title: "Resume" };

export default async function Page() {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Resume" />
        <DbRequired />
      </>
    );
  return (
    <>
      <PageHeader
        title="Resume"
        description="Upload a new PDF, choose which version is public, and remove old ones."
      />
      <ResumeManager versions={await listResumes()} />
    </>
  );
}
