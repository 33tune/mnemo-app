"use client";
/**
 * Insignias e Invitar en el navegador (2026-12-29): mis números, quién me invitó y mi link. Todo directo con Supabase (nada pasa por
 * Vercel). Si la base todavía no tiene las funciones, `stats` queda en null y nada de esto se muestra.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMyPremium, useMyPro } from "@/lib/pro";
import { wallAuthors } from "@/lib/wallAuthors";
import { timeAgo } from "@/lib/comments";
import { BADGES_ON, statsOf, type BadgeStats } from "@/lib/badges";
import { cleanInvite, inviteCode, type InviteLook } from "@/lib/invite";
import { invitePageOf } from "@/lib/inviteData";

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

/** La marca de este navegador: un número al azar (nada del aparato). Dice si dos cuentas salieron del mismo lugar. */
export function deviceMark(): string {
  const old = get("ml_dev") ?? (typeof document === "undefined" ? undefined : /(?:^|; )ml_dev=([a-z0-9]{32})/.exec(document.cookie)?.[1]);
  const id = old && /^[a-z0-9]{32}$/.test(old) ? old : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  put("ml_dev", id);
  // También en una cookie: borrar una de las dos no alcanza para ser «otro».
  try { document.cookie = `ml_dev=${id}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`; } catch { /* sin cookies */ }
  return id;
}
/** El tipo de aparato, solo para que un admin vea «diez iguales el mismo día». */
const deviceKind = () => [navigator.userAgent, screen.width, screen.height, devicePixelRatio, navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone].join("|").slice(0, 400);

// ── Quién me invitó ──
const INVITED = "ml_invited_by", WEEK = 7 * 86_400_000;
/** Al abrir un link de visita o escribir un código: queda anotado hasta que se crea la cuenta. */
export const rememberInvite = (code: string | null) => put(INVITED, code ? JSON.stringify({ code, at: Date.now() }) : null);
export function rememberedInvite(now = Date.now()): string | null {
  try {
    const r = JSON.parse(get(INVITED) ?? "null") as { code?: unknown; at?: unknown } | null;
    return r && typeof r.code === "string" && typeof r.at === "number" && now - r.at < WEEK ? inviteCode(r.code) : null;
  } catch { return null; }
}
/** En la primera entrada de la cuenta (mail o Google): la base decide si vale. */
export async function claimInvite(): Promise<void> {
  const code = BADGES_ON ? rememberedInvite() : null;
  if (!code) return;
  const { error } = await createClient().rpc("invite_claim", { p_code: code, p_dev: deviceMark(), p_kind: deviceKind() });
  if (!error) rememberInvite(null); // con un error de red, la próxima
}
/** De quién es un código, mientras se escribe en el registro. */
export function useInviter(text: string): { who: { handle: string; photo: string | null } | null; bad: boolean } {
  const [got, setGot] = useState<{ code: string; who: { handle: string; photo: string | null } | null } | null>(null);
  const code = inviteCode(text);
  useEffect(() => {
    if (!code) return;
    let on = true;
    const t = window.setTimeout(async () => {
      const sb = createClient(), { data, error } = await sb.rpc("invite_page", { p_code: code });
      if (!on || error) return; // sin respuesta no se dice «no existe»
      const page = invitePageOf(data);
      const photo = page ? (await wallAuthors(sb, [page.id]).catch(() => null))?.get(page.id)?.photo ?? null : null;
      if (on) setGot({ code, who: page && { handle: page.handle, photo } });
    }, 350);
    return () => { on = false; window.clearTimeout(t); };
  }, [code]);
  const now = got && got.code === code ? got : null;
  return { who: now?.who ?? null, bad: (!!now && !now.who) || (!!text.trim() && !code && text.trim().length > 2) };
}

