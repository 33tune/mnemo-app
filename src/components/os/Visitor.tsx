"use client";
/**
 * MyLand OS (Etapa 5) — Perfil ajeno. Es la misma sala que su dueño edita, sin herramientas:
 * - Arriba, una barra flotante: volver a donde estabas · @usuario con tilde, insignia Pro y «En vivo» · ♥ · Compartir ·
 *   ⋯ (Copiar link, Compartir como historia, Escribir en su muro, Ver sus boards, Bloquear persona) · Siguiente card.
 *   Reemplaza la pastilla de marca (compu) y la de presencia (celular); el ♥ y Compartir de abajo a la derecha.
 * - Abajo, sin cuenta: «Haz tu myLand gratis» (Crear el mío · Entrar) y Explorar. Con cuenta va tu Dock (lo monta CanvasBoard).
 * «Está en la sala X · Entrar» sigue siendo la sala del dueño que flota en su perfil (ProfileRoom).
 */
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { proOf, type ProInfo } from "@/lib/proCore";
import { ProBadge } from "@/components/pro/ProBits";
import { BADGES_ON, feedArts, withPlate } from "@/lib/badges";
import { NameBadges } from "@/components/badges/BadgeIcon";
import { GoldName, founderNo } from "@/components/badges/StatusTag";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { premiumList } from "@/lib/pro";
import { PresenceLabel } from "@/components/presence/Presence";
import { HeartPill } from "@/components/canvas/StatsRow";
import { unblockUser, useBlocks } from "@/lib/blocks";
import { BlockDialog } from "./BlockDialog";
import { useEscLayer } from "@/ui/os/osLayers";
import { useMe, useUnreadActivity } from "@/hooks/useWall";
import { DeskDock } from "./DeskDock";
import { PhoneDock } from "./PhoneDock";
import { loadExplore } from "@/lib/exploreMemory";
import { loginHref, nextCardHandle, signupHref, visitorDockAction } from "@/lib/visitor";
import { copyMyLink } from "./HomeActions";
import { shellToast } from "./ShellToast";

function useOwnerMarks(ownerId?: string) {
  const [verified, setVerified] = useState(false);
  const [pro, setPro] = useState<ProInfo | null>(null);
  /** Su número, si compró Fundador (2026-12-29). */
  const [no, setNo] = useState<number | null>(null);
  useEffect(() => {
    if (!ownerId) return;
    let alive = true;
    const sb = createClient();
    // 2026-12-10: the badge next to the @ is Premium's (free verification no longer shows).
    void premiumList().then(s => { if (alive) setVerified(s.has(ownerId)); });
    sb.from("pro_members").select("tier, serial, prefs, until").eq("user_id", ownerId).maybeSingle()
      .then(({ data }) => {
        const until = (data as { until?: string | null } | null)?.until;
        if (alive) setPro(data && (!until || Date.parse(until) > Date.now()) ? proOf(data) : null);
      }, () => {});
    if (BADGES_ON) sb.from("founders").select("serial").eq("user_id", ownerId).maybeSingle().then(({ data }) => { if (alive) setNo((data as { serial?: number } | null)?.serial ?? null); }, () => {});
    return () => { alive = false; };
  }, [ownerId]);
  return { verified, pro, no };
}

