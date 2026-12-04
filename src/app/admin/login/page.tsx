import Link from "next/link";
import { Check, Zap } from "lucide-react";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { AdminSetupNotice } from "@/components/admin/admin-setup-notice";
import { adminMessages } from "@/lib/admin/messages";

export const metadata = {
  title: { absolute: adminMessages.meta.title },
};

/** Without these the sign-in action cannot run at all, so the page explains
 *  the setup instead of offering a form that would only fail. */
function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export default function AdminLoginPage() {
  const t = adminMessages.login;
  const b = adminMessages.brand;

  if (!hasSupabaseConfig()) {
    return <AdminSetupNotice />;
  }

  return (
    <main className="ap-login">
      <div className="ap-aurora" aria-hidden="true">
        <span className="ap-orb ap-orb--one" />
        <span className="ap-orb ap-orb--two" />
        <span className="ap-orb ap-orb--three" />
      </div>

      <div className="ap-login-grid ap-glass">
        <div className="ap-login-story">
          <div>
            <Link href="/" className="ap-brand" aria-label={b.name}>
              <span className="ap-brand-mark">
                <Zap aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="ap-brand-name block">{b.name}</span>
                <span className="ap-brand-sub block">{b.workspace}</span>
              </span>
            </Link>

            <h2 className="ap-login-story-title">{t.storyTitle}</h2>
            <p className="ap-login-story-text">{t.storyText}</p>
          </div>

          <ul className="ap-login-features">
            {[t.featureTools, t.featureRequests, t.featureInsights].map((item) => (
              <li key={item} className="ap-login-feature">
                <span><Check aria-hidden="true" /></span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="ap-login-card ap-glass">
          <div className="ap-login-head">
            <span className="ap-login-mark" aria-hidden="true">
              <Zap />
            </span>
            <p className="ap-login-eyebrow">{t.eyebrow}</p>
            <h1 className="ap-login-title">{t.title}</h1>
            <p className="ap-login-desc">{t.description}</p>
          </div>

          <AdminLoginForm
            copy={{
              emailLabel: t.emailLabel,
              emailPlaceholder: t.emailPlaceholder,
              passwordLabel: t.passwordLabel,
              passwordPlaceholder: t.passwordPlaceholder,
              submit: t.submit,
              sending: t.sending,
              backToSite: t.backToSite,
              errorGeneric: t.errorGeneric,
              errorInvalid: t.errorInvalid,
              errorMissingFields: t.errorMissingFields,
              errorMissingConfig: t.errorMissingConfig,
            }}
          />
        </div>
      </div>
    </main>
  );
}
