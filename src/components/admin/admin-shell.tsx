"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AdminThemeToggle } from "@/components/admin/admin-theme-toggle";
import {
  BarChart3,
  FileText,
  Inbox,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Menu,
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
  | "settings";

const ADMIN_ICON_MAP: Record<AdminIconName, LucideIcon> = {
  overview: LayoutGrid,
  tools: Wrench,
  requests: Inbox,
  blog: FileText,
  analytics: BarChart3,
  ideas: Lightbulb,
  settings: Settings,
};

export interface AdminNavItem {
  href: string;
  label: string;
  iconName: AdminIconName;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/admin" prefetch className="flex min-w-0 items-center gap-2.5" aria-label="Toolpika admin home">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Zap className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className={`truncate font-sans font-semibold tracking-tight text-foreground ${compact ? "text-base" : "text-lg"}`}>
        Toolpika
      </span>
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

  // Derived from the URL, so the active pill moves instantly (0ms) on click.
  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const sidebar = (
    <div className="flex h-full flex-col border-r border-border bg-card">
      <div className="px-5 py-5">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label={navLabel}>
        {nav.map((item) => {
          const Icon = ADMIN_ICON_MAP[item.iconName];
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] font-medium text-accent"
                  : "text-muted-foreground hover:bg-[var(--surface-2)] hover:text-foreground"
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-[11px] font-semibold uppercase text-foreground">
            {(userEmail || "ad").slice(0, 2)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">{userEmail || dashboardLabel}</p>
            <p className="text-[11px] text-muted-foreground">Administrator</p>
          </div>
          <AdminThemeToggle label={themeToggleLabel} />
          <button
            type="button"
            onClick={handleLogout}
            title={signOutLabel}
            aria-label={signOutLabel}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--surface-2)] hover:text-foreground"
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
      className="min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[240px_minmax(0,1fr)]"
    >
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-card px-5 py-3 lg:hidden">
        <Brand compact />
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-9 w-9 place-items-center rounded-lg border border-border text-foreground"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" onClick={() => setOpen(false)}>
          {sidebar}
        </div>
      ) : null}
      <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>

      <main className="min-w-0 px-5 py-7 sm:px-8">{children}</main>
    </div>
  );
}