// ── Mis insignias ──
let last: { uid: string; at: number; raw: unknown } | null = null;
/** Mis números (una lectura por visita; `reload` después de algo que los cambia). null = todavía no, o la base no las tiene. */
export function useMyBadges(uid: string | undefined): { stats: BadgeStats | null; reload: () => void } {
  const [raw, setRaw] = useState<unknown>(null), pro = useMyPro(), premium = useMyPremium();
  const load = useCallback((fresh: boolean) => {
    if (!uid || !BADGES_ON) return;
    if (!fresh && last?.uid === uid && Date.now() - last.at < 180_000) { setRaw(last.raw); return; }
    createClient().rpc("my_badges", { p_dev: deviceMark() }).then(({ data, error }) => { if (!error && data) { last = { uid, at: Date.now(), raw: data }; setRaw(data); } }, () => {});
  }, [uid]);
  useEffect(() => load(false), [load]);
  const plans = pro !== undefined && premium !== undefined, tier = pro?.tier, serial = pro?.serial ?? null;
  const stats = useMemo(() => (raw && plans ? statsOf(raw, { premium: !!premium, pro: !!tier, founder: tier === "founder" ? serial ?? 0 : null }) : null), [raw, plans, premium, tier, serial]);
  return { stats, reload: useCallback(() => load(true), [load]) };
}
export const joinDiscordBadge = () => createClient().rpc("badge_discord").then(() => {}, () => {});

// ── Mi link ──
const ago = (at: string) => { const t = timeAgo(at); return /^\d/.test(t) ? `hace ${t}` : t; };
export interface Invited { handle: string; photo: string | null; when: string; state: "ok" | "wait" | "no" }
export function useMyInvites(open: boolean) {
  const [d, setD] = useState<{ look: InviteLook; people: Invited[]; count: number; saved: boolean } | null>(null);
  useEffect(() => {
    if (!open) return;
    let on = true;
    (async () => {
      const sb = createClient(), { data } = await sb.rpc("my_invites", { p_dev: deviceMark() });
      const r = (data ?? {}) as { look?: unknown; count?: number; people?: { id: string; at: string; state: Invited["state"] }[] };
      const rows = r.people ?? [], who = rows.length ? await wallAuthors(sb, rows.map(p => p.id)).catch(() => null) : null;
      if (on) setD({ look: cleanInvite(r.look, true), count: r.count ?? 0, saved: !!r.look, people: rows.map(p => { const a = who?.get(p.id); return { handle: a?.handle || "sin nombre", photo: a?.photo ?? null, when: ago(p.at), state: p.state }; }) });
    })().catch(() => {});
    return () => { on = false; };
  }, [open]);
  const look = d?.look, saved = d?.saved;
  // Se guarda solo, al dejar de tocar.
  useEffect(() => {
    if (!look || saved !== false) return;
    const t = window.setTimeout(() => createClient().rpc("invite_look_set", { p_msg: look.msg, p_bg: look.bg, p_sticker: look.sticker })
      .then(({ error }) => { if (!error) setD(x => (x && x.look === look ? { ...x, saved: true } : x)); }, () => {}), 700);
    return () => window.clearTimeout(t);
  }, [look, saved]);
  return { data: d, setLook: useCallback((l: InviteLook) => setD(x => (x ? { ...x, look: l, saved: false } : x)), []) };
}

// ── La ventana «Ganaste una insignia» ──
const SEEN = (uid: string) => `ml_badges_seen:${uid}`;
/** Los dibujos que no había visto en este navegador. `first` = nunca vio ninguno (las que ya tenía cuando esto salió). */
export function newArts(uid: string, arts: readonly string[]): { arts: string[]; first: boolean } {
  const raw = get(SEEN(uid));
  let seen: string[] = [];
  try { seen = JSON.parse(raw ?? "[]") as string[]; } catch { /* roto: como si no hubiera */ }
  return { arts: arts.filter(a => !seen.includes(a)), first: raw === null };
}
export const seeArts = (uid: string, arts: readonly string[]) => {
  let seen: string[] = [];
  try { seen = JSON.parse(get(SEEN(uid)) ?? "[]") as string[]; } catch { /* se pisa */ }
  put(SEEN(uid), JSON.stringify([...new Set([...seen, ...arts])]));
};
