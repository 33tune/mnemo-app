import { roomBgOf, type RoomBg } from "./roomBack";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicStateOf } from "@/lib/publishedState";
import { ogCardOf } from "@/lib/ogCard";
import type { CanvasState, ProfileCardData } from "@/types";
import type { PostAuthor } from "@/lib/wall";
import { proOf } from "@/lib/proCore";
import { avatarSrc } from "@/lib/thumbImages";
import { BADGES_ON, feedArts, frameOf } from "@/lib/badges";

// 2026-12-11 (Supabase: author_rooms was ~110k calls a day): in the browser, each author is remembered for 3 minutes,
// so the Feed, walls, replies and rooms opened one after another do not ask again for the same people.
const CACHE_MS = 180_000;
const cache = new Map<string, { at: number; a: PostAuthor }>();

/** @, name, card photo and colors of each user (from the PUBLISHED card). */
export async function wallAuthors(supabase: SupabaseClient, ids: string[]): Promise<Map<string, PostAuthor>> {
  const out = new Map<string, PostAuthor>();
  const browser = typeof window !== "undefined";
  const now = Date.now();
  const uniq = [...new Set(ids.filter(Boolean))].filter(id => {
    const hit = browser ? cache.get(id) : undefined;
    if (hit && now - hit.at < CACHE_MS) { out.set(id, hit.a); return false; }
    return true;
  });
  if (!uniq.length) return out;
  // 2026-11-30: author_rooms = only the published card list + room color / wallpaper of each one (same RLS as reading
  // the tables), not the whole room: the browser can ask it directly.
  type Row = { user_id: string; handle: string | null; display_name: string | null; room: unknown; pro?: unknown; premium?: boolean; badges?: string[] | null };
  const rows: Row[] = [];
  for (let i = 0; i < uniq.length; i += 300) {
    const { data } = await supabase.rpc("author_rooms", { p_ids: uniq.slice(i, i + 300) });
    rows.push(...((data ?? []) as Row[]));
  }
  for (const p of rows) {
    const handle = (p.handle as string | null) ?? "";
    const data = p.room;
    const state = data ? publicStateOf(data as CanvasState) : null;
    const og = state ? ogCardOf(state, handle) : null;
    const card = state ? ((state.profiles ?? []).find(c => c.isPublic) ?? (state.profiles ?? [])[0]) as ProfileCardData | undefined : undefined;
    const photo = typeof card?.photo === "string" && /^https?:\/\//.test(card.photo) ? card.photo : null;
    const a: PostAuthor = {
      id: p.user_id as string,
      handle: handle.startsWith("temp_") ? "" : handle,
      name: (og?.name || handle).slice(0, 60),
      photo: avatarSrc(photo), pfpRadius: og?.pfpRadius ?? "50%", bg: og?.bg ?? "#17151c", nameColor: og?.nameColor ?? "#f6f3f8",
      ...pro(p.pro, card),
      ...(p.premium ? { premium: true } : {}),
    };
    // Insignias (2026-12-29): lo que eligió, solo si la base dice que las tiene. Sin la columna (base sin migrar), como siempre.
    const fire = BADGES_ON ? frameOf(card?.badges, p.badges) : undefined;
    if (fire) a.fire = fire;
    if (BADGES_ON && p.badges !== undefined) a.badges = feedArts(card?.badges, p.badges, { premium: a.premium, pro: !!a.pro, founder: a.pro?.tier === "founder", serial: a.pro?.serial });
    out.set(a.id, a);
    if (browser) cache.set(a.id, { at: now, a });
  }
  return out;
}
/** Someone's published card and who they are, for their wall in big (3 min). Null = there is no such card. */
const cards = new Map<string, { at: number; got: Promise<WallCard | null> }>();
export interface WallCard { author: PostAuthor; card: ProfileCardData | null; room: RoomBg | null }
export function wallCard(supabase: SupabaseClient, id: string): Promise<WallCard | null> {
  const hit = cards.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.got;
  const got = Promise.all([wallAuthors(supabase, [id]), supabase.rpc("author_rooms", { p_ids: [id] })]).then(([m, { data, error }]) => {
    const author = m.get(id), room = (data as { room: unknown }[] | null)?.[0]?.room;
    if (error || !author) { cards.delete(id); return null; }
    const state = room ? publicStateOf(room as CanvasState) : null, list = state?.profiles ?? [];
    return { author, card: ((list.find(c => c.isPublic) ?? list[0]) as ProfileCardData | undefined) ?? null, room: roomBgOf(state) };
  }, () => { cards.delete(id); return null; });
  cards.set(id, { at: Date.now(), got });
  return got;
}
/** Pro (2026-11-30): tier + choices, and the card's name look for Founders. */
function pro(raw: unknown, card: ProfileCardData | undefined): Pick<PostAuthor, "pro" | "nameStyle"> {
  const info = proOf(raw);
  if (!info) return {};
  const g = card?.effects?.textRoles?.name?.gradient;
  const colors = Array.isArray(g?.colors) ? g!.colors.filter(c => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 4) : undefined;
  const color = typeof card?.nameColor === "string" && /^#[0-9a-fA-F]{6}$/.test(card.nameColor) ? card.nameColor : undefined;
  const font = typeof card?.nameFont === "string" && /^[A-Za-z0-9 ]{1,40}$/.test(card.nameFont) ? card.nameFont : undefined;
  return { pro: info, nameStyle: { font, colors: colors && colors.length >= 2 ? colors : undefined, color } };
}
export const unknownAuthor = (id: string): PostAuthor => ({ id, handle: "", name: "", photo: null, pfpRadius: "50%", bg: "#17151c", nameColor: "#f6f3f8" });
