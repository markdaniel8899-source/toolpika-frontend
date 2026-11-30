"use client";

import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useToolChrome } from "./tool-chrome-context";

/** Assurance strip shown in every tool card ribbon. */
export function ToolTrustBadges() {
  const t = useTranslations("tools");
  const chrome = useToolChrome();

  if (chrome.compactCalculator) {
    return (
      <span className="tp-calc-ribbon">
        <span className="tp-calc-ribbon-text">{chrome.ribbonText}</span>
        <ShieldCheck className="tp-calc-ribbon-icon" aria-hidden="true" />
      </span>
    );
  }

  return (
    <ul className="tp-trust-badges">
      <li>{t("runsInBrowser")}</li>
      <li>{t("noSignup")}</li>
      <li>{t("freeToUse")}</li>
    </ul>
  );
}
