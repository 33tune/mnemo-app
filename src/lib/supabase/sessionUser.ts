import { isAuthRetryableFetchError, type SupabaseClient, type User } from "@supabase/supabase-js";

/**
 * The signed-in user from the saved session (cookie / browser storage), refreshing it only when it expired — no
 * round trip to Supabase Auth on every call (2026-11-30: ~400.000 `/auth/v1/user` a day, and when Auth got slow the
 * editor took people for logged out). Safe wherever the database checks the token anyway (RLS / auth.uid()): a forged
 * session reads and writes nothing. Code that uses a service key must keep `auth.getUser()`.
 */
export async function sessionUser(sb: SupabaseClient): Promise<User | null> {
  const { data: { session } } = await sb.auth.getSession();
  return session?.user ?? null;
}

/** Like sessionUser, and whether a missing user is only Supabase being slow / down (keep the person, retry). */
export async function sessionUserOrRetry(sb: SupabaseClient): Promise<{ user: User | null; retry: boolean }> {
  try {
    const { data: { session }, error } = await sb.auth.getSession();
    if (session?.user) return { user: session.user, retry: false };
    const status = (error as { status?: number } | null)?.status ?? 0;
    return { user: null, retry: !!error && (isAuthRetryableFetchError(error) || status === 0 || status >= 500) };
  } catch {
    return { user: null, retry: true };
  }
}
