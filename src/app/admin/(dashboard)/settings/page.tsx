import { adminMessages } from "@/lib/admin/messages";
import { getSiteUrl } from "@/lib/site-url";
import { getSettings } from "@/lib/admin/data";
import { PageHeader, SectionCard } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/settings-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const t = adminMessages.settings;
  const common = adminMessages.common;

  const [settings, envUrl, envAnon] = await Promise.all([
    getSettings(),
    Promise.resolve(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""),
    Promise.resolve(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""),
  ]);

  const keyRows = [
    { label: t.keySupabaseUrl, set: Boolean(envUrl) },
    { label: t.keySupabaseAnon, set: Boolean(envAnon) },
  ];

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <SectionCard className="ap-rise">
          <SettingsForm
            values={{
              siteName: settings.siteName || "Toolpika",
              siteUrl: settings.siteUrl || getSiteUrl(),
              socialGithub: settings.socialGithub ?? "",
              socialX: settings.socialX ?? "",
              socialLinkedIn: settings.socialLinkedIn ?? "",
              themeDefault: settings.themeDefault || "system",
            }}
            copy={{
              ...t,
              save: common.save,
              saving: common.saving,
              errorSave: common.error,
              saved: common.saved,
            }}
          />
        </SectionCard>

        <SectionCard
          title={t.keysTitle}
          description={t.keysHint}
          className="ap-rise ap-delay-1"
        >
          <div className="flex flex-col gap-2">
            {keyRows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-4 rounded-xl border border-[var(--ap-line)] bg-[var(--ap-field)] px-4 py-3"
              >
                <span className="text-[13px] font-semibold">{row.label}</span>
                <span className="ap-pill" data-tone={row.set ? "success" : "neutral"}>
                  {row.set ? t.configured : t.missing}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </>
  );
}
