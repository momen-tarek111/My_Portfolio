import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { ReorderList } from "@/components/admin/reorder-list";
import { SectionToggle } from "@/components/admin/section-toggle";
import { Button } from "@/components/ui/button";
import { reorderHomeSections } from "@/lib/admin/home-actions";
import { sectionMeta } from "@/lib/home/sections";
import { getAllHomeSections } from "@/services/home";
import { isDbConfigured } from "@/services/admin";

export const metadata = { title: "Home page" };

export default async function Page() {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Home page" />
        <DbRequired />
      </>
    );
  const sections = await getAllHomeSections();
  return (
    <>
      <PageHeader
        title="Home page"
        description="Choose which sections appear on the home page, in what order, and edit each one. Changes go live immediately."
        action={
          <Button href="/" external variant="secondary">
            View site
          </Button>
        }
      />
      <div className="max-w-3xl space-y-4">
        <ReorderList
          label="Home page sections"
          action={reorderHomeSections}
          items={sections.map((s) => ({
            id: s.key,
            title: s.title,
            subtitle: sectionMeta[s.key].description,
            href: `/admin/home/${s.key}`,
            badges: s.visible ? [] : [{ label: "Hidden" }],
            extra: (
              <SectionToggle
                sectionKey={s.key}
                title={s.title}
                visible={s.visible}
                locked={sectionMeta[s.key].lockedVisible}
              />
            ),
          }))}
        />
        <p className="text-muted text-sm">
          Your name, title, statement, bio and links live in{" "}
          <a href="/admin/settings" className="text-accent underline underline-offset-4">
            Site settings
          </a>
          . The hero always stays visible because it holds the page&apos;s main heading.
        </p>
      </div>
    </>
  );
}
