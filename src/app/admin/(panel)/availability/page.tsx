import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { AvailabilityForm } from "@/components/admin/availability-form";
import { isAvailabilityStatus } from "@/lib/availability";
import { adminSettings, isDbConfigured } from "@/services/admin";

export const metadata = { title: "Availability" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );

export default async function Page() {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Availability" />
        <DbRequired />
      </>
    );
  const s = await adminSettings();
  if (!s)
    return (
      <>
        <PageHeader title="Availability" />
        <p
          role="alert"
          className="border-line bg-bg-2 max-w-2xl rounded-lg border p-6 text-sm"
        >
          There are no site settings yet. Run{" "}
          <code className="font-mono">npm run seed</code> or save Site settings first,
          then come back.
        </p>
      </>
    );
  return (
    <>
      <PageHeader
        title="Availability"
        description="What you are open to right now. It appears in the site header, on the Home hero and on the Contact page. Change it any time; there is no redeploy."
      />
      <AvailabilityForm
        initialStatus={isAvailabilityStatus(s.currentStatus) ? s.currentStatus : ""}
        initialLabel={s.currentStatusLabel ?? ""}
      />
      {s.currentStatusUpdatedAt && (
        <p className="text-muted mt-6 text-sm">
          Last changed {when(s.currentStatusUpdatedAt)}.
        </p>
      )}
    </>
  );
}
