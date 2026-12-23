import { createBrowserClient } from "@supabase/ssr";
import { makeAuthFetch } from "./authFetch";

const authFetch = typeof window === "undefined" ? undefined : makeAuthFetch((input, init) => fetch(input, init));

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    authFetch ? { global: { fetch: authFetch } } : undefined
  );
}
