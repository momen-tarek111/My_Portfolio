import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar } from "@/components/admin/admin-topbar";
import { ToastProvider } from "@/components/ui/toast";
import { requireAdmin } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/connect";
import { unreadCount } from "@/services/messages";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin(); // server-side gate, independent of proxy.ts
  const unread = isDbConfigured() ? await unreadCount().catch(() => 0) : 0; // a database hiccup must not break the shell
  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <AdminSidebar unread={unread} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar email={session.email} />
          <main id="main" className="flex-1 px-4 py-10 sm:px-8">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
