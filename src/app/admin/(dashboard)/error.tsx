"use client";

import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { adminMessages } from "@/lib/admin/messages";
import { SUPABASE_UNAVAILABLE } from "@/lib/supabase/config";

export default function AdminDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin] dashboard error:", error);
  }, [error]);

  const t = adminMessages.errors;
  const isConfigIssue = error.message === SUPABASE_UNAVAILABLE;

  return (
    <main className="ap-login">
      <div className="ap-aurora" aria-hidden="true">
        <span className="ap-orb ap-orb--one" />
        <span className="ap-orb ap-orb--two" />
      </div>
      <div className="ap-card ap-glass flex w-full max-w-md flex-col items-center px-8 py-10 text-center">
        <span className="ap-stat-icon" aria-hidden="true">
          <TriangleAlert />
        </span>
        <h1 className="ap-card-title mt-5">{t.title}</h1>
        <p className="ap-card-desc mt-2">
          {isConfigIssue ? SUPABASE_UNAVAILABLE : t.body}
        </p>
        <button type="button" onClick={reset} className="ap-btn ap-btn--primary mt-6">
          <RefreshCw aria-hidden="true" />
          {t.retry}
        </button>
      </div>
    </main>
  );
}
