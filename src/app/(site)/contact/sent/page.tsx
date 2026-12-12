import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Message sent",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Container width="prose" className="py-24">
      <h1 className="text-3xl font-semibold tracking-tight">Message sent</h1>
      <p className="text-muted mt-3">
        Thanks for reaching out. I&apos;ll reply by email.
      </p>
      <div className="mt-6">
        <Button href="/">Back to home</Button>
      </div>
    </Container>
  );
}
