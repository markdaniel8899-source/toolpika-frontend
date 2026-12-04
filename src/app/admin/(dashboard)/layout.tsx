import type { Metadata } from "next";
import { adminMessages } from "@/lib/admin/messages";
import { AdminShell, type AdminNavItem } from "@/components/admin/admin-shell";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

/** Auth is checked by the server actions; navigation stays client-side so
 * switching sections never waits on a server round trip. */
export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = adminMessages.nav;
  const b = adminMessages.brand;

  const nav: AdminNavItem[] = [
    { href: "/admin", label: t.overview, iconName: "overview" },
    { href: "/admin/tools", label: t.tools, iconName: "tools" },
    { href: "/admin/requests", label: t.requests, iconName: "requests" },
    { href: "/admin/blog", label: t.blog, iconName: "blog" },
    { href: "/admin/ideas", label: t.ideas, iconName: "ideas" },
    { href: "/admin/analytics", label: t.analytics, iconName: "analytics" },
    { href: "/admin/settings", label: t.settings, iconName: "settings" },
  ];

  return (
    <AdminShell
      nav={nav}
      copy={{
        brand: b.name,
        workspace: b.workspace,
        navLabel: t.label,
        signOut: t.signOut,
        dashboard: t.overview,
        themeToggle: t.themeToggle,
        viewSite: t.viewSite,
        openMenu: t.openMenu,
        closeMenu: t.closeMenu,
        account: t.account,
      }}
    >
      {children}
    </AdminShell>
  );
}
