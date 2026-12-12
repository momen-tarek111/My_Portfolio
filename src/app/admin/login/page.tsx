import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/dal";
import { getAuthConfig } from "@/lib/auth/config";
import { safeAdminPath } from "@/lib/auth/safe-redirect";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (await getSession()) redirect("/admin");
  const { next } = await searchParams;
  const configured = getAuthConfig() !== null;
  const target = next ? safeAdminPath(next) : undefined;

  return (
    <main id="main" className="flex min-h-dvh flex-col">
      <div className="flex justify-end p-4">
        <ThemeToggle />
      </div>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 pb-24">
        <p className="text-muted font-mono text-sm">admin</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Sign in</h1>
        <div className="mt-8">
          {configured ? (
            <LoginForm next={target} />
          ) : (
            <p role="alert" className="border-line bg-bg-2 rounded-md border p-4 text-sm">
              Admin sign-in isn&apos;t configured. Set{" "}
              <code className="font-mono">AUTH_SECRET</code>,{" "}
              <code className="font-mono">ADMIN_EMAIL</code> and{" "}
              <code className="font-mono">ADMIN_PASSWORD_HASH</code> (see the README).
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
