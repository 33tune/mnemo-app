import type { SupabaseClient } from "@supabase/supabase-js";
import { hydratePosts, type PostRow as Row } from "@/lib/wallPosts";
import { WALL_PAGE } from "@/lib/wall";
import { ok, bad, type ApiResult } from "./result";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Muro (2026-11-25): ?owner=<uuid>[&before=iso] → the wall's posts (newest first);
// ?parent=<uuid> → that post's replies (oldest first); ?post=<uuid> → one post. Read as whoever asks (RLS).
// 2026-11-30: shared by /api/wall and the browser (directApi.ts, straight to Supabase).
export async function wallApi(supabase: SupabaseClient, sp: URLSearchParams): Promise<ApiResult> {
  const url = { searchParams: sp };
  const owner = url.searchParams.get("owner") ?? "";
  const parent = url.searchParams.get("parent") ?? "";
  const before = url.searchParams.get("before");
  const cols = "id, profile_user_id, author_user_id, parent_id, body, style, created_at, pinned";
  if (UUID.test(parent)) {
    const { data } = await supabase.from("comments").select(cols).eq("parent_id", parent).order("created_at", { ascending: true }).limit(100);
    return ok({ posts: await hydratePosts(supabase, (data ?? []) as Row[]) });
  }
  // ?post=<uuid> (2026-12-26, an aviso): that post; for an answer, the post it answers + which one it was.
  const one = url.searchParams.get("post") ?? "";
  if (UUID.test(one)) {
    const read = (id: string) => supabase.from("comments").select(cols).eq("id", id).maybeSingle().then(r => (r.data ?? null) as Row | null);
    const row = await read(one);
    const top = row?.parent_id ? await read(row.parent_id) : row;
    return ok({ posts: top ? await hydratePosts(supabase, [top], true) : [], focus: row?.parent_id ? row.id : null });
  }
  if (!UUID.test(owner)) return bad("bad_owner");
  // The pinned post goes first on the first page; later pages skip it.
  const later = !!before && !Number.isNaN(Date.parse(before));
  let q = supabase.from("comments").select(cols).eq("profile_user_id", owner).is("parent_id", null);
  q = later ? q.eq("pinned", false).lt("created_at", before!) : q.order("pinned", { ascending: false });
  q = q.order("created_at", { ascending: false }).limit(WALL_PAGE + 1);
  const [{ data: rows }, { data: prof }, { data: reps }] = await Promise.all([
    q, supabase.from("profiles").select("comments_off").eq("user_id", owner).maybeSingle(),
    // Recursos (2026-11-28): the posts this card reposted show on its wall too, at the time they were reposted.
    supabase.rpc("post_reposts_of", { p_user: owner, p_before: later ? before : null, p_limit: WALL_PAGE + 1 }),
  ]);
  const own = (rows ?? []) as Row[];
  const reposted = ((reps ?? []) as Row[]).filter(r => r.repost_id && r.repost_at);
  const at = (r: Row) => r.repost_at ?? r.created_at;
  const pinned = !later ? own.filter(r => r.pinned) : [];
  const merged = [...own.filter(r => !pinned.includes(r)), ...reposted].sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0));
  const rest = WALL_PAGE - pinned.length;
  const page = [...pinned, ...merged.slice(0, rest)];
  return ok({ posts: await hydratePosts(supabase, page), more: merged.length > rest, off: !!prof?.comments_off });
}
