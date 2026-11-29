"use client";

import { useTranslations } from "next-intl";

/** Three plain assurance bullets shown in every tool card ribbon. */
export function ToolTrustBadges() {
  const t = useTranslations("tools");

  return (
    <ul className="tp-trust-badges">
      <li>{t("runsInBrowser")}</li>
      <li>{t("noSignup")}</li>
      <li>{t("freeToUse")}</li>
    </ul>
  );
}
