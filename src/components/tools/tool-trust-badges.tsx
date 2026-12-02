"use client";

import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useToolChrome } from "./tool-chrome-context";

/**
 * Assurance ribbon shared by every tool card: a short tool-specific line on
 * the right, followed by the shield. Matches the compact calculator footer.
 */
export function ToolTrustBadges() {
  const t = useTranslations("tools");
  const chrome = useToolChrome();

  return (
    <span className="tp-calc-ribbon">
      <span className="tp-calc-ribbon-text">
        {chrome.ribbonText || t("runsInBrowser")}
      </span>
      <ShieldCheck className="tp-calc-ribbon-icon" aria-hidden="true" />
    </span>
  );
}
