"use client";
/**
 * MyLand OS (Etapa 4a) — Social en la compu: UNA ventana con tres vistas — Feed (predeterminada) · Explorar · Salas —
 * que reemplaza los tres paneles sueltos. Barra de título: segmentado del mismo ancho, campana de Avisos y cierre.
 * Pestañas como las de un navegador (2026-12-28): Feed · Explorar · Mi muro y una por cada muro en el que entré (socialTabs.ts). Ocupa toda la
 * pantalla; el botón de achicar la vuelve ventana (se recuerda).
 * Las vistas quedan montadas una vez abiertas (conservan scroll y filtros).
 * (Descubrir salió del Feed el 2026-12-26: el Feed ocupa toda la ventana.)
 * Se mueve arrastrando la barra; Esc la cierra.
 * Puentes (Etapa 4b): si uno cambia de vista (una card del Feed), «‹ Feed» en la barra vuelve.
 * Avisos (Pocket OS, 2026-12-14): la campana los abre dentro de la ventana; elegir una vista los cierra.
 */
import { coverRoom } from "@/lib/roomSleep";
import React, { useEffect, useState } from "react";
import ExplorePanel from "@/components/explore/ExplorePanel";
import FeedPanel from "@/components/feed/FeedPanel";
import { useDragWindow } from "@/lib/useDragWindow";
import { SHELL_ICON, badgeText } from "./shellLogic";
import type { ExploreTab } from "@/lib/explore";
import { BridgeBack, useBridge, type SocialView } from "./PhoneSocial";
import { SocialNotices } from "./SocialNotices";
import { BigWall, type BigWallDemo, type WallFace } from "@/components/social/BigWall";
import { MINE, closeWallTab, showWall, useSocialTabs } from "@/lib/socialTabs";
import type { ProfileCardData } from "@/types";
import type { RoomBg } from "@/lib/roomBack";

/** Me, for «Mi muro»: my card as the editor has it, and how to change what my wall is. */
export interface SocialMe { id: string; card?: ProfileCardData; /** My room's background; unset = read it. */ room?: RoomBg | null }
const FULL_KEY = "ml_social_full";
const readFull = () => { try { return localStorage.getItem(FULL_KEY) !== "0"; } catch { return true; } };

export const DESK_SOCIAL_ID = "mnemo-social";
/** The window's width (it never covers more than the screen minus the margins). */
export const DESK_SOCIAL_W = 1060;

