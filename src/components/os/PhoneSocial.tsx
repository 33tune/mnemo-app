"use client";
/**
 * MyLand OS — Social en el celular (Etapa 2): una pantalla con tres vistas — Feed (predeterminada) · Explorar · Salas —
 * elegidas con un segmentado del mismo ancho, y la campana de Avisos a la derecha (Pocket OS, 2026-12-14: la campana
 * abre Avisos ahí mismo, sin vista elegida en el segmentado; tocar una vista los cierra). Las tres quedan montadas una vez
 * abiertas (conservan scroll y filtros). Sin deslizar de costado entre vistas.
 * Puentes (Etapa 4b): si un puente cambia de vista (una card del Feed), sale «‹ Feed» en la barra para volver.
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
import { BigWall, type BigWallDemo } from "@/components/social/BigWall";
import { MINE, closeWallTab, showWall, useSocialTabs } from "@/lib/socialTabs";
import type { SocialMe } from "./DeskSocial";

export type SocialView = "feed" | "explorar";
export const SOCIAL_BAR_H = 60;
export const SOCIAL_VIEW_LABEL: Record<SocialView, string> = { feed: "Feed", explorar: "Explorar" };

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

export function PhoneSocial({ view, onView, unread, onNotices, bottom, exploreTab, notices = false, onNoticeResources, noticesDemo, noticesPost, landing, feedDemo, me, wallDemo }: {
  view: SocialView;
  onView: (v: SocialView) => void;
  unread: number;
  onNotices: () => void;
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
  noticesPost?: import("@/components/post/NoticePost").NoticeDemo;
  feedDemo?: import("@/components/feed/FeedPanel").FeedDemo;
  /** «Primero el Feed»: opened by the end of the card (FeedPanel). */
  landing?: boolean;
  me?: SocialMe | null;
  wallDemo?: Record<string, BigWallDemo>;
}) {
  // Montar cada vista la primera vez que se abre y no desmontarla después.
  const [seen, setSeen] = useState<Record<SocialView, boolean>>({ feed: view === "feed", explorar: view === "explorar" });
  if (!seen[view]) setSeen(s => ({ ...s, [view]: true }));
  const nav = useBridge(view, onView);
  const top = `calc(env(safe-area-inset-top, 0px) + ${SOCIAL_BAR_H}px)`;
  type Seg = SocialView | "muro";
  const { active } = useSocialTabs();
  const mine = !!me && !notices && active === MINE, now: Seg | "" = notices ? "" : mine ? "muro" : view;
  const [wallSeen, setWallSeen] = useState(mine);
  if (mine && !wallSeen) setWallSeen(true);
  const options: { value: Seg; label: string }[] = [{ value: "feed", label: "Feed" }, { value: "explorar", label: "Explorar" }, ...(me ? [{ value: "muro" as const, label: "Mi muro" }] : [])];
  const pick = (v: Seg) => { if (v === "muro") { if (notices) onNotices(); showWall(MINE); } else { showWall(null); nav.pick(v); } };
  const panelId = (v: Seg) => `ml-social-${v}`;
  return (
    <>
      <div data-mnemo-ui="" data-export-skip="" className="ml ml-socialbar">
        {nav.back && !mine && <BridgeBack to={nav.back} onBack={nav.goBack} />}
        <MlSegmented<Seg> aria-label="Social" value={now as Seg} onChange={pick} options={options} panelId={panelId} className="ml-socialbar__seg" />
        <button type="button" className="ml-socialbar__bell" onClick={onNotices} aria-pressed={notices} aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.bell} /></svg>
          {unread > 0 && <span className="ml-badge ml-socialbar__badge" aria-hidden>{badgeText(unread)}</span>}
        </button>
      </div>
      {seen.feed && (
        <div id={panelId("feed")} role="tabpanel" aria-label="Feed" hidden={now !== "feed"} style={{ display: now === "feed" ? undefined : "none" }}>
          <FeedPanel mode="screen" embedded landing={landing} demo={feedDemo} screenTop={top} bottom={bottom} room={me?.room} />
        </div>
      )}
      {seen.explorar && (
        <div id={panelId("explorar")} role="tabpanel" aria-label="Explorar" hidden={now !== "explorar"} style={{ display: now === "explorar" ? undefined : "none" }}>
          <ExplorePanel mode="screen" embedded startTab={exploreTab} screenTop={top} bottom={bottom} />
        </div>
      )}
      {wallSeen && me && (
        <div id={panelId("muro")} role="tabpanel" aria-label="Mi muro" hidden={now !== "muro"} className="ml bw-mine" style={{ top, bottom, display: now === "muro" ? undefined : "none" }}>
          <BigWall id={me.id} card={me.card} room={me.room} phone demo={wallDemo?.[MINE]} />
        </div>
      )}
      {notices && <SocialNotices unread={unread} onResources={() => onNoticeResources?.()} demo={noticesDemo} demoPost={noticesPost} screen={{ top, bottom }} />}
    </>
  );
}

/** Celular: somebody's wall is a screen of its own, with a way back to where I was. */
export function PhoneWall({ visiting, demo }: { /** This page is already the profile of this person. */ visiting?: string; demo?: Record<string, BigWallDemo> }) {
  const { tabs, active } = useSocialTabs();
  const t = tabs.find(x => x.id === active);
  const back = React.useRef(() => {});
  back.current = () => { if (t) { closeWallTab(t.id); showWall(null); } };
  // The phone's own «back» closes it.
  const id = t?.id, open = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    if (!id) return;
    const here = () => (window.history.state as { mlWall?: string } | null)?.mlWall === id;
    open.current = id;
    try { if (!here()) window.history.pushState({ ...(window.history.state ?? {}), mlWall: id }, ""); } catch { return; }
    const pop = () => { if (!here()) back.current(); };
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      open.current = undefined;
      window.setTimeout(() => { if (open.current !== id && here()) window.history.back(); }, 0);
    };
  }, [id]);
  if (!t) return null;
  return (
    <div data-mnemo-ui="" data-export-skip="" className="ml bw-screen" role="dialog" aria-label={`Muro de @${t.handle}`}>
      <BigWall id={t.id} phone onBack={() => back.current()} visiting={visiting === t.id ? () => back.current() : undefined} demo={demo?.[t.id]} />
    </div>
  );
}
