import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { unstable_cache } from "next/cache";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import CanvasBoard from "@/components/canvas/CanvasBoard";
import { fitRoomToCard } from "@/lib/mobileFit";
import { publicStateOf } from "@/lib/publishedState";
import { dropOutsideRoom } from "@/lib/roomBounds";
import { isMobileUserAgent } from "@/lib/deviceGate";
import { phonePictures } from "@/lib/thumbImages";
import { collectStoragePaths } from "@/lib/storage/extractAssetPaths";
import type { CanvasState } from "@/types";
import type { Metadata } from "next";

const RESERVED = new Set(["login", "dashboard", "space", "auth", "api", "admin", "settings"]);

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

export async function generateMetadata(
  { params }: { params: Promise<{ handle: string }> }
): Promise<Metadata> {
  const { handle } = await params;
  if (RESERVED.has(handle)) return { title: "myLand" };
  // (It used to ask for a "photo" column that doesn't exist: the query failed
  // and every shared link said just "myLand".)
  const data = (await loadProfile(handle).catch(() => null))?.profile;
  if (!data) return { title: "myLand" };
  // The shared link's preview: the card itself is the image
  // (opengraph-image.tsx, a Next file convention).
  const name = (data.display_name as string | null)?.trim();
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

  const supabase = await createClient();

  // Who is looking: read from the session cookie the browser already sent (no round trip to the auth server on every
  // visit). It only decides the owner's own visits and the favorite button; nothing private depends on it.
  const { data: { session } } = await supabase.auth.getSession();
  const viewer = session?.user ?? null;

  const loaded = await loadProfile(handle);
  const profile = loaded?.profile;

  // Profile missing, setup not complete, or temp handle — not publicly accessible
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (!profile || (profile as any).onboarding_completed === false || handle.startsWith("temp_")) {
    notFound();
  }

  // Detect mobile via UA header — no flash, server-side
  const isMobileUA = isMobileUserAgent((await headers()).get("user-agent"));

  if (!loaded?.data) notFound();
  const canvas = { data: loaded.data as CanvasState };

  // Track view — fire-and-forget, don't block render
  if (!viewer || viewer.id !== profile.user_id) {
    supabase.from("profile_views").insert({
      profile_user_id: profile.user_id,
      viewer_user_id:  viewer?.id ?? null,
      device_type:     isMobileUA ? "mobile" : "desktop",
    }).then(({ error }) => {
      if (error) console.error("[analytics] profile_views insert failed:", error.message, error.code);
    });
  }

  // Visitors see the last PUBLISHED snapshot, never the working copy
  // (publishedState.ts; rows never published since show their data).
  // The room is one screen (roomBounds.ts): the old scroll's leftovers are not drawn.
  const room = dropOutsideRoom(withLists(publicStateOf(canvas.data)));
  // Music players are out of the app (2026-10-27): only the room's own music.
  const state = { ...room, musicCards: [] };
  // Phones: the same renderer as desktop, the card alone (mobileFit.ts).
  const fit = isMobileUA ? fitRoomToCard(state) : null;
  // 2026-11-29: which of its pictures already have their stored copies (served straight from Supabase).
  const ready = new Set(loaded.ready);

  return (
    <CanvasBoard
      canEdit={false}
      viewerLoggedIn={!isMobileUA && !!viewer && viewer.id !== profile.user_id}
      userHandle={profile.handle}
      initialState={fit ? phonePictures(fit.state, process.env.NEXT_PUBLIC_SUPABASE_URL || "", ready) : state}
      ownerUserId={profile.user_id}
      mobileFit={fit ?? undefined}
    />
  );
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

