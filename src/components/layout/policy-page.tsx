import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SecondaryPage } from "@/components/layout/secondary-page";
import { JsonLdScripts } from "@/components/seo/json-ld";
import type { JsonLd } from "@/lib/seo/json-ld";

export type PolicySection = {
  id: string;
  title: string;
  content: ReactNode;
  callout?: ReactNode;
};

/**
 * Distraction-free reading layout shared by the legal pages: a centred
 * measure, plain typographic sections and no boxes, badges or sidebars.
 */
export async function PolicyPage({
  locale,
  eyebrow,
  title,
  updated,
  lead,
  sections,
  schemas = [],
}: {
  locale: string;
  eyebrow: string;
  title: ReactNode;
  updated: string;
  lead: string;
  sections: PolicySection[];
  schemas?: JsonLd[];
}) {
  const t = await getTranslations({ locale, namespace: "info" });

  return (
    <SecondaryPage className="tp-policy-page">
      {schemas.length > 0 ? <JsonLdScripts schemas={schemas} /> : null}

      <header className="tp-policy-header">
        <p className="tp-policy-eyebrow">{eyebrow}</p>
        <h1 className="tp-policy-title">{title}</h1>
        <p className="tp-policy-date">{updated}</p>
        <p className="tp-policy-lead">{lead}</p>
      </header>

      {sections.map((section) => (
        <section key={section.id} id={section.id} className="tp-policy-section">
          <h2>{section.title}</h2>
          {section.content}
          {section.callout ? <div className="tp-policy-callout">{section.callout}</div> : null}
        </section>
      ))}

      <div className="tp-policy-contact">
        <Link href="/contact" className="tp-text-link">
          {t("policyQuestion")}
          <ArrowRight className="tp-icon" aria-hidden="true" />
        </Link>
      </div>
    </SecondaryPage>
  );
}
