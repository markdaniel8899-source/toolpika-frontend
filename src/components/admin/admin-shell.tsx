"use client";

import { useEffect, useState } from "react";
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

export interface AdminNavItem {
  href: string;
  label: string;
  iconName: AdminIconName;
}

export interface AdminShellCopy {
  brand: string;
  workspace: string;
  navLabel: string;
  signOut: string;
  dashboard: string;
  themeToggle: string;
  viewSite: string;
  openMenu: string;
  closeMenu: string;
  account: string;
}

const ADMIN_ICON_MAP: Record<AdminIconName, LucideIcon> = {
  overview: LayoutGrid,
  tools: Wrench,
  requests: Inbox,
  blog: FileText,
  analytics: BarChart3,
  ideas: Lightbulb,
  settings: Settings,
};

function Brand({
  name,
  workspace,
  compact = false,
}: {
  name: string;
  workspace: string;
  compact?: boolean;
}) {
  return (
    <Link href="/admin" prefetch className="ap-brand" aria-label={`${name} ${workspace}`}>
      <span className="ap-brand-mark">
        <Zap aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="ap-brand-name block truncate">{name}</span>
        {compact ? null : <span className="ap-brand-sub block">{workspace}</span>}
      </span>
    </Link>
  );
}

export function AdminShell({
  nav,
  copy,
  children,
}: {
  nav: AdminNavItem[];
  copy: AdminShellCopy;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const current = nav.find((item) => isActive(item.href))?.label ?? copy.dashboard;

  // The Ideas screen is a full-height chat canvas, so it drops the normal
  // page padding and manages its own scroll areas.
  const isCanvas = pathname === "/admin/ideas" || pathname.startsWith("/admin/ideas");

  const sidebar = (
    <div className="ap-sidebar ap-glass">
      <div className="px-2">
        <Brand name={copy.brand} workspace={copy.workspace} />
      </div>

      <nav className="ap-nav" aria-label={copy.navLabel}>
        <p className="ap-nav-caption">{copy.workspace}</p>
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
              className="ap-nav-link"
            >
              <Icon aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="ap-sidebar-foot">
        <Link
          href="/"
          className="ap-view-site"
          onClick={() => setOpen(false)}
        >
          <ExternalLink aria-hidden="true" />
          {copy.viewSite}
        </Link>

        <div className="ap-user">
          <span className="ap-avatar" aria-hidden="true">AD</span>
          <span className="ap-user-copy">
            <span className="ap-user-name block">{copy.account}</span>
            <span className="ap-user-role block">{copy.brand}</span>
          </span>
          <span className="ap-user-actions">
            <AdminThemeToggle label={copy.themeToggle} />
            <button
              type="button"
              onClick={handleLogout}
              className="ap-icon-btn ap-icon-btn--plain"
              data-danger="true"
              aria-label={copy.signOut}
              title={copy.signOut}
            >
              <LogOut aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ap-root" data-ui data-admin="true">
      <div className="ap-aurora" aria-hidden="true">
        <span className="ap-orb ap-orb--one" />
        <span className="ap-orb ap-orb--two" />
        <span className="ap-orb ap-orb--three" />
      </div>

      <div className={isCanvas ? "ap-layout ap-layout--canvas" : "ap-layout"}>
        <header className="ap-mobile-head">
          <Brand name={copy.brand} workspace={copy.workspace} compact />
          <div className="flex items-center gap-1">
            <AdminThemeToggle label={copy.themeToggle} />
            <button
              type="button"
              className="ap-icon-btn"
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? copy.closeMenu : copy.openMenu}
              aria-expanded={open}
              aria-controls="admin-navigation"
            >
              {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>
        </header>

        {open ? (
          <>
            <div className="ap-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
            <div className="ap-drawer" id="admin-navigation">{sidebar}</div>
          </>
        ) : null}

        <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>

        <main className={isCanvas ? "ap-main ap-main--canvas" : "ap-main"}>
          <div className="ap-main-inner">
            {/* The Ideas screen is a chat canvas: it owns the full viewport
                height, so the breadcrumb bar is left out entirely. */}
            {isCanvas ? null : (
              <div className="ap-topbar">
                <p className="ap-topbar-label">
                  {copy.brand} <span aria-hidden="true">/</span>{" "}
                  <strong>{current}</strong>
                </p>
                <div className="ap-topbar-actions">
                  <Link href="/" className="ap-topbar-link">
                    {copy.viewSite}
                    <ExternalLink aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
