import type { SupabaseClient } from "@supabase/supabase-js";
import { wallAuthors } from "@/lib/wallAuthors";
import { ok, type ApiResult } from "./result";

// Muro (2026-11-25): who I am, as my published card shows me (the mini card at
// the bottom-left and the avatar when I write).
export async function meApi(supabase: SupabaseClient): Promise<ApiResult> {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return ok({ me: null });
  const who = await wallAuthors(supabase, [user.id]);
  return ok({ me: who.get(user.id) ?? null });
}
