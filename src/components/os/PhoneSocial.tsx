"use client";
/**
 * MyLand OS — Social en el celular (Etapa 2): una pantalla con tres vistas — Feed (predeterminada) · Explorar · Salas —
 * elegidas con un segmentado del mismo ancho, y la campana de Avisos a la derecha. Las tres quedan montadas una vez
 * abiertas (conservan scroll y filtros). Sin deslizar de costado entre vistas.
 * Feed: la tira Descubrir arriba, que se va con el scroll (Etapa 4a). (Las rutas /social y los puentes: Etapa 4b.)
 */
import React, { useState } from "react";
import { MlSegmented } from "@/ui/os";
import ExplorePanel from "@/components/explore/ExplorePanel";
import FeedPanel from "@/components/feed/FeedPanel";
import { SHELL_ICON, badgeText } from "./shellLogic";

export type SocialView = "feed" | "explorar" | "salas";
export const SOCIAL_BAR_H = 60;

export function PhoneSocial({ view, onView, unread, onNotices, salas, bottom }: {
  view: SocialView;
  onView: (v: SocialView) => void;
  unread: number;
  onNotices: () => void;
  /** Salas de chat activas (flag `salas`). */
  salas: boolean;
  /** Lo que ocupa el Dock. */
  bottom: number;
}) {
  // Montar cada vista la primera vez que se abre y no desmontarla después.
  const [seen, setSeen] = useState<Record<SocialView, boolean>>({ feed: view === "feed", explorar: view === "explorar", salas: view === "salas" });
  if (!seen[view]) setSeen(s => ({ ...s, [view]: true }));
  const top = `calc(env(safe-area-inset-top, 0px) + ${SOCIAL_BAR_H}px)`;
  const options = salas
    ? [{ value: "feed" as const, label: "Feed" }, { value: "explorar" as const, label: "Explorar" }, { value: "salas" as const, label: "Salas" }]
    : [{ value: "feed" as const, label: "Feed" }, { value: "explorar" as const, label: "Explorar" }];
  const panelId = (v: SocialView) => `ml-social-${v}`;
  return (
    <>
      <div data-mnemo-ui="" data-export-skip="" className="ml ml-socialbar">
        <MlSegmented<SocialView> aria-label="Social" value={view} onChange={onView} options={options} panelId={panelId} className="ml-socialbar__seg" />
        <button type="button" className="ml-socialbar__bell" onClick={onNotices} aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.bell} /></svg>
          {unread > 0 && <span className="ml-badge ml-socialbar__badge" aria-hidden>{badgeText(unread)}</span>}
        </button>
      </div>
      {seen.feed && (
        <div id={panelId("feed")} role="tabpanel" aria-label="Feed" hidden={view !== "feed"} style={{ display: view === "feed" ? undefined : "none" }}>
          <FeedPanel mode="screen" embedded discover onDiscoverMore={() => onView("explorar")} screenTop={top} bottom={bottom} />
        </div>
      )}
      {seen.explorar && (
        <div id={panelId("explorar")} role="tabpanel" aria-label="Explorar" hidden={view !== "explorar"} style={{ display: view === "explorar" ? undefined : "none" }}>
          <ExplorePanel mode="screen" embedded hideSalas screenTop={top} bottom={bottom} />
        </div>
      )}
      {salas && seen.salas && (
        <div id={panelId("salas")} role="tabpanel" aria-label="Salas" hidden={view !== "salas"} style={{ display: view === "salas" ? undefined : "none" }}>
          <ExplorePanel mode="screen" embedded only="salas" screenTop={top} bottom={bottom} />
        </div>
      )}
    </>
  );
}
