import type { SupabaseClient } from "@supabase/supabase-js";
import { wallAuthors, unknownAuthor } from "@/lib/wallAuthors";
import { TITLES_ON, type WallPost, type PostStyle, type PostAttach } from "@/lib/wall";

export type PostRow = { id: string; profile_user_id: string; author_user_id: string; parent_id: string | null; body: string; style: PostStyle | null; created_at: string; pinned?: boolean;
  /** Post con título: `body` is then only how it starts, and `read_min` what the whole takes to read. */
  title?: string | null; read_min?: number | null;
  /** Recursos (2026-11-28): the row is on a wall because its owner reposted it. */
  repost_id?: string; repost_at?: string };
type Row = PostRow;

const COLS = "id, profile_user_id, author_user_id, parent_id, style, created_at, pinned";
/** What a list asks of each post: of a titled one, only how its text starts (`body_short`, a computed column; for the rest it is the body). */
export const postCols = (titles: boolean) => (titles ? `${COLS}, title, body:body_short, read_min` : `${COLS}, body`);
export const POST_COLS: string = postCols(TITLES_ON);

/** Rows → posts with author, counters and "did I like it" (shared by /api/feed). */
export async function hydratePosts(supabase: SupabaseClient, rows: Row[], withWallHandle = false): Promise<WallPost[]> {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id);
  const tops = [...new Set(rows.filter(r => !r.parent_id).map(r => r.id))];
  // 2026-11-30: everything independent is asked at once (the attachments used to wait for the rest).
  const [authors, { data: stats }, { data: rstats }, { data: ar }] = await Promise.all([
    wallAuthors(supabase, [...rows.map(r => r.author_user_id), ...(withWallHandle || rows.some(r => r.repost_id) ? rows.map(r => r.profile_user_id) : [])]),
    supabase.rpc("post_stats", { ids: [...new Set(ids)] }),
    tops.length ? supabase.rpc("post_repost_stats", { ids: tops }) : Promise.resolve({ data: [] }),
    tops.length ? supabase.from("comments").select("id, attach").in("id", tops).not("attach", "is", null) : Promise.resolve({ data: [] }),
  ]);
  // Fragments (2026-11-28): read here for every caller (walls, reposts, feed),
  // and shown only while the owner still has them on the card.
  const att = new Map<string, PostAttach>();
  if (tops.length) {
    const list = ((ar ?? []) as { id: string; attach: { o?: string; k?: string; s?: string } | null }[])
      .filter(r => r.attach && typeof r.attach.o === "string" && typeof r.attach.k === "string" && typeof r.attach.s === "string");
    if (list.length) {
      const [{ data: ok }, owners] = await Promise.all([
        supabase.rpc("attach_ok", { p_owners: list.map(r => r.attach!.o), p_keys: list.map(r => r.attach!.k), p_srcs: list.map(r => r.attach!.s) }),
        wallAuthors(supabase, list.map(r => r.attach!.o!)),
      ]);
      const good = new Set(((ok ?? []) as { i: number; ok: boolean }[]).filter(x => x.ok).map(x => x.i - 1));
      list.forEach((r, i) => {
        const a = r.attach!;
        att.set(r.id, { ownerId: a.o!, key: a.k!, src: a.s!, ownerHandle: owners.get(a.o!)?.handle, kind: a.k!.startsWith("st:") ? "sticker" : "image", ...(good.has(i) ? {} : { gone: true }) });
      });
    }
  }
  const st = new Map(((stats as { id: string; likes: number; replies: number; liked: boolean }[]) ?? []).map(s => [s.id, s]));
  const rs = new Map(((rstats as { id: string; reposts: number; reposted: boolean }[]) ?? []).map(s => [s.id, s]));
  return rows.map(r => {
    const s = st.get(r.id);
    return {
      id: r.id, wallOwner: r.profile_user_id, parentId: r.parent_id, body: r.body, style: r.style, createdAt: r.created_at, pinned: !!r.pinned,
      ...(typeof r.title === "string" ? { title: r.title, ...(r.read_min ? { readMin: r.read_min } : {}) } : {}),
      author: authors.get(r.author_user_id) ?? unknownAuthor(r.author_user_id),
      wallHandle: withWallHandle || r.repost_id ? authors.get(r.profile_user_id)?.handle : undefined,
      likes: Number(s?.likes ?? 0), replies: Number(s?.replies ?? 0), liked: !!s?.liked,
      ...(r.parent_id ? {} : { reposts: Number(rs.get(r.id)?.reposts ?? 0), reposted: !!rs.get(r.id)?.reposted }),
      ...(r.repost_id && r.repost_at ? { repost: { id: r.repost_id, at: r.repost_at } } : {}),
      ...(att.has(r.id) ? { attach: att.get(r.id) } : {}),
    };
  });
}

