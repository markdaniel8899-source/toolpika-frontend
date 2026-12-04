"use client";

import { Moon, Sun } from "lucide-react";
import { setTheme } from "@/lib/theme";

/**
 * Admin theme toggle. Uses the same data-theme + localStorage contract as the
 * pre-paint script. Both glyphs stay in the DOM and cross-fade with CSS so
 * server and client markup are identical.
 */
export function AdminThemeToggle({ label }: { label: string }) {
  function toggleTheme() {
    const root = document.documentElement;
    const current = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    setTheme(current === "dark" ? "light" : "dark");
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="ap-icon-btn ap-icon-btn--plain"
      aria-label={label}
      title={label}
    >
      <Moon className="tp-theme-icon--moon" aria-hidden="true" />
      <Sun className="tp-theme-icon--sun" aria-hidden="true" />
    </button>
  );
}
