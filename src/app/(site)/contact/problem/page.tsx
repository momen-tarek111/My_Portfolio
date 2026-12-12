import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { getSiteSettings } from "@/services";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Message not sent",
  robots: { index: false, follow: false },
};

export default async function Page() {
  const s = await getSiteSettings();
  return (
    <Container width="prose" className="py-24">
      <h1 className="text-3xl font-semibold tracking-tight">
        Your message wasn&apos;t sent
      </h1>
      <p className="text-muted mt-3">
        Something went wrong, or the form was filled in too many times. Please try again
        in a little while, or email{" "}
        <a
          href={`mailto:${s.email}`}
          className="text-accent underline underline-offset-4"
        >
          {s.email}
        </a>{" "}
        directly.
      </p>
      <div className="mt-6">
        <Button href="/contact">Back to the form</Button>
      </div>
    </Container>
  );
}
