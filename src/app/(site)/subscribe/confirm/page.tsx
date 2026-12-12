import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { isTokenShape } from "@/lib/subscribers/tokens";

export const metadata: Metadata = {
  title: "Confirm your email",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // the link carries a secret token
};

/** The email link lands here. Nothing happens until the button is pressed (so link scanners can't confirm for you). */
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
          Open the link from the latest email I sent you, or sign up again from the home
          page.
        </p>
        <div className="mt-6">
          <Button href="/">Back to home</Button>
        </div>
      </Container>
    );
  return (
    <Container width="prose" className="py-24">
      <h1 className="text-3xl font-semibold tracking-tight">Confirm your email</h1>
      <p className="text-muted mt-3">
        One click and you&apos;ll get an email when I publish a new project or role.
      </p>
      <form method="post" action="/api/subscribers/confirm" className="mt-6">
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="lg">
          Confirm subscription
        </Button>
      </form>
    </Container>
  );
}
