"use client";
/**
 * MyLand OS — Social en el celular (Etapa 2): una pantalla con tres vistas — Feed (predeterminada) · Explorar · Salas —
 * elegidas con un segmentado del mismo ancho, y la campana de Avisos a la derecha (Pocket OS, 2026-12-14: la campana
 * abre Avisos ahí mismo, sin vista elegida en el segmentado; tocar una vista los cierra). Las tres quedan montadas una vez
 * abiertas (conservan scroll y filtros). Sin deslizar de costado entre vistas.
 * Feed: la tira Descubrir arriba, que se va con el scroll (Etapa 4a).
 * Puentes (Etapa 4b): si un puente cambia de vista (Descubrir › Ver todo), sale «‹ Feed» en la barra para volver.
 * Rutas: /social, /social/explorar?tab=…, /social/salas/:id (next.config.ts las lleva a tu sala con ?social=…).
 */
import React, { useState } from "react";
import { MlSegmented } from "@/ui/os";
import ExplorePanel from "@/components/explore/ExplorePanel";
import FeedPanel from "@/components/feed/FeedPanel";
import type { ExploreTab } from "@/lib/explore";
import { bridgeBack } from "@/lib/profilePeek";
import { SHELL_ICON, badgeText } from "./shellLogic";
import { SocialNotices } from "./SocialNotices";

export type SocialView = "feed" | "explorar" | "salas";
export const SOCIAL_BAR_H = 60;
export const SOCIAL_VIEW_LABEL: Record<SocialView, string> = { feed: "Feed", explorar: "Explorar", salas: "Salas" };

/** «‹ Feed»: back to the view a bridge came from. */
export function BridgeBack({ to, onBack }: { to: SocialView; onBack: () => void }) {
  return (
    <button type="button" className="ml-bridgeback" onClick={onBack} aria-label={`Volver a ${SOCIAL_VIEW_LABEL[to]}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
      {SOCIAL_VIEW_LABEL[to]}
    </button>
  );
}

/** The view state Social's two shells share: a bridge remembers where it came from; picking a view yourself forgets it. */
export function useBridge(view: SocialView, onView: (v: SocialView) => void) {
  const [back, setBack] = useState<SocialView | null>(null);
  return {
    back: bridgeBack(back, view),
    pick: (v: SocialView) => { setBack(null); onView(v); },
    bridge: (v: SocialView) => { setBack(view); onView(v); },
    goBack: () => { const b = bridgeBack(back, view); setBack(null); if (b) onView(b); },
  };
}

export function PhoneSocial({ view, onView, unread, onNotices, salas, bottom, exploreTab, notices = false, onNoticeResources, noticesDemo }: {
  view: SocialView;
  onView: (v: SocialView) => void;
  unread: number;
  onNotices: () => void;
  /** Salas de chat activas (flag `salas`). */
  salas: boolean;
  /** Lo que ocupa el Dock. */
  bottom: number;
  /** /social/explorar?tab=… : the order Explorar opens with. */
  exploreTab?: ExploreTab;
  /** Avisos open (the bell). */
  notices?: boolean;
  /** An aviso about a fragment. */
  onNoticeResources?: () => void;
  /** /dev/os only. */
  noticesDemo?: import("@/lib/wall").ActivityItem[];
}) {
  // Montar cada vista la primera vez que se abre y no desmontarla después.
  const [seen, setSeen] = useState<Record<SocialView, boolean>>({ feed: view === "feed", explorar: view === "explorar", salas: view === "salas" });
  if (!seen[view]) setSeen(s => ({ ...s, [view]: true }));
  const nav = useBridge(view, onView);
  const top = `calc(env(safe-area-inset-top, 0px) + ${SOCIAL_BAR_H}px)`;
  const options = salas
    ? [{ value: "feed" as const, label: "Feed" }, { value: "explorar" as const, label: "Explorar" }, { value: "salas" as const, label: "Salas" }]
    : [{ value: "feed" as const, label: "Feed" }, { value: "explorar" as const, label: "Explorar" }];
  const panelId = (v: SocialView) => `ml-social-${v}`;
  return (
    <>
      <div data-mnemo-ui="" data-export-skip="" className="ml ml-socialbar">
        {nav.back && <BridgeBack to={nav.back} onBack={nav.goBack} />}
        <MlSegmented<SocialView> aria-label="Social" value={notices ? ("" as SocialView) : view} onChange={nav.pick} options={options} panelId={panelId} className="ml-socialbar__seg" />
        <button type="button" className="ml-socialbar__bell" onClick={onNotices} aria-pressed={notices} aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.bell} /></svg>
          {unread > 0 && <span className="ml-badge ml-socialbar__badge" aria-hidden>{badgeText(unread)}</span>}
        </button>
      </div>
      {seen.feed && (
        <div id={panelId("feed")} role="tabpanel" aria-label="Feed" hidden={notices || view !== "feed"} style={{ display: !notices && view === "feed" ? undefined : "none" }}>
          <FeedPanel mode="screen" embedded discover onDiscoverMore={() => nav.bridge("explorar")} screenTop={top} bottom={bottom} />
        </div>
      )}
      {seen.explorar && (
        <div id={panelId("explorar")} role="tabpanel" aria-label="Explorar" hidden={notices || view !== "explorar"} style={{ display: !notices && view === "explorar" ? undefined : "none" }}>
          <ExplorePanel mode="screen" embedded hideSalas startTab={exploreTab} screenTop={top} bottom={bottom} />
        </div>
      )}
      {salas && seen.salas && (
        <div id={panelId("salas")} role="tabpanel" aria-label="Salas" hidden={notices || view !== "salas"} style={{ display: !notices && view === "salas" ? undefined : "none" }}>
          <ExplorePanel mode="screen" embedded only="salas" screenTop={top} bottom={bottom} />
        </div>
      )}
      {notices && <SocialNotices unread={unread} onResources={() => onNoticeResources?.()} demo={noticesDemo} screen={{ top, bottom }} />}
    </>
  );
}
