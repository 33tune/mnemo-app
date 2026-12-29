/** Lo que ve cualquiera de un perfil: /[handle] y la página de visita (/visita/[handle]). */
import { unstable_cache } from "next/cache";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import { publicStateOf } from "@/lib/publishedState";
import { dropOutsideRoom } from "@/lib/roomBounds";
import { collectStoragePaths } from "@/lib/storage/extractAssetPaths";
import { fireLevel, realArts } from "@/lib/badges";
import type { CanvasState } from "@/types";

export type ProfileRow = { user_id: string; handle: string; display_name: string | null; onboarding_completed: boolean | null };
export interface PublicRoom { profile: ProfileRow; data: unknown; ready: string[]; /** Las insignias que de verdad tiene, en el orden en que las eligió. */ arts?: string[]; /** Su nivel de Invitados (la luz del borde). */ fire?: number }
type Loaded = PublicRoom | null;

// 2026-11-30 (Vercel's bill): what a profile shows is the same for every visitor, so it is read once a minute and
// shared (Next's data cache), with the public key: no session, no per-visit queries. A change of the owner reaches
// visitors within a minute (the owner sees it at once in the editor). Banned / hidden = RLS, as before.
export const loadProfile = unstable_cache(async (handle: string): Promise<Loaded> => {
  const sb = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile, error } = await sb.from("profiles").select("user_id, handle, display_name, onboarding_completed").eq("handle", handle).maybeSingle();
  if (error) throw new Error(error.message); // a failed read is never cached as "no such profile"
  if (!profile) return null;
  const { data: canvas, error: e2 } = await sb.from("canvases").select("data").eq("user_id", profile.user_id).eq("type", "space")
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (e2) throw new Error(e2.message);
  if (!canvas) return { profile: profile as ProfileRow, data: null, ready: [] };
  // Which of its pictures already have their stored copies (the phone view and, for small pictures, the computer).
  const state = dropOutsideRoom(withLists(publicStateOf(canvas.data)));
  const names = [...collectStoragePaths({ ...state, musicCards: [] })]
    .filter(n => n.startsWith("canvas-assets/")).map(n => n.slice("canvas-assets/".length));
  let ready: string[] = [];
  if (names.length) {
    const { data: rd } = await sb.rpc("thumbs_ready", { p_names: names.slice(0, 400) });
    ready = (rd ?? []) as string[];
  }
  // Insignias (2026-12-29): lo guardado en la card nunca decide qué se ganó; lo dice la base. Solo se pregunta si eligió alguna.
  const look = state.profiles.find(c => c.isPublic)?.badges, on = look?.on;
  let arts: string[] | undefined, fire = 0;
  if (on?.length || look?.light) {
    const { data: r } = await sb.rpc("author_rooms", { p_ids: [profile.user_id] }).select("badges, premium, pro").maybeSingle();
    const a = r as { badges?: string[] | null; premium?: boolean; pro?: { tier?: string } | null } | null;
    arts = realArts(on, a?.badges, { premium: a?.premium, pro: !!a?.pro, founder: a?.pro?.tier === "founder" });
    fire = fireLevel(a?.badges);
  }
  return { profile: profile as ProfileRow, data: canvas.data, ready, ...(arts ? { arts, fire } : {}) };
}, ["public-profile-v2"], { revalidate: 60 });

export const movedHandle = unstable_cache(async (handle: string): Promise<string | null> => {
  const sb = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await sb.rpc("handle_redirect", { h: handle });
  return typeof data === "string" && data ? data : null;
}, ["moved-handle-v1"], { revalidate: 60 });

/** La sala publicada, como se dibuja. Music players are out of the app (2026-10-27): only the room's own music. */
export function shownRoom(l: PublicRoom): CanvasState {
  const room = dropOutsideRoom(withLists(publicStateOf(l.data as CanvasState)));
  return { ...room, musicCards: [], profiles: room.profiles.map(c => (c.badges ? { ...c, badges: { ...c.badges, arts: l.arts ?? [], fire: l.fire ?? 0 } } : c)) };
}

/** Rows saved before a list existed lack it; the crop reads every list. */
function withLists(s: CanvasState): CanvasState {
  return {
    ...s,
    cards: s.cards ?? [], images: s.images ?? [], texts: s.texts ?? [], galleries: s.galleries ?? [],
    profiles: s.profiles ?? [], medias: s.medias ?? [], guestbooks: s.guestbooks ?? [],
    socialCards: s.socialCards ?? [], musicCards: s.musicCards ?? [], linksCards: s.linksCards ?? [],
    statsCards: s.statsCards ?? [],
  };
}

