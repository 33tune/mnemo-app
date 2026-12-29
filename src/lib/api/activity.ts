import type { SupabaseClient } from "@supabase/supabase-js";
import { ok, type ApiResult } from "./result";
import { wallAuthors, unknownAuthor } from "@/lib/wallAuthors";
import type { ActivityItem } from "@/lib/wall";
import { publicStateOf } from "@/lib/publishedState";
import { resourcesOf } from "@/lib/resources";
import type { CanvasState } from "@/types";

// Avisos (2026-11-25): who wrote on my wall, replied to me or liked my posts;
// and (2026-11-26) who added me to their favorites.
export async function activityApi(supabase: SupabaseClient): Promise<ApiResult> {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { status: 401, body: { items: [] } };
  const { data } = await supabase.rpc("my_activity", { p_before: null, p_limit: 40 });
  const rows = (data ?? []) as { kind: ActivityItem["kind"]; actor: string; post_id: string; wall_owner: string; body: string; at: string }[];
  const who = await wallAuthors(supabase, [...rows.map(r => r.actor), ...rows.map(r => r.wall_owner)]);
  // Favoritos (2026-11-26): who added me — and whether I already added them back.
  const favActors = [...new Set(rows.filter(r => r.kind === "favorite").map(r => r.actor))];
  let mine = new Set<string>();
  if (favActors.length) {
    const { data: back } = await supabase.from("favorites").select("target_user_id").eq("user_id", user.id).in("target_user_id", favActors);
    mine = new Set((back ?? []).map(b => b.target_user_id as string));
  }
  // Recursos (2026-11-28): notices about my resources carry its key; the
  // picture comes from my own room.
  const resourceKind = (r: (typeof rows)[number]) => r.kind === "rlike" || r.kind === "rcomment" || (r.kind === "repost" && !r.post_id);
  let srcOf = new Map<string, string>();
  if (rows.some(resourceKind)) {
    const { data: room } = await supabase.from("canvases").select("data").eq("user_id", user.id).eq("type", "space").order("created_at", { ascending: true }).limit(1).maybeSingle();
    const state = room?.data ? publicStateOf(room.data as CanvasState) : null;
    const card = state ? (state.profiles ?? []).find(c => c.isPublic) ?? (state.profiles ?? [])[0] : undefined;
    srcOf = new Map(resourcesOf(card?.stickers, state?.images).map(x => [x.key, x.src]));
  }
  const items: ActivityItem[] = rows.flatMap((r): ActivityItem[] => {
    const base = { kind: r.kind, postId: r.post_id ?? "", at: r.at, wallHandle: who.get(r.wall_owner)?.handle ?? "", actor: who.get(r.actor) ?? unknownAuthor(r.actor) };
    if (resourceKind(r)) {
      const sp = (r.body ?? "").indexOf(" ");
      const key = sp < 0 ? r.body ?? "" : r.body.slice(0, sp);
      const src = srcOf.get(key);
      if (!src) return [];
      const body = r.kind === "rcomment" ? r.body.slice(sp + 1) : r.kind === "rlike" ? "le gustó tu recurso" : "reposteó tu recurso";
      return [{ ...base, body, src }];
    }
    if (r.kind === "invite") return [{ ...base, wallHandle: base.actor.handle, body: "se unió con tu link" }];
    if (r.kind === "repost") return [{ ...base, body: r.body }];
    return [{ ...base, body: r.kind === "favorite" ? "te agregó a favoritos" : r.body, ...(r.kind === "favorite" ? { mutual: mine.has(r.actor) } : {}) }];
  });
  return ok({ items });
}
