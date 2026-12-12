import Link from "next/link";
import { ResponsiveImage } from "@/components/ui/responsive-image";
import { SectionHeader } from "@/components/ui/section-header";
import { transformUrl } from "@/lib/media/urls";
import { formatMonth } from "@/lib/utils/date";
import type { Certificate, Education } from "@/types/content";

export function EducationSection({
  items,
  heading = "Education",
}: {
  items: Education[];
  heading?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="education" className="space-y-8">
      <SectionHeader id="education" title={heading} />
      {items.map((e) => (
        <div
          key={e.id}
          className="border-line from-accent/5 relative border-l-2 bg-gradient-to-r to-transparent pl-6"
        >
          <span
            aria-hidden="true"
            className="bg-accent ring-bg absolute top-2 -left-[5px] h-2 w-2 rounded-full ring-4"
          />
          <div className="flex items-start gap-4">
            {e.logoAsset && (
              <a
                href={e.logoAsset.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open the ${e.school} image in a new tab`}
                className="border-line bg-code shadow-2 hover:border-accent grid h-40 w-32 shrink-0 place-items-center overflow-hidden rounded-xl border p-2 transition-colors sm:h-52 sm:w-40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary does the resizing */}
                <img
                  src={transformUrl(e.logoAsset.url, "f_auto,q_auto,c_fit,w_480,h_640")}
                  alt={e.logoAsset.alt || `${e.school} logo`}
                  width={160}
                  height={208}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full rounded-lg object-contain"
                />
              </a>
            )}
            <div className="min-w-0">
              <p className="text-muted font-mono text-sm">
                {e.startYear}–{e.endYear}
              </p>
              <h3 className="mt-1 text-xl font-semibold">{e.degree}</h3>
              <p className="text-accent">{e.school}</p>
              {e.grade && (
                <p className="border-line text-muted mt-2 inline-block rounded-full border px-3 py-0.5 text-sm">
                  {e.grade}
                </p>
              )}
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

function CertificateCard({ c }: { c: Certificate }) {
  return (
    <li className="group border-line bg-code hover:border-accent hover:shadow-2 flex flex-col overflow-hidden rounded-xl border transition-[border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5">
      {c.imageAsset && (
        <Link
          href="/certificates"
          aria-label={`${c.title}: view details`}
          className="bg-bg-2 border-line block border-b p-3"
        >
          <ResponsiveImage
            asset={c.imageAsset}
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 90vw"
            className="aspect-[4/3] w-full rounded-md object-contain"
          />
        </Link>
      )}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-medium">{c.title}</h3>
        <p className="text-muted mt-1 text-sm">
          {c.issuer}
          {c.issuedAt ? ` · ${formatMonth(c.issuedAt)}` : ""}
        </p>
        {c.verifyUrl && (
          <a
            href={c.verifyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent mt-3 text-sm font-medium underline-offset-4 hover:underline"
          >
            Verify credential ↗
          </a>
        )}
      </div>
    </li>
  );
}

export function CertificatesSection({
  items,
  heading = "Certificates",
  showAllLink = true,
}: {
  items: Certificate[];
  heading?: string;
  showAllLink?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="certificates" className="space-y-8">
      <SectionHeader id="certificates" title={heading} />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {items.map((c) => (
          <CertificateCard key={c.id} c={c} />
        ))}
      </ul>
      {showAllLink && (
        <Link
          href="/certificates"
          className="hover:text-accent inline-block font-medium underline underline-offset-4"
        >
          See all certificate details
        </Link>
      )}
    </section>
  );
}
