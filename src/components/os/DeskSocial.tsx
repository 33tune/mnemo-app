"use client";
/**
 * MyLand OS (Etapa 4a) — Social en la compu: UNA ventana con tres vistas — Feed (predeterminada) · Explorar · Salas —
 * que reemplaza los tres paneles sueltos. Barra de título: segmentado del mismo ancho, campana de Avisos y cierre.
 * Las vistas quedan montadas una vez abiertas (conservan scroll y filtros). En el Feed, Descubrir es una columna al
 * lado (si la ventana es angosta, la tira arriba de los posts, como en el celular).
 * Se mueve arrastrando la barra; Esc la cierra.
 * Puentes (Etapa 4b): si uno cambia de vista (Descubrir › Ver todo), «‹ Feed» en la barra vuelve.
 * Avisos (Pocket OS, 2026-12-14): la campana los abre dentro de la ventana; elegir una vista los cierra.
 */
import React, { useEffect, useState } from "react";
import { MlSegmented } from "@/ui/os";
import ExplorePanel from "@/components/explore/ExplorePanel";
import FeedPanel from "@/components/feed/FeedPanel";
import { Discover } from "@/components/feed/Discover";
import { useDragWindow } from "@/lib/useDragWindow";
import { SHELL_ICON, badgeText } from "./shellLogic";
import type { ExploreTab } from "@/lib/explore";
import { BridgeBack, useBridge, type SocialView } from "./PhoneSocial";
import { SocialNotices } from "./SocialNotices";

export const DESK_SOCIAL_ID = "mnemo-social";
/** The window's width (it never covers more than the screen minus the margins). */
export const DESK_SOCIAL_W = 1060;
/** Narrower than this, Descubrir goes back to a strip on top of the Feed. */
export const DESK_SOCIAL_COLUMN_MIN = 820;

export function DeskSocial({ view, onView, unread, onNotices, salas, top, bottom, right = 14, onClose, viewportW, exploreTab, notices = false, onNoticeResources, noticesDemo }: {
  view: SocialView;
  onView: (v: SocialView) => void;
  unread: number;
  onNotices: () => void;
  /** Salas de chat activas (flag `salas`). */
  salas: boolean;
  top: number;
  bottom: number;
  right?: number;
  onClose: () => void;
  viewportW: number;
  /** /social/explorar?tab=… : the order Explorar opens with. */
  exploreTab?: ExploreTab;
  /** Avisos open (the bell). */
  notices?: boolean;
  /** An aviso about a fragment. */
  onNoticeResources?: () => void;
  /** /dev/os only. */
  noticesDemo?: import("@/lib/wall").ActivityItem[];
}) {
  const [seen, setSeen] = useState<Record<SocialView, boolean>>({ feed: view === "feed", explorar: view === "explorar", salas: view === "salas" });
  if (!seen[view]) setSeen(s => ({ ...s, [view]: true }));
  const drag = useDragWindow(true);
  // La búsqueda va en la barra de título (prototipo Etapa 6); escribir lleva a Explorar, que muestra los resultados.
  const [q, setQ] = useState("");
  const search = React.useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); search.current?.focus(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const nav = useBridge(view, onView);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // A dialog over the window (a picture, a room) closes first.
      if (document.querySelector("[role=dialog][aria-modal=true]")) return;
      onClose();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const width = Math.max(320, Math.min(DESK_SOCIAL_W, viewportW - right - 14));
  const column = width >= DESK_SOCIAL_COLUMN_MIN;
  const options = salas
    ? [{ value: "feed" as const, label: "Feed" }, { value: "explorar" as const, label: "Explorar" }, { value: "salas" as const, label: "Salas" }]
    : [{ value: "feed" as const, label: "Feed" }, { value: "explorar" as const, label: "Explorar" }];
  const panelId = (v: SocialView) => `ml-dsocial-${v}`;
  const pane = (v: SocialView, node: React.ReactNode) => (
    <div id={panelId(v)} role="tabpanel" aria-label={v === "feed" ? "Feed" : v === "explorar" ? "Explorar" : "Salas"} hidden={notices || view !== v}
      className="ml-dsocial__pane" style={{ display: !notices && view === v ? undefined : "none" }}>
      {node}
    </div>
  );
  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={DESK_SOCIAL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Social" className="ml ml-dsocial"
      style={{ top, bottom, right, width, ...drag.style }}>
      <div className="ml-dsocial__head" {...drag.headProps}>
        <h2 className="ml-dsocial__title">Social</h2>
        {nav.back && <BridgeBack to={nav.back} onBack={nav.goBack} />}
        <MlSegmented<SocialView> aria-label="Social" value={notices ? ("" as SocialView) : view} onChange={nav.pick} options={options} panelId={panelId} className="ml-dsocial__seg" />
        <span style={{ flex: 1 }} />
        {view !== "salas" && (
          <label className="ml-dsocial__search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m16.5 16.5 4.5 4.5" /></svg>
            <input ref={search} value={q} maxLength={40} placeholder="Buscar @usuario o nombre · ⌘K" aria-label="Buscar cards"
              onChange={e => { setQ(e.target.value); if (e.target.value.trim() && (view !== "explorar" || notices)) nav.pick("explorar"); }} />
          </label>
        )}
        <button type="button" className="ml-dsocial__bell" onClick={onNotices} aria-pressed={notices} aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"} title="Avisos">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.bell} /></svg>
          {unread > 0 && <span className="ml-badge ml-socialbar__badge" aria-hidden>{badgeText(unread)}</span>}
        </button>
        <button type="button" className="ml-win__close" onClick={onClose} aria-label="Cerrar Social" title="Cerrar (esc)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="ml-dsocial__body">
        {seen.feed && pane("feed", (
          <div className="ml-dsocial__feed">
            <div className="ml-dsocial__main">
              <FeedPanel mode="pane" embedded newTab discover={!column} onDiscoverMore={() => nav.bridge("explorar")} />
            </div>
            {column && <div className="ml-dsocial__side"><Discover layout="column" onMore={() => nav.bridge("explorar")} /></div>}
          </div>
        ))}
        {seen.explorar && pane("explorar", <ExplorePanel mode="pane" embedded hideSalas startTab={exploreTab} search={{ q, setQ }} />)}
        {salas && seen.salas && pane("salas", <ExplorePanel mode="pane" embedded only="salas" />)}
        {notices && <div className="ml-dsocial__pane"><SocialNotices unread={unread} newTab onResources={() => onNoticeResources?.()} demo={noticesDemo} /></div>}
      </div>
    </section>
  );
}
