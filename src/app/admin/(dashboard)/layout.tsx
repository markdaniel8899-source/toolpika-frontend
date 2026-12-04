import type { Metadata } from "next";
import { adminMessages } from "@/lib/admin/messages";
import { AdminShell, type AdminNavItem } from "@/components/admin/admin-shell";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

/**
 * Navigation must be instant. Auth is checked client-side by AdminShell so
 * switching admin tabs never waits on a server round trip.
 */
export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = adminMessages.nav;

  const nav: AdminNavItem[] = [
    { href: "/admin", label: t.overview, iconName: "overview" },
    { href: "/admin/blog", label: t.blog, iconName: "blog" },
    { href: "/admin/tools", label: t.tools, iconName: "tools" },
    { href: "/admin/ideas", label: t.ideas, iconName: "ideas" },
    { href: "/admin/requests", label: t.requests, iconName: "requests" },
    { href: "/admin/analytics", label: t.analytics, iconName: "analytics" },
    { href: "/admin/settings", label: t.settings, iconName: "settings" },
  ];

  return (
    <AdminShell
      nav={nav}
      userEmail=""
      signOutLabel={t.signOut}
      dashboardLabel={t.dashboard}
      navLabel={t.navLabel}
      themeToggleLabel={t.themeToggle}
    >
      {children}
    </AdminShell>
  );
}
