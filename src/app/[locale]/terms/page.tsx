import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/alternates";
import { getTranslations } from "next-intl/server";
import { PolicyPage, type PolicySection } from "@/components/layout/policy-page";
import { buildWebPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";

type LocalePageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: LocalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "terms" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: localizedAlternates(locale, "/terms"),
  };
}

export default async function TermsPage({ params }: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "terms" });
  const schemas = buildWebPageSchemas({
    locale,
    siteUrl: getSiteUrl(),
    path: "/terms",
    name: t("title"),
    description: t("description"),
  });

  const sections: PolicySection[] = [
    { id: "acceptance", title: t("acceptanceTitle"), content: <p>{t("acceptanceBody")}</p> },
    { id: "service", title: t("serviceTitle"), content: <p>{t("serviceBody")}</p> },
    { id: "permitted", title: t("useTitle"), content: <p>{t("useBody")}</p> },
    {
      id: "prohibited",
      title: t("prohibitedTitle"),
      content: (
        <>
          <p>{t("prohibitedBody")}</p>
          <ul>
            <li>{t("prohibitedList1")}</li>
            <li>{t("prohibitedList2")}</li>
            <li>{t("prohibitedList3")}</li>
          </ul>
        </>
      ),
    },
    { id: "intellectual-property", title: t("ipTitle"), content: <p>{t("ipBody")}</p> },
    { id: "warranty", title: t("warrantyTitle"), content: <p>{t("warrantyBody")}</p> },
    { id: "liability", title: t("liabilityTitle"), content: <p>{t("liabilityBody")}</p> },
    { id: "external-links", title: t("linksTitle"), content: <p>{t("linksBody")}</p> },
    { id: "law", title: t("lawTitle"), content: <p>{t("lawBody")}</p> },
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