export function DeskSocial({ view, onView, unread, onNotices, top, bottom, right = 14, onClose, viewportW, exploreTab, notices = false, onNoticeResources, noticesDemo, noticesPost, landing, feedDemo, me, solo, visiting, wallDemo, dock }: {
  view: SocialView;
  onView: (v: SocialView) => void;
  unread: number;
  onNotices: () => void;
  top: number;
  bottom: number;
  right?: number;
  onClose: () => void;
  viewportW: number;
  /** /social/explorar?tab=… : the order Explorar opens with. */
  exploreTab?: ExploreTab;
  /** The Dock is on the page: full screen leaves it on top. */
  dock?: boolean;
  /** Avisos open (the bell). */
  notices?: boolean;
  /** An aviso about a fragment. */
  onNoticeResources?: () => void;
  /** /dev/os only. */
  noticesDemo?: import("@/lib/wall").ActivityItem[];
  noticesPost?: import("@/components/post/NoticePost").NoticeDemo;
  feedDemo?: import("@/components/feed/FeedPanel").FeedDemo;
  /** «Primero el Feed»: opened by the end of the card (FeedPanel). */
  landing?: boolean;
  me?: SocialMe | null;
  /** On somebody's profile without an account: only the wall they opened. */
  solo?: boolean;
  /** On somebody's profile: whose it is. */
  visiting?: string;
  wallDemo?: Record<string, BigWallDemo>;
}) {
  const [seen, setSeen] = useState<Record<SocialView, boolean>>({ feed: !solo && view === "feed", explorar: !solo && view === "explorar" });
  if (!solo && !seen[view]) setSeen(s => ({ ...s, [view]: true }));
  const drag = useDragWindow(true);
  // La búsqueda va en la barra de título (prototipo Etapa 6); escribir lleva a Explorar, que muestra los resultados.
  const [q, setQ] = useState("");
  const search = React.useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key?.toLowerCase() === "k") { e.preventDefault(); search.current?.focus(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const nav = useBridge(view, onView);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // A dialog over the window (a picture) closes first.
      if (document.querySelector("[role=dialog][aria-modal=true]")) return;
      onClose();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const [max, setMaxState] = useState(readFull);
  const setMax = (f: (m: boolean) => boolean) => setMaxState(m => { const n = f(m); try { localStorage.setItem(FULL_KEY, n ? "1" : "0"); } catch { /* it still changes */ } return n; });
  // Full screen, the Dock stays on top of it, clear and with a shadow behind (social-wall.css).
  const onDock = max && !!dock;
  useEffect(() => {
    if (!onDock) return;
    const el = document.documentElement;
    el.dataset.socialFull = "";
    return () => { delete el.dataset.socialFull; };
  }, [onDock]);
  // A pantalla completa tapa la sala entera: que no se siga dibujando detrás (roomSleep.ts).
  useEffect(() => (max ? coverRoom() : undefined), [max]);
  const { tabs, active } = useSocialTabs();
  const wall = notices || (active === MINE && !me) ? null : active;
  // Walls stay as they were left while their tab is open.
  const [been, setBeen] = useState<string[]>([]);
  if (wall && !been.includes(wall)) setBeen(b => [...b, wall]);
  const [faces, setFaces] = useState<Record<string, WallFace>>({});
  const go = (v: SocialView) => { showWall(null); nav.pick(v); };
  const goWall = (id: string) => { if (notices) onNotices(); showWall(id); };
  const shut = (id: string) => { setBeen(b => b.filter(x => x !== id)); if (solo && tabs.length < 2) onClose(); closeWallTab(id); };
  const onNow = notices ? "" : wall ?? view;
  const width = Math.max(320, Math.min(DESK_SOCIAL_W, viewportW - right - 14));
  const panelId = (v: SocialView) => `ml-dsocial-${v}`;
  const pane = (v: SocialView, node: React.ReactNode) => (
    <div id={panelId(v)} role="tabpanel" aria-label={v === "feed" ? "Feed" : "Explorar"} hidden={onNow !== v}
      className="ml-dsocial__pane" style={{ display: onNow === v ? undefined : "none" }}>
      {node}
    </div>
  );
  const wallPane = (id: string) => (
    <div key={id} id={`ml-dsocial-w-${id}`} role="tabpanel" hidden={onNow !== id} className="ml-dsocial__pane" style={{ display: onNow === id ? undefined : "none" }}>
      <BigWall id={id === MINE ? me!.id : id} card={id === MINE ? me!.card : undefined} room={id === MINE ? me!.room : undefined} newTab={!visiting}
        visiting={visiting && (id === MINE ? me!.id : id) === visiting ? onClose : undefined} demo={wallDemo?.[id]}
        onFace={f => setFaces(x => (x[id]?.bg === f.bg && x[id]?.ink === f.ink ? x : { ...x, [id]: f }))} />
    </div>
  );
  const tab = (id: string, label: React.ReactNode, on: () => void, close?: () => void, controls?: string) => {
    const f = faces[id] ?? (id === "feed" ? { bg: "#000000", ink: "#f5f5f7" } : undefined), sel = onNow === id;
    return (
      <span key={id} className="sct" data-on={sel || undefined} style={sel && f ? { ["--sct-bg" as string]: f.bg, color: f.ink } : undefined}>
        <button type="button" role="tab" aria-selected={sel} aria-controls={controls} onClick={on} onAuxClick={e => { if (e.button === 1) close?.(); }}>{label}</button>
        {close && <button type="button" className="sct__x" onClick={close} aria-label="Cerrar esta pestaña"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden><path d="M5 5l14 14M19 5 5 19" /></svg></button>}
      </span>
    );
  };
  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={DESK_SOCIAL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Social" className={`ml ml-dsocial${max ? " ml-dsocial--full" : ""}${onDock ? " ml-dsocial--dock" : ""}`}
      style={max ? undefined : { top, bottom, right, width, ...drag.style }}>
      <div className="ml-dsocial__head" {...(max ? null : drag.headProps)} onDoubleClick={e => { if (!(e.target as Element).closest("button,input,label")) setMax(m => !m); }}>
        <h2 className="ml-dsocial__title">Social</h2>
        {nav.back && !wall && <BridgeBack to={nav.back} onBack={nav.goBack} />}
        <div className="scts" role="tablist" aria-label="Social">
          {!solo && tab("feed", "Feed", () => go("feed"), undefined, panelId("feed"))}
          {!solo && tab("explorar", "Explorar", () => go("explorar"), undefined, panelId("explorar"))}
          {!solo && me && tab(MINE, "Mi muro", () => goWall(MINE), undefined, `ml-dsocial-w-${MINE}`)}
          {!solo && tabs.length > 0 && <i className="scts__sep" aria-hidden />}
          {tabs.map(t => tab(t.id, <>{t.photo ? <img src={t.photo} alt="" draggable={false} /> : <i aria-hidden>{t.handle.slice(0, 1).toUpperCase()}</i>}<span data-no-i18n="">@{t.handle}</span></>, () => goWall(t.id), () => shut(t.id), `ml-dsocial-w-${t.id}`))}
        </div>
        {!solo && (
          <label className="ml-dsocial__search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m16.5 16.5 4.5 4.5" /></svg>
            <input ref={search} value={q} maxLength={40} placeholder="Buscar @usuario o nombre · ⌘K" aria-label="Buscar cards"
              onChange={e => { setQ(e.target.value); if (e.target.value.trim() && onNow !== "explorar") go("explorar"); }} />
          </label>
        )}
        {!solo && !visiting && <button type="button" className="ml-dsocial__bell" onClick={onNotices} aria-pressed={notices} aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"} title="Avisos">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.bell} /></svg>
          {unread > 0 && <span className="ml-badge ml-socialbar__badge" aria-hidden>{badgeText(unread)}</span>}
        </button>}
        <button type="button" className="ml-win__max" onClick={() => setMax(m => !m)} aria-pressed={max} aria-label={max ? "Achicar la ventana" : "Agrandar la ventana"} title={max ? "Achicar" : "Agrandar"}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" aria-hidden>{max ? <path d="M8 8V4h12v12h-4M4 8h12v12H4z" /> : <path d="M4 5h16v14H4zM4 8h16" />}</svg>
        </button>
        <button type="button" className="ml-win__close" onClick={onClose} aria-label="Cerrar Social" title="Cerrar (esc)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="ml-dsocial__body">
        {seen.feed && pane("feed", (
          <div className="ml-dsocial__feed">
            <div className="ml-dsocial__main">
              <FeedPanel mode="pane" embedded newTab={!visiting} landing={landing} demo={feedDemo} room={me?.room} />
            </div>
          </div>
        ))}
        {seen.explorar && pane("explorar", <ExplorePanel mode="pane" embedded startTab={exploreTab} search={{ q, setQ }} />)}
        {been.filter(id => id === MINE ? !!me : tabs.some(t => t.id === id)).map(wallPane)}
        {notices && <div className="ml-dsocial__pane"><SocialNotices unread={unread} newTab onResources={() => onNoticeResources?.()} demo={noticesDemo} demoPost={noticesPost} /></div>}
      </div>
    </section>
  );
}
