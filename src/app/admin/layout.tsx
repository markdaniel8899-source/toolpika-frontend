import type { Metadata } from "next";
import { inter } from "@/lib/fonts";
import { ThemeScript } from "@/components/theme-script";
import { adminMessages } from "@/lib/admin/messages";
import "@/app/globals.css";
import "./admin.css";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9eff5" },
    { media: "(prefers-color-scheme: dark)", color: "#080e1a" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "Toolpika Admin",
    template: "%s | Toolpika Admin",
  },
  description: adminMessages.meta.description,
  robots: {
    index: false,
    follow: false,
  },
  icons: [
    {
      rel: "icon",
      type: "image/svg+xml",
      url: "/favicon.svg",
      sizes: "32x32",
    },
    {
      rel: "apple-touch-icon",
      type: "image/svg+xml",
      url: "/favicon.svg",
      sizes: "180x180",
    },
  ],
};

/**
 * Root layout for /admin. It is intentionally a second root layout: admin has
 * no locale prefix and does not inherit the public site's shell or styles.
 */
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="ap-root" data-cursor="default">
        {children}
      </body>
    </html>
  );
}
