import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { isTokenShape } from "@/lib/subscribers/tokens";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!isTokenShape(token))
    return (
      <Container width="prose" className="py-24">
        <h1 className="text-3xl font-semibold tracking-tight">
          This link isn&apos;t valid
        </h1>
        <p className="text-muted mt-3">
          Use the unsubscribe link at the bottom of the latest email I sent you. If you
          need help, contact me and I&apos;ll remove you by hand.
        </p>
        <div className="mt-6">
          <Button href="/contact">Contact</Button>
        </div>
      </Container>
    );
  return (
    <Container width="prose" className="py-24">
      <h1 className="text-3xl font-semibold tracking-tight">Unsubscribe</h1>
      <p className="text-muted mt-3">
        You&apos;ll stop getting project and role updates, and your email address is
        deleted from this site.
      </p>
      <form method="post" action="/api/subscribers/unsubscribe" className="mt-6">
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="lg">
          Unsubscribe me
        </Button>
      </form>
    </Container>
  );
}
