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
  const t = await getTranslations({ locale, namespace: "privacy" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: localizedAlternates(locale, "/privacy"),
  };
}

export default async function PrivacyPage({ params }: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "privacy" });
  const schemas = buildWebPageSchemas({
    locale,
    siteUrl: getSiteUrl(),
    path: "/privacy",
    name: t("title"),
    description: t("description"),
  });

  const sections: PolicySection[] = [
    {
      id: "files",
      title: t("filesTitle"),
      content: (
        <>
          <p>{t("filesBody")}</p>
          <ul>
            <li>{t("filesList1")}</li>
            <li>{t("filesList2")}</li>
            <li>{t("filesList3")}</li>
          </ul>
        </>
      ),
      callout: <strong>{t("filesGuarantee")}</strong>,
    },
    {
      id: "information",
      title: t("dataTitle"),
      content: (
        <>
          <p>{t("dataBody")}</p>
          <ul>
            <li>{t("dataList1")}</li>
            <li>{t("dataList2")}</li>
            <li>{t("dataList3")}</li>
          </ul>
        </>
      ),
    },
    {
      id: "advertising",
      title: t("adsTitle"),
      content: (
        <>
          <p>{t("adsBody")}</p>
          <p>{t("adsBody2")}</p>
        </>
      ),
    },
    {
      id: "analytics",
      title: t("analyticsTitle"),
      content: <p>{t("analyticsBody")}</p>,
    },
    {
      id: "cookies",
      title: t("cookiesTitle"),
      content: (
        <>
          <p>{t("cookiesBody")}</p>
          <p>{t("adsOptOutBody")}</p>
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
    {
      id: "rights",
      title: t("rightsTitle"),
      content: (
        <>
          <p>{t("rightsBody")}</p>
          <ul>
            <li>{t("rightsList1")}</li>
            <li>{t("rightsList2")}</li>
            <li>{t("rightsList3")}</li>
            <li>{t("rightsList4")}</li>
          </ul>
        </>
      ),
    },
    {
      id: "children",
      title: t("childrenTitle"),
      content: <p>{t("childrenBody")}</p>,
    },
    {
      id: "contact",
      title: t("contactTitle"),
      content: <p>{t("contactBody")}</p>,
    },
    {
      id: "changes",
      title: t("changesTitle"),
      content: <p>{t("changesBody")}</p>,
    },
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
