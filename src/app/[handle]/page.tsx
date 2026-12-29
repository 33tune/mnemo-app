import { notFound, redirect } from "next/navigation";
import PublicProfileView from "@/components/canvas/PublicProfileView";
import { publicStateOf } from "@/lib/publishedState";
import { loadProfile, movedHandle, shownRoom } from "@/server/publicProfile";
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
  return <PublicProfileView state={shownRoom(loaded)} ready={loaded.ready} handle={profile.handle} ownerUserId={profile.user_id} />;
}
