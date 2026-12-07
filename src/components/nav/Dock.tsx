"use client";
/**
 * myLand v6 (2026-12-07): the phone's Dock — replaces the tab bar (PhoneTabs) and the «Más» menu.
 * Inicio · Descubrir · Editar (center, blue gel) · Feed (red badge) · Tú (your photo).
 * Inactive icons never dim (like a real Dock): the dot and the bold label mark where you are.
 * A glass shelf in perspective under the icons (the screen's only backdrop-filter layer).
 */
import React, { useEffect, useRef, useState } from "react";
import { V6Icon, type V6IconName } from "@/components/v6/icons";
import { useMe } from "@/hooks/useWall";

export type DockTab = "inicio" | "descubrir" | "editar" | "feed" | "tu";
/** What the screens above the Dock leave free at the bottom (px, plus the safe area). */
export const DOCK_H = 96;
export const DOCK_ORDER: DockTab[] = ["inicio", "descubrir", "editar", "feed", "tu"];

const LABEL: Record<DockTab, string> = { inicio: "Inicio", descubrir: "Descubrir", editar: "Editar", feed: "Feed", tu: "Tú" };
const ICON: Record<Exclude<DockTab, "tu">, V6IconName> = { inicio: "home", descubrir: "discover", editar: "pencil", feed: "feed" };
const BG: Record<Exclude<DockTab, "tu" | "editar">, string> = {
  inicio: "linear-gradient(180deg,#9ED8FF,#2F7FE0)",
  descubrir: "linear-gradient(180deg,#FF9CCB,#D92E78)",
  feed: "linear-gradient(180deg,#FFCB85,#EE7414)",
};

export default function Dock({ tab, onTab, hrefOf, feedCount = 0, youBadge = 0, onEditIntent }: {
  /** The tab on screen (none on someone else's profile). */
  tab: DockTab | null;
  onTab?: (t: DockTab) => void;
  /** Public profile: each tab is a link to your myLand. */
  hrefOf?: (t: DockTab) => string;
  feedCount?: number;
  /** Unread notices: a pink badge on your photo. */
  youBadge?: number;
  /** Touching Editar (before lifting the finger): warm the editor up. */
  onEditIntent?: () => void;
}) {
  const me = useMe();
  // The opened section's icon bounces twice (600 ms).
  const [bounce, setBounce] = useState<DockTab | null>(null);
  const prev = useRef(tab);
  useEffect(() => {
    if (tab && prev.current !== tab) { setBounce(tab); const t = window.setTimeout(() => setBounce(null), 650); prev.current = tab; return () => window.clearTimeout(t); }
    prev.current = tab;
  }, [tab]);

  return (
    <nav className="v6 v6-dock" data-mnemo-ui="" data-export-skip="" aria-label="Secciones" style={{ zIndex: 2147481100 }}
      onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}>
      <span className="v6-dock__fade" aria-hidden />
      <span className="v6-dock__shelf" aria-hidden />
      <div className="v6-dock__row">
        {DOCK_ORDER.map(t => {
          const icon = t === "tu" ? (
            <span className="v6-dock__icon v6-gloss" style={me?.photo ? undefined : { background: "linear-gradient(180deg,#FFB3D6,#E2367F)" }}>
              {me?.photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={me.photo} alt="" draggable={false} />
                : <span style={{ display: "grid" }}><V6Icon name="user" size={24} /></span>}
            </span>
          ) : (
            <span className="v6-dock__icon v6-gloss" style={t === "editar" ? undefined : { background: BG[t] }}>
              <span style={{ display: "grid" }}><V6Icon name={ICON[t]} size={t === "editar" ? 26 : 24} stroke={t === "editar" ? 2.2 : 2} /></span>
            </span>
          );
          const badge = t === "feed" && feedCount > 0 && tab !== "feed" ? feedCount : t === "tu" && youBadge > 0 ? youBadge : 0;
          const inner = (
            <>
              {icon}
              {badge > 0 && <span className={`v6-badge${t === "feed" ? " v6-badge--red" : ""} v6-dock__badge`} aria-hidden>{badge > 9 ? "9+" : badge}</span>}
              <span className="v6-dock__label">{LABEL[t]}</span>
              <span className="v6-dock__dot" aria-hidden />
            </>
          );
          const common = {
            className: "v6-dock__item",
            "aria-current": tab === t ? ("page" as const) : undefined,
            "aria-label": badge ? `${LABEL[t]} (${badge} nuevos)` : LABEL[t],
            "data-main": t === "editar" || undefined,
            "data-avatar": t === "tu" || undefined,
            "data-bounce": bounce === t || undefined,
            onPointerDown: t === "editar" ? onEditIntent : undefined,
          };
          return hrefOf
            ? <a key={t} href={hrefOf(t)} {...common}>{inner}</a>
            : <button key={t} type="button" {...common} onClick={() => onTab?.(t)}>{inner}</button>;
        })}
      </div>
    </nav>
  );
}
