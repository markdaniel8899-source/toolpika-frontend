import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

/**
 * Admin reads use the service-role key when available. The anon client is
 * subject to RLS, which hides posts written by the backend pipeline even when
 * they are published. Falls back to the anon server client for local setups
 * without a service-role key.
 */
export async function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.NEXT_SUPABASE_SECRET_KEY;

  if (url && secret) {
    return createSupabaseClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
      // Admin screens must always show the current row, never a cached one.
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          fetch(input, { ...init, cache: "no-store" }),
      },
    });
  }

  return createServerClient();
}
