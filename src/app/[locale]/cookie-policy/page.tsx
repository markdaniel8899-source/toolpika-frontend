import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/alternates";
import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PolicyPage, type PolicySection } from "@/components/layout/policy-page";
import { buildWebPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";

type LocalePageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: LocalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cookiePolicy" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: localizedAlternates(locale, "/cookie-policy"),
  };
}

export default async function CookiePolicyPage({ params }: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cookiePolicy" });
  const schemas = buildWebPageSchemas({
    locale,
    siteUrl: getSiteUrl(),
    path: "/cookie-policy",
    name: t("title"),
    description: t("description"),
  });

  const sections: PolicySection[] = [
    { id: "what", title: t("whatTitle"), content: <p>{t("whatBody")}</p> },
    {
      id: "essential",
      title: t("essentialTitle"),
      content: <p>{t("essentialBody")}</p>,
      callout: <strong>{t("essentialCallout")}</strong>,
    },
    { id: "analytics", title: t("analyticsTitle"), content: <p>{t("analyticsBody")}</p> },
    { id: "advertising", title: t("adsTitle"), content: <p>{t("adsBody")}</p> },
    {
      id: "manage",
      title: t("manageTitle"),
      content: (
        <>
          <p>{t("manageBody")}</p>
          <ul>
            <li>
              <a href="https://google.com" target="_blank" rel="noopener noreferrer" className="tp-text-link">
                {t("googleSettingsLabel")}
                <ExternalLink className="tp-icon" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer" className="tp-text-link">
                {t("aboutadsLabel")}
                <ExternalLink className="tp-icon" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </>
      ),
    },
    { id: "questions", title: t("contactTitle"), content: <p>{t("contactBody")}</p> },
    { id: "changes", title: t("changesTitle"), content: <p>{t("changesBody")}</p> },
  ];

  return (
    <PolicyPage
      locale={locale}
      eyebrow={t("eyebrow")}
      title={t("title")}
      updated={t("updated")}
      lead={t("description")}
      sections={sections}
      schemas={schemas}
    />
  );
}
