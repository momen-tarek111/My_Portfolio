import type { Metadata } from "next";
import { headers } from "next/headers";
import { ThemeProvider } from "@/components/ui/theme-provider";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s — Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // proxy.ts issues a fresh CSP nonce per admin request; the theme script and style must carry it.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <ThemeProvider nonce={nonce}>{children}</ThemeProvider>;
}
