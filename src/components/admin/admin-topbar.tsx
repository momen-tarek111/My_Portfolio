import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { logoutAction } from "@/lib/auth/actions";

export function AdminTopbar({ email }: { email: string }) {
  return (
    <header className="border-line flex h-14 items-center justify-between gap-4 border-b px-4 sm:px-8">
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="text-muted hover:text-accent text-sm"
      >
        View site
      </a>
      <div className="flex items-center gap-3">
        <span className="text-muted hidden text-sm sm:inline">{email}</span>
        <ThemeToggle />
        <form action={logoutAction}>
          <Button type="submit" variant="secondary" size="sm">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
