import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a page's content is being fetched during navigation. */
export default function SiteLoading() {
  return (
    <Container className="py-16">
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading…</span>
        <Skeleton className="h-9 w-2/3 max-w-md" />
        <Skeleton className="mt-4 h-5 w-full max-w-xl" />
        <Skeleton className="mt-2 h-5 w-5/6 max-w-lg" />
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      </div>
    </Container>
  );
}
