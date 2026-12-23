import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { createClient } from "./server";
import { sessionUser } from "./sessionUser";

/** The signed-in user, or null — never waits more than `ms` (same idea as
 * middleware.ts: a slow Supabase must not hang the landing or the login).
 * Slow / down is not a logout (2026-12-23): then the saved session decides
 * (middleware.ts just refreshed it), and /dashboard checks it again. */
export async function currentUserFast(ms = 2500): Promise<User | null> {
  try {
    const supabase = await createClient();
    const wait = <T,>(t: number, v: T) => new Promise<T>(resolve => setTimeout(() => resolve(v), t));
    const asked = supabase.auth.getUser()
      .then(r => (r.data.user ? r.data.user : r.error && isAuthRetryableFetchError(r.error) ? "unknown" as const : null))
      .catch(() => "unknown" as const);
    const user = await Promise.race([asked, wait(ms, "unknown" as const)]);
    if (user !== "unknown") return user;
    return await Promise.race([sessionUser(supabase).catch(() => null), wait(500, null)]);
  } catch {
    return null;
  }
}
