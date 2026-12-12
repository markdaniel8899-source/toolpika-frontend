import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/alternates";
import { getTranslations } from "next-intl/server";
import { PolicyPage, type PolicySection } from "@/components/layout/policy-page";
import { buildWebPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";

type LocalePageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: LocalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "disclaimer" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: localizedAlternates(locale, "/disclaimer"),
  };
}

export default async function DisclaimerPage({ params }: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "disclaimer" });
  const schemas = buildWebPageSchemas({
    locale,
    siteUrl: getSiteUrl(),
    path: "/disclaimer",
    name: t("title"),
    description: t("description"),
  });

  const sections: PolicySection[] = [
    { id: "general", title: t("generalTitle"), content: <p>{t("generalBody")}</p> },
    {
      id: "advice",
      title: t("adviceTitle"),
      content: <p>{t("adviceBody")}</p>,
      callout: <strong>{t("adviceCallout")}</strong>,
    },
    {
      id: "accuracy",
      title: t("accuracyTitle"),
      content: (
        <>
          <p>{t("accuracyBody")}</p>
          <ul>
            <li>{t("accuracyList1")}</li>
            <li>{t("accuracyList2")}</li>
            <li>{t("accuracyList3")}</li>
          </ul>
        </>
      ),
    },
    { id: "reliance", title: t("relianceTitle"), content: <p>{t("relianceBody")}</p> },
    { id: "guides", title: t("scopeTitle"), content: <p>{t("scopeBody")}</p> },
    { id: "questions", title: t("contactTitle"), content: <p>{t("contactBody")}</p> },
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
