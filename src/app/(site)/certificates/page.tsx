import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { ContactCta } from "@/components/sections/cta-sections";
import { EmptyState } from "@/components/ui/empty-state";
import { ResponsiveImage } from "@/components/ui/responsive-image";
import { formatMonth } from "@/lib/utils/date";
import { getCertificates } from "@/services";

export const revalidate = 60;

export const metadata: Metadata = pageMetadata({
  title: "Certificates",
  description: "Courses, diplomas and certificates earned by Momen Tarek, with details.",
  path: "/certificates",
});

export default async function CertificatesPage() {
  const items = await getCertificates();
  return (
    <Container className="space-y-16 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Certificates</h1>
        <p className="text-muted mt-3 max-w-prose">
          Courses and programs I completed, with what each one covered.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState title="No certificates yet" description="Check back soon." />
      ) : (
        <ul className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {items.map((c) => (
            <li
              key={c.id}
              className="border-line bg-code hover:border-accent hover:shadow-2 group flex flex-col overflow-hidden rounded-2xl border transition-[border-color,box-shadow]"
            >
              {c.imageAsset && (
                <a
                  href={c.imageAsset.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open the ${c.title} certificate image in a new tab`}
                  className="bg-bg-2 border-line block border-b p-4"
                >
                  <ResponsiveImage
                    asset={c.imageAsset}
                    sizes="(min-width: 1024px) 560px, 92vw"
                    className="aspect-[4/3] w-full rounded-lg object-contain"
                  />
                </a>
              )}
              <div className="flex flex-1 flex-col gap-4 p-6">
                <div>
                  <h2 className="text-xl font-semibold">{c.title}</h2>
                  <p className="text-accent mt-1">{c.issuer}</p>
                </div>
                <dl className="text-muted flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs">
                  {c.issuedAt && (
                    <div className="flex gap-2">
                      <dt>Issued</dt>
                      <dd className="text-fg">{formatMonth(c.issuedAt)}</dd>
                    </div>
                  )}
                  {c.credentialId && (
                    <div className="flex gap-2">
                      <dt>Credential ID</dt>
                      <dd className="text-fg break-all">{c.credentialId}</dd>
                    </div>
                  )}
                </dl>
                {c.description && <p className="text-muted">{c.description}</p>}
                {c.skills.length > 0 && (
                  <ul aria-label="Skills covered" className="flex flex-wrap gap-2">
                    {c.skills.map((s) => (
                      <li
                        key={s}
                        className="border-line bg-bg-2 rounded-full border px-3 py-0.5 text-xs"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                )}
                {c.verifyUrl && (
                  <a
                    href={c.verifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border-line hover:border-accent hover:text-accent mt-auto inline-flex h-10 w-fit items-center rounded-md border px-4 text-sm font-medium transition-colors"
                  >
                    Verify credential ↗
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <ContactCta />
    </Container>
  );
}
