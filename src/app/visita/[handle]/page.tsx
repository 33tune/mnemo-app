import { cache } from "react";
import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { Metadata } from "next";
import VisitClient from "@/components/badges/VisitClient";
import { invitePageOf } from "@/lib/inviteData";
import { inviteCode } from "@/lib/invite";
import { loadProfile, shownRoom } from "@/server/publicProfile";

// Link de visita (2026-12-29): «@luna te invitó a su myLand». Igual para todos, guardada un minuto (como el perfil).
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() { return []; }

/** De quién es el link (también con su @ de antes) y cómo la personalizó. */
const loadInvite = unstable_cache(async (code: string) => {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("invite_page", { p_code: code });
  if (error) throw new Error(error.message); // un error nunca queda guardado como «no existe»
  return invitePageOf(data);
}, ["invite-page-v1"], { revalidate: 60 });

const load = cache(async (raw: string) => {
  let code: string | null = null;
  try { code = inviteCode(decodeURIComponent(raw)); } catch { /* link roto */ }
  const page = code ? await loadInvite(code) : null;
  const room = page ? await loadProfile(page.handle) : null;
  return page && room?.data && room.profile.onboarding_completed !== false ? { page, room } : null;
});

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const d = await load((await params).handle).catch(() => null);
  if (!d) return { title: "myLand", robots: { index: false } };
  const title = `@${d.page.handle} te invitó a su myLand`, description = d.page.look.msg || "Entra a ver su card y crea la tuya. Es gratis.";
  return { title, description, robots: { index: false }, openGraph: { title, description, url: `/visita/${d.page.handle}`, siteName: "myLand", type: "website" }, twitter: { card: "summary_large_image", title, description } };
}

export default async function VisitPage({ params }: { params: Promise<{ handle: string }> }) {
  const d = await load((await params).handle);
  if (!d) notFound();
  const state = shownRoom(d.room), card = state.profiles.find(c => c.isPublic) ?? state.profiles[0];
  if (!card) notFound();
  return <VisitClient page={d.page} card={card} wallpaper={state.wallpaper} bgColor={state.bgColor} />;
}
