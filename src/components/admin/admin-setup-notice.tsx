import { Database } from "lucide-react";
import { adminMessages } from "@/lib/admin/messages";

/** Shown when Supabase environment variables are missing, so a fresh clone
 * explains what to do instead of crashing with an opaque error. */
export function AdminSetupNotice() {
  const t = adminMessages.setup;

  return (
    <main className="ap-login">
      <div className="ap-aurora" aria-hidden="true">
        <span className="ap-orb ap-orb--one" />
        <span className="ap-orb ap-orb--two" />
        <span className="ap-orb ap-orb--three" />
      </div>

      <div className="ap-card ap-glass w-full max-w-2xl">
        <div className="ap-card-head">
          <div className="flex items-start gap-3">
            <span className="ap-stat-icon" aria-hidden="true">
              <Database />
            </span>
            <div>
              <h1 className="ap-card-title">{t.title}</h1>
              <p className="ap-card-desc">{t.body}</p>
            </div>
          </div>
        </div>

        <pre className="mb-4 overflow-x-auto rounded-xl border border-[var(--ap-line)] bg-[var(--ap-field)] p-4 text-[12.5px] leading-[1.6]">
          {t.command}
        </pre>
        <p className="ap-hint mb-3">{t.after}</p>
        <pre className="overflow-x-auto rounded-xl border border-[var(--ap-line)] bg-[var(--ap-field)] p-4 text-[12.5px] leading-[1.6]">
          {t.promote}
        </pre>
      </div>
    </main>
  );
}
