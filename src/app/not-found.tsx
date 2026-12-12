import { Container } from "@/components/layout/container";
import { SiteNav } from "@/components/layout/site-nav";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <ThemeProvider>
      <SiteNav />
      <main id="main" className="flex min-h-dvh items-center">
        <Container width="prose">
          <p className="text-muted font-mono text-sm">404</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Page not found</h1>
          <p className="text-muted mt-3">That page doesn&apos;t exist or has moved.</p>
          <div className="mt-6">
            <Button href="/">Back to home</Button>
          </div>
        </Container>
      </main>
    </ThemeProvider>
  );
}
