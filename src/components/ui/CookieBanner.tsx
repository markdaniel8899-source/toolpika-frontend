"use client";

import { useTranslations } from "next-intl";
import { useCookieConsent } from "@/hooks/use-cookie-consent";

/**
 * Compact, non-blocking consent strip. It sits at the bottom edge and never
 * covers the tool workspace. Choices are stored locally and the strip is
 * removed on the next render, with no exit animation or layout shift.
 */
export function CookieBanner() {
  const t = useTranslations("cookies");
  const { showBanner, acceptAll, rejectNonEssential } = useCookieConsent();

  if (!showBanner) return null;

  return (
    <aside className="tp-cookie-banner" role="dialog" aria-label={t("title")}>
      <div className="tp-cookie-copy">
        <strong className="tp-cookie-title">{t("title")}</strong>
        <p className="tp-cookie-text">{t("text")}</p>
      </div>
      <div className="tp-cookie-actions">
        <button type="button" className="tp-cookie-accept" onClick={acceptAll}>
          {t("acceptAll")}
        </button>
        <button type="button" className="tp-cookie-reject" onClick={rejectNonEssential}>
          {t("reject")}
        </button>
      </div>
    </aside>
  );
}
