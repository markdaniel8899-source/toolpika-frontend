import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Admin reads must use a service-role (secret) key.
 *
 * The anon client is subject to RLS, which hides rows written by the backend
 * pipeline - `tool_ideas` answers 200 with an empty list instead of an error,
 * which used to leave the Saved Research tab blank while the chat still showed
 * the scouted ideas. Never fall back to anon here: throw so callers can decide
 * how to degrade instead of silently showing no data.
 *
 * Both key names are accepted: Vercel is configured with the backend-style
 * `SUPABASE_SERVICE_ROLE_KEY`, while local development uses the newer
 * `NEXT_SUPABASE_SECRET_KEY`.
 */
export async function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret =
    process.env.NEXT_SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secret) {
    throw new Error(
      "Admin Supabase reads require NEXT_PUBLIC_SUPABASE_URL and either NEXT_SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  return createSupabaseClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Admin screens must always show the current row, never a cached one.
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
