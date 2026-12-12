import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/alternates";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Clock3, Mail, MessageSquare, Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { SecondaryPage } from "@/components/layout/secondary-page";
import { Reveal } from "@/components/ui/reveal";
import { ContactForm } from "./form";
import { JsonLdScripts } from "@/components/seo/json-ld";
import { buildContactPageSchemas } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site-url";
import { getPublicPhone, getSupportEmail } from "@/lib/contact";

type LocalePageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: LocalePageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: localizedAlternates(locale, "/contact"),
  };
}

export default async function ContactPage({ params }: LocalePageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  const supportEmail = getSupportEmail();
  const publicPhone = getPublicPhone();
  const schemas = buildContactPageSchemas({
    locale,
    siteUrl: getSiteUrl(),
    name: t("title"),
    description: t("description"),
  });

  return (
    <SecondaryPage wide>
      <JsonLdScripts schemas={schemas} />
      <Reveal>
        <p className="tp-atlas-eyebrow">{t("eyebrow")}</p>
        <h1 className="tp-atlas-title">{t("titlePrefix")} <span className="soft">{t("titleAccent")}</span></h1>
        <p className="tp-atlas-lead">{t("description")}</p>
      </Reveal>

      <div className="tp-atlas-contact-grid">
        <Reveal>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 999, background: "var(--surface-2)", color: "var(--muted)", fontSize: 13 }}>
            <span style={{ display: "grid", placeItems: "center", width: 20, height: 20, borderRadius: "50%", background: "var(--accent-soft)", color: "var(--accent)" }}>
              <Mail className="tp-icon" style={{ width: 12, height: 12 }} aria-hidden="true" />
            </span>
            {t("directLine")}
          </div>

          <div className="tp-atlas-contact-rows">
            <a href="mailto:hafizmzain786@gmail.com" className="tp-atlas-contact-row">
              <span className="tp-icon-tile"><Mail className="tp-icon" aria-hidden="true" /></span>
              <span style={{ flex: 1 }}>
                <strong>{t("emailLabel")}</strong>
                <span>hafizmzain786@gmail.com</span>
              </span>
              <ArrowRight className="tp-icon" style={{ color: "var(--accent)" }} aria-hidden="true" />
            </a>
            <a href={`mailto:${supportEmail}`} className="tp-atlas-contact-row">
              <span className="tp-icon-tile"><Mail className="tp-icon" aria-hidden="true" /></span>
              <span style={{ flex: 1 }}>
                <strong>{t("generalInquiriesLabel")}</strong>
                <span>{supportEmail}</span>
              </span>
              <ArrowRight className="tp-icon" style={{ color: "var(--accent)" }} aria-hidden="true" />
            </a>
            {publicPhone ? (
              <a href={`tel:${publicPhone}`} className="tp-atlas-contact-row">
                <span className="tp-icon-tile"><Phone className="tp-icon" aria-hidden="true" /></span>
                <span style={{ flex: 1 }}>
                  <strong>{t("phoneLabel")}</strong>
                  <span>{publicPhone}</span>
                </span>
                <ArrowRight className="tp-icon" style={{ color: "var(--accent)" }} aria-hidden="true" />
              </a>
            ) : null}
            <div className="tp-atlas-contact-row">
              <span className="tp-icon-tile"><Clock3 className="tp-icon" aria-hidden="true" /></span>
              <span style={{ flex: 1 }}>
                <strong>{t("responseLabel")}</strong>
                <span>{t("responseTime")}</span>
              </span>
            </div>
            <Link href="/request" className="tp-atlas-contact-row">
              <span className="tp-icon-tile"><MessageSquare className="tp-icon" aria-hidden="true" /></span>
              <span style={{ flex: 1 }}>
                <strong>{t("toolRequestsLabel")}</strong>
                <span>{t("toolRequestsBody")}</span>
              </span>
              <ArrowRight className="tp-icon" style={{ color: "var(--accent)" }} aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <ContactForm
            copy={{
              name: t("nameLabel"),
              email: t("emailLabel"),
              message: t("messageLabel"),
              submit: t("submitLabel"),
              note: t("formNote"),
              sending: t("sending"),
              sent: t("sentMessage"),
              genericError: t("sendGenericError"),
            }}
          />
        </Reveal>
      </div>
    </SecondaryPage>
  );
}
