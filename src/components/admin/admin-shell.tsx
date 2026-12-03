"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AdminThemeToggle } from "@/components/admin/admin-theme-toggle";
import {
  BarChart3,
  ExternalLink,
  FileText,
  Inbox,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Menu,
  PenLine,
  Plus,
  Settings,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type AdminIconName =
  | "overview"
  | "tools"
  | "requests"
  | "blog"
  | "analytics"
  | "ideas"
  | "settings"
  | "editor";

const ADMIN_ICON_MAP: Record<AdminIconName, LucideIcon> = {
  overview: LayoutGrid,
  tools: Wrench,
  requests: Inbox,
  blog: FileText,
  analytics: BarChart3,
  ideas: Lightbulb,
  settings: Settings,
  editor: PenLine,
};

export interface AdminNavItem {
  href: string;
  label: string;
  iconName: AdminIconName;
}

const NAV_GROUPS: { label: string; hrefs: string[] }[] = [
  { label: "CONTENT", hrefs: ["/admin", "/admin/blog", "/admin/tools"] },
  { label: "AUTOMATION", hrefs: ["/admin/ideas", "/admin/requests"] },
  { label: "SYSTEM", hrefs: ["/admin/analytics", "/admin/settings"] },
];

function AdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/admin" className="flex min-w-0 items-center gap-2.5" aria-label="Toolpika admin home">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white shadow-sm">
        <Zap className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className={`truncate font-sans font-semibold tracking-tight text-slate-900 ${compact ? "text-lg" : "text-xl"}`}>
        Toolpika
      </span>
      {!compact ? (
        <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-slate-500">
          Admin
        </span>
      ) : null}
    </Link>
  );
}

export function AdminShell({
  nav,
  userEmail,
  signOutLabel,
  dashboardLabel,
  navLabel,
  themeToggleLabel,
  children,
}: {
  nav: AdminNavItem[];
  userEmail: string;
  signOutLabel: string;
  dashboardLabel: string;
  navLabel: string;
  themeToggleLabel: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const current = nav.find((item) => isActive(item.href));
  const breadcrumb = current?.label ?? dashboardLabel;

  const sidebar = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="px-5 py-5">
        <AdminBrand />
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4" aria-label={navLabel}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.hrefs.map((href) => {
                const item = nav.find((entry) => entry.href === href);
                if (!item) return null;
                const Icon = ADMIN_ICON_MAP[item.iconName];
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                        active
                          ? "bg-indigo-50 font-medium text-indigo-700"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold uppercase text-slate-600">
            {(userEmail || "ad").slice(0, 2)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-slate-900">{userEmail || "Admin"}</p>
            <p className="text-[11px] text-slate-500">Administrator</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={signOutLabel}
            aria-label={signOutLabel}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-ui
      data-admin="true"
      className="min-h-dvh bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[256px_minmax(0,1fr)]"
    >
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3 lg:hidden">
        <AdminBrand compact />
        <div className="flex items-center gap-2">
          <AdminThemeToggle label={themeToggleLabel} />
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {open ? <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setOpen(false)}>{sidebar}</div> : null}
      <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="text-slate-400">Admin</span>
            <span className="text-slate-300">/</span>
            <span className="truncate font-medium text-slate-900">{breadcrumb}</span>
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Production • Synced
            </span>
          </div>
          <div className="flex items-center gap-2">
            <AdminThemeToggle label={themeToggleLabel} />
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
            >
              View Live Site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/blog"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Post
            </Link>
          </div>
        </header>

        <main className="px-5 py-7 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