const Chevron = ({ d = "m15 18-6-6 6-6" }: { d?: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export function VisitorBar({ handle, ownerId, viewerId, phone, badges, onShare, onWall }: {
  handle: string;
  /** Las que eligió en su card (`card.badges`; los dibujos ya vienen de la base). */
  badges?: { on: string[]; arts?: string[] };
  ownerId?: string;
  /** null = signed out; undefined = still loading. */
  viewerId: string | null | undefined;
  phone: boolean;
  onShare?: () => void;
  onWall: (tab: "wall" | "resources") => void;
}) {
  const router = useRouter();
  const h = handle.replace(/^@/, "");
  const { verified, pro, no } = useOwnerMarks(ownerId);
  // Insignias (2026-12-29): las mismas 3 que en el Feed; quien no eligió ninguna y tiene un plan, la de su plan.
  const marks = !BADGES_ON ? null : badges ? withPlate(badges.arts ?? [], no ?? pro?.serial).slice(0, 3) : pro?.prefs.badgeHidden && !no ? [] : feedArts(undefined, no ? [`fd:${no}`] : [], { premium: verified, pro: !!pro, founder: pro?.tier === "founder", serial: pro?.serial });
  const gold = founderNo(marks);
  const [menu, setMenu] = useState(false);
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => { setNext(nextCardHandle(loadExplore<{ handle?: string }>()?.items, h)); }, [h]);
  const back = () => {
    let sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch { /* no referrer */ }
    if (sameSite && window.history.length > 1) router.back();
    else router.push(viewerId ? "/dashboard" : "/");
  };
  const isBlocked = useBlocks().has(ownerId ?? "");
  const [ask, setAsk] = useState(false);
  const canBlock = !!viewerId && !!ownerId && viewerId !== ownerId;
  const items: { label: string; run: () => void; hide?: boolean }[] = [
    { label: "Copiar link", run: () => { void copyMyLink(h); } },
    { label: "Compartir como historia", run: () => onShare?.(), hide: !onShare },
    { label: "Escribir en su muro", run: () => onWall("wall") },
    { label: "Ver sus boards", run: () => onWall("resources") },
    { label: isBlocked ? "Quitar bloqueo" : "Bloquear persona", hide: !canBlock, run: () => {
      if (!isBlocked) { setAsk(true); return; }
      void unblockUser(ownerId!).then(ok => shellToast(ok ? "Bloqueo quitado" : "No se pudo. Prueba de nuevo."));
    } },
  ];
  return (
    <div data-mnemo-ui="" data-export-skip="" className={`ml-vbar ${phone ? "ml-vbar--phone" : ""}`} onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
      {ask && ownerId && <BlockDialog id={ownerId} handle={h} onClose={() => setAsk(false)} />}
      <button type="button" className="ml-vbar__btn" onClick={back} aria-label="Volver" title="Volver"><Chevron /></button>
      {!phone && <img src="/logo.webp" alt="" width={28} height={28} draggable={false} className="ml-vbar__logo" />}
      <span className="ml-vbar__who">
        <span data-no-i18n="" className="ml-vbar__handle">{gold ? <GoldName no={gold}>@{h}</GoldName> : `@${h}`}</span>
        {marks ? <NameBadges arts={marks} size={phone ? 14 : 16} down /> : <>
          {verified && !pro && <PremiumBadge size={15} />}
          <ProBadge pro={pro} size={18} serial={!phone} />
        </>}
        {!phone && ownerId && <span className="ml-vbar__presence"><PresenceLabel userId={ownerId} /></span>}
      </span>
      <span className="ml-vbar__acts">
        <HeartPill ownerUserId={ownerId} />
        {onShare && !phone && (
          <button type="button" className="ml-vbar__btn" onClick={onShare} aria-label="Compartir esta card como historia" title="Compartir">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" /></svg>
          </button>
        )}
        <span style={{ position: "relative" }}>
          <button type="button" className="ml-vbar__btn" onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label={`Más de @${h}`} title="Más">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
          </button>
          {menu && <VisitorMenu items={items.filter(i => !i.hide)} onClose={() => setMenu(false)} />}
        </span>
        {next && (
          <a className="ml-vbar__next" href={`/${next}`} aria-label={`Siguiente card: @${next}`} title={`Siguiente: @${next}`}>
            {!phone && "Siguiente card"}<Chevron d="m9 18 6-6-6-6" />
          </a>
        )}
      </span>
    </div>
  );
}

function VisitorMenu({ items, onClose }: { items: { label: string; run: () => void }[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEscLayer(true, () => { onClose(); return true; });
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    window.addEventListener("pointerdown", out, true);
    return () => window.removeEventListener("pointerdown", out, true);
  }, [onClose]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const list = [...(ref.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
  };
  return (
    <div ref={ref} role="menu" className="ml-vmenu" onKeyDown={key}>
      {items.map(it => <button key={it.label} type="button" role="menuitem" onClick={() => { onClose(); it.run(); }}>{it.label}</button>)}
    </div>
  );
}

/** Signed out, at the bottom: make your own (and Explorar). */
export function VisitorCta({ path, explore }: { path: string; explore?: React.ReactNode }) {
  return (
    <div data-mnemo-ui="" data-export-skip="" className="ml-vcta" onMouseDown={e => e.stopPropagation()}>
      <img src="/logo.webp" alt="" width={30} height={30} draggable={false} />
      <span className="ml-vcta__txt">Haz tu myLand gratis</span>
      {explore}
      <a className="ml-vcta__btn ml-vcta__btn--main" href={signupHref()}>Crear el mío</a>
      <a className="ml-vcta__btn" href={loginHref(path)}>Entrar</a>
    </div>
  );
}

/** Signed in: YOUR Dock on their profile (Inicio takes you back to your room). Feed / Explorar open right here. */
export function VisitorDock({ phone, mac, feedOpen, exploreOpen, onFeed, onExplore }: {
  phone: boolean; mac: boolean; feedOpen: boolean; exploreOpen: boolean;
  onFeed: () => void; onExplore: () => void;
}) {
  const me = useMe();
  const unread = useUnreadActivity(!!me);
  const run = (id: string) => {
    const a = visitorDockAction(id);
    if ("panel" in a) (a.panel === "feed" ? onFeed : onExplore)();
    else window.location.href = a.href;
  };
  if (!me) return null;
  if (phone) {
    return (
      <PhoneDock active={feedOpen || exploreOpen ? "social" : null} onGo={id => run(id)} unread={unread} avatarUrl={me.photo}
        quick={{
          social: [
            { label: "Feed", run: () => run("feed") },
            { label: "Explorar", run: () => run("explorar") },
            { label: "Avisos", badge: unread, run: () => run("avisos") },
          ],
          vos: [
            { label: "Escribir en mi muro", run: () => run("muro") },
            { label: "Copiar mi link", run: () => { void copyMyLink(me.handle); } },
            { label: "Ver mi sala", run: () => run("inicio") },
          ],
        }} />
    );
  }
  return (
    <DeskDock unread={unread} widgets={false} mac={mac} onRun={run}
      open={{ social: feedOpen || exploreOpen, feed: feedOpen, explorar: exploreOpen }} />
  );
}
