import { createClient } from "@/lib/supabase/client";

/**
 * One call of the panel. A 401 means the database never ran it: the saved session was expired but looked good to the
 * browser (a slow clock, the computer waking up). Renew it once and ask again instead of leaving the panel in an error
 * (2026-12-31).
 */
export async function adminRpc(fn: string, args?: Record<string, unknown>) {
  const sb = createClient();
  const res = await sb.rpc(fn, args);
  if (res.status !== 401) return res;
  const { error } = await sb.auth.refreshSession();
  return error ? res : sb.rpc(fn, args);
}
