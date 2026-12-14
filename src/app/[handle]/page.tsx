import { notFound, redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import PublicProfileView from "@/components/canvas/PublicProfileView";
import { fitRoomToCard } from "@/lib/mobileFit";
import { publicStateOf } from "@/lib/publishedState";
import { dropOutsideRoom } from "@/lib/roomBounds";
import { collectStoragePaths } from "@/lib/storage/extractAssetPaths";
import type { CanvasState } from "@/types";
import type { Metadata } from "next";
import { normalizeHandleParam } from "@/lib/handles";
import { ogCardOf } from "@/lib/ogCard";

// Built once and kept a minute, then rebuilt on the next visit (ISR): Vercel's network serves it without running code.
export const revalidate = 60;
// No profile is built at deploy time; each one is built on its first visit and kept (an empty list enables that).
export const dynamicParams = true;
export function generateStaticParams() { return []; }

const RESERVED = new Set(["login", "dashboard", "space", "auth", "api", "admin", "settings", "app"]);

type ProfileRow = { user_id: string; handle: string; display_name: string | null; onboarding_completed: boolean | null };
type Loaded = { profile: ProfileRow; data: unknown; ready: string[] } | null;

// 2026-11-30 (Vercel's bill): what a profile shows is the same for every visitor, so it is read once a minute and
// shared (Next's data cache), with the public key: no session, no per-visit queries. A change of the owner reaches
// visitors within a minute (the owner sees it at once in the editor). Banned / hidden = RLS, as before.
const loadProfile = unstable_cache(async (handle: string): Promise<Loaded> => {
  const sb = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile, error } = await sb.from("profiles").select("user_id, handle, display_name, onboarding_completed").eq("handle", handle).maybeSingle();
  if (error) throw new Error(error.message); // a failed read is never cached as "no such profile"
  if (!profile) return null;
  const { data: canvas, error: e2 } = await sb.from("canvases").select("data").eq("user_id", profile.user_id).eq("type", "space")
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (e2) throw new Error(e2.message);
  if (!canvas) return { profile: profile as ProfileRow, data: null, ready: [] };
  // Which of its pictures already have their stored copies (the phone view uses them).
  const state = dropOutsideRoom(withLists(publicStateOf(canvas.data)));
  const names = [...collectStoragePaths(fitRoomToCard({ ...state, musicCards: [] }).state)]
    .filter(n => n.startsWith("canvas-assets/")).map(n => n.slice("canvas-assets/".length));
  let ready: string[] = [];
  if (names.length) {
    const { data: rd } = await sb.rpc("thumbs_ready", { p_names: names.slice(0, 400) });
    ready = (rd ?? []) as string[];
  }
  return { profile: profile as ProfileRow, data: canvas.data, ready };
}, ["public-profile-v1"], { revalidate: 60 });

const movedHandle = unstable_cache(async (handle: string): Promise<string | null> => {
  const sb = createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await sb.rpc("handle_redirect", { h: handle });
  return typeof data === "string" && data ? data : null;
}, ["moved-handle-v1"], { revalidate: 60 });

export async function generateMetadata(
  { params }: { params: Promise<{ handle: string }> }
): Promise<Metadata> {
  const { handle } = await params;
  if (RESERVED.has(handle)) return { title: "myLand" };
  // (It used to ask for a "photo" column that doesn't exist: the query failed
  // and every shared link said just "myLand".)
  const loaded = await loadProfile(handle).catch(() => null);
  const data = loaded?.profile;
  if (!data) return { title: "myLand" };
  // The shared link's preview: the card itself is the image
  // (opengraph-image.tsx, a Next file convention). The name is the one written on the card, never
  // profiles.display_name: for Google sign-ups that is the person's real Google name, which they can't see or change
  // in the app (2026-12-14, @maikygenerico; ~3.700 accounts).
  const name = (loaded?.data ? ogCardOf(publicStateOf(loaded.data as CanvasState), data.handle)?.name : "")?.trim();
  const title = name && name !== data.handle ? `${name} (@${data.handle}) · myLand` : `@${data.handle} · myLand`;
  const description = `Mira la tarjeta de @${data.handle} en myLand: myland.lol/${data.handle}`;
  return {
    title,
    description,
    alternates: { canonical: `/${data.handle}` },
    openGraph: { title, description, url: `/${data.handle}`, siteName: "myLand", type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PublicPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;

  if (RESERVED.has(handle)) notFound();
  // "/Nico", "/@nico", "/nico." → "/nico" (handles are always lowercase).
  const clean = normalizeHandleParam(handle);
  if (clean !== handle) {
    if (clean && !RESERVED.has(clean)) redirect(`/${clean}`);
    notFound();
  }

  // 2026-11-30 (Vercel's bill): the page is the same for every visitor and is built ahead (ISR, `revalidate` below):
  // no cookies, no User-Agent here. Phone / computer and "who is looking" are decided in the visitor's browser
  // (PublicProfileView), with the same functions as before.
  const loaded = await loadProfile(handle);
  const profile = loaded?.profile;
  // 2026-11-30: a changed @ keeps leading to its owner for 14 days (handle_holds).
  if (!profile) {
    const to = await movedHandle(handle);
    if (to) redirect(`/${to}`);
  }

  // Profile missing, setup not complete, or temp handle — not publicly accessible
  if (!profile || profile.onboarding_completed === false || handle.startsWith("temp_")) {
    notFound();
  }
  if (!loaded?.data) notFound();

  // Visitors see the last PUBLISHED snapshot, never the working copy
  // (publishedState.ts; rows never published since show their data).
  // The room is one screen (roomBounds.ts): the old scroll's leftovers are not drawn.
  const room = dropOutsideRoom(withLists(publicStateOf(loaded.data)));
  // Music players are out of the app (2026-10-27): only the room's own music.
  const state = { ...room, musicCards: [] };

  return <PublicProfileView state={state} ready={loaded.ready} handle={profile.handle} ownerUserId={profile.user_id} />;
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

