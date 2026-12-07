"use client";
/**
 * Muro (2026-11-25, v2 2026-11-26): the BACK of the card. Opening it turns the
 * card to its edge; there the back takes over — the same card seen from
 * behind: its background, border, glow, holo, retro, floating, tilt… (CardLayers
 * with the card's own effects), at the wall's fixed size (WALL_W × WALL_H, the
 * same for every card). The owner can give it its own background, font and
 * colors, or turn the card's effects off for the back (card.commentsBox).
 *
 * Tabs: the wall and the card's Recursos (what everyone sees) and — only on
 * your own card — Avisos. (The Feed moved to Explorar, 2026-11-28.)
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ProfileCardData } from "@/types";
import CardLayers from "@/components/canvas/CardLayers";
import { useCardInteractions } from "@/hooks/useCardInteractions";
import { useWall, useUnreadActivity } from "@/hooks/useWall";
import { useCommentCount } from "@/hooks/useComments";
import { getProfileCardEffects } from "@/lib/profileCardEffects";
import { cardIsLight } from "@/lib/cardColors";
import { fxCardColors } from "@/lib/cardPalette";
import { hexAlpha } from "@/lib/comments";
import { resolveWallLook, readableOn, postFontFamily, wallBackEffects, WALL_W, WALL_H } from "@/lib/wall";
import { formatViewCount } from "@/lib/profileCardLayout";
import { WallBody, Avatar, UI_FONT } from "./WallParts";
import { ResourcesTab } from "./Resources";
import type { Resource } from "@/lib/resources";
import { gelOf } from "@/components/v6/ui";
import { V6Icon } from "@/components/v6/icons";
import { NoticesList } from "./Notices";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * v6 (2026-12-07, handoff 7a): ONE turn — the card goes 0→180° while the back comes -180→0° at the same time,
 * 640 ms with a soft overshoot. Each face shows only while it faces you: the switch happens at the moment the eased
 * angle crosses 90° (solved from the curve, so the swap never shows an edge).
 */
const FLIP_MS = 640;
const FLIP = [0.3, 1.25, 0.5, 1] as const;
const FLIP_EASE = `cubic-bezier(${FLIP.join(",")})`;
/** Time (0..1) at which cubic-bezier(FLIP) first reaches 0.5. */
export const FLIP_HALF = (() => {
  const [x1, y1, x2, y2] = FLIP;
  const bz = (s: number, a: number, b: number) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
  let lo = 0, hi = 0.6;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bz(m, y1, y2) < 0.5) lo = m; else hi = m; }
  return bz((lo + hi) / 2, x1, x2);
})();
function flipFace(el: HTMLElement, from: number, to: number, show: boolean, keep: boolean, add: boolean): Animation | null {
  const h = Math.min(0.98, Math.max(0.02, FLIP_HALF));
  const op = show
    ? [{ opacity: 0, offset: 0 }, { opacity: 0, offset: h }, { opacity: 1, offset: Math.min(1, h + 0.001) }, { opacity: 1, offset: 1 }]
    : [{ opacity: 1, offset: 0 }, { opacity: 1, offset: h }, { opacity: 0, offset: Math.min(1, h + 0.001) }, { opacity: 0, offset: 1 }];
  try {
    if (reduced()) {
      return el.animate([{ opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 }], { duration: 120, easing: "ease-out", fill: keep ? "forwards" : "none" });
    }
    const a = el.animate([{ transform: `perspective(1600px) rotateY(${from}deg)` }, { transform: `perspective(1600px) rotateY(${to}deg)` }],
      { duration: FLIP_MS, easing: FLIP_EASE, fill: keep ? "forwards" : "none", ...(add ? { composite: "add" } : {}) } as KeyframeAnimationOptions);
    const f = el.animate(op, { duration: FLIP_MS, fill: keep ? "forwards" : "none" });
    const cancel = a.cancel.bind(a);
    a.cancel = () => { f.cancel(); cancel(); };
    return a;
  } catch {
    return null;
  }
}

/** The back's effects (wall.ts › wallBackEffects). */
export const backEffects = wallBackEffects;

type Tab = "wall" | "resources" | "news";

export interface WallPanelProps {
  card: ProfileCardData;
  ownerUserId: string;
  ownerHandle: string;
  getCard: () => HTMLElement | null;
  onClosed: () => void;
  closing?: boolean;
  /** Editor: the wall settings are open beside it (Esc belongs to the inspector). */
  editing?: boolean;
  newTab?: boolean;
  /** Px kept free at the right (the editor's dock) and at the bottom. */
  right?: number;
  bottom?: number;
  /** Px kept free at the top (the phone editor's bar). */
  top?: number;
  /** Open on this tab (Avisos from the dot). */
  startTab?: Tab | "feed";
  /** Recursos: the card's stickers + the room's public images. */
  resources?: Resource[];
  /** Editor: take a resource out of the card / room (Borrar). */
  onDeleteResource?: (key: string) => void;
}

export default function WallPanel(p: WallPanelProps) {
  const look = resolveWallLook(p.card);
  const w = useWall(p.ownerUserId, true);
  const count = useCommentCount(p.ownerUserId);
  const own = w.isOwner;
  const unread = useUnreadActivity(own);
  const [tab, setTab] = useState<Tab>(p.startTab === "news" || p.startTab === "resources" ? p.startTab : "wall");
  const shell = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const cardAnim = useRef<Animation | null>(null);
  const [box, setBox] = useState<{ left: number; top: number; scale: number; w: number; h: number } | null>(null);
  const [phase, setPhase] = useState<"in" | "shown" | "out">("in");
  const closingRef = useRef(false);

  // Phones get the light back (see wallBackEffects) and no tilt by finger.
  const [lite] = useState(() => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 700));
  const fx = useMemo(() => backEffects(p.card, { lite }), [p.card, lite]);
  const light = useMemo(() => cardIsLight({ ...p.card, effects: fx } as ProfileCardData, fx), [p.card, fx]);
  const colors = useMemo(() => fxCardColors(p.card, getProfileCardEffects(p.card)), [p.card]);
  const ix = useCardInteractions(fx, face as React.RefObject<HTMLElement | null>, true);
  const ink = readableOn(look.color, look.bg);

  // Where it sits: centered on the card, the wall's fixed size, scaled down only to fit the screen.
  useLayoutEffect(() => {
    const place = () => {
      const top0 = p.top ?? 0;
      const vw = window.innerWidth - (p.right ?? 0), vh = window.innerHeight - (p.bottom ?? 0) - top0;
      const phone = window.innerWidth < 700;
      // v6 (7a): on phones the back fills the free screen (no scaling: its text stays at its real size).
      if (phone) {
        const w = Math.min(520, Math.max(260, vw - 16)), h = Math.max(320, vh - 16);
        setBox({ scale: 1, w, h, left: Math.round((vw - w) / 2), top: top0 + 8 });
        return;
      }
      const scale = Math.min(1, (vw - 24) / WALL_W, (vh - 32) / WALL_H);
      const width = WALL_W * scale, height = WALL_H * scale;
      const r = p.getCard()?.getBoundingClientRect();
      const cx = r && !phone ? r.left + r.width / 2 : vw / 2, cy = r && !phone ? r.top + r.height / 2 : top0 + vh / 2;
      setBox({
        scale, w: WALL_W, h: WALL_H,
        left: Math.max(12, Math.min(vw - width - 12, cx - width / 2)),
        top: top0 + Math.max(16, Math.min(vh - height - 16, cy - top0 - height / 2)),
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.right, p.bottom, p.top]);

  // Open: one turn — the card goes away while the back comes in (see flipFace).
  const started = useRef(false);
  useEffect(() => {
    if (!box || started.current) return;
    started.current = true;
    const el = p.getCard();
    cardAnim.current = el ? flipFace(el, 0, 180, false, true, true) : null;
    if (shell.current) flipFace(shell.current, -180, 0, true, false, false);
    setPhase("shown");
    shell.current?.focus({ preventScroll: true });
    // Turned away = asleep: no animations, nothing drawn (frees the GPU on phones).
    const t = window.setTimeout(() => { if (el && !closingRef.current) { el.setAttribute("data-fx-paused", ""); el.style.visibility = "hidden"; } }, (reduced() ? 120 : FLIP_MS) + 20);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box]);
  useEffect(() => () => {
    cardAnim.current?.cancel();
    const el = p.getCard();
    if (el) { el.style.visibility = ""; el.removeAttribute("data-fx-paused"); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setPhase("out");
    const el = p.getCard();
    if (el) { el.style.visibility = ""; el.removeAttribute("data-fx-paused"); }
    cardAnim.current?.cancel();
    cardAnim.current = null;
    if (el) flipFace(el, -180, 0, true, false, true);
    const a = shell.current ? flipFace(shell.current, 0, 180, false, true, false) : null;
    if (a) a.onfinish = () => p.onClosed(); else p.onClosed();
  };
  useEffect(() => { if (p.closing) close(); });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || p.editing) return;
      if (shell.current?.contains(document.activeElement ?? null) || document.activeElement === document.body) { e.stopPropagation(); close(); }
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  });

  if (!box) return null;
  const tabs: { id: Tab; label: string; n?: number; dot?: boolean }[] = [
    { id: "wall", label: "Muro", n: count > 0 ? count : undefined },
    { id: "resources", label: "Fragmentos" },
    ...(own ? [{ id: "news" as const, label: "Avisos", dot: unread > 0 }] : []),
  ];
  const owner = { handle: p.ownerHandle, photo: typeof p.card.photo === "string" && /^https?:\/\//.test(p.card.photo) ? p.card.photo : null,
    pfpRadius: `${Math.max(0, Math.min(100, p.card.pfpRadius ?? 100)) / 2}%`, bg: look.bg, nameColor: ink };
  // v6 (7a): the chosen tab in the owner's accent, as gel.
  const gel = gelOf(look.accent);

  return (
    <div ref={shell} tabIndex={-1} data-mnemo-ui="" data-export-skip="" data-wall-panel="" role="dialog" aria-label={`Muro de @${p.ownerHandle}`}
      onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      onWheel={e => e.stopPropagation()}
      style={{ position: "fixed", zIndex: 2147481500, left: box.left, top: box.top, width: box.w * box.scale, height: box.h * box.scale, outline: "none",
        visibility: phase === "in" ? "hidden" : "visible", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
      <div ref={face}
        onMouseMove={ix.onMouseMove} onMouseEnter={ix.onMouseEnter} onMouseLeave={ix.onMouseLeave}
        style={{ position: "absolute", left: 0, top: 0, width: box.w, height: box.h, transform: `scale(${box.scale})`, transformOrigin: "0 0" }}>
        <CardLayers cardId={`${p.card.id}-wall`} effects={fx} borderRadius={look.radius} lightCard={light} cardW={box.w} cardH={box.h} cardColors={colors} entering={false}>
          <div style={{ position: "absolute", inset: 0, borderRadius: look.radius, overflow: "hidden", display: "flex", flexDirection: "column",
            color: ink, font: `500 14px ${UI_FONT}` }}>
            {look.bgImage && (
              <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none",
                background: light ? "linear-gradient(rgba(255,255,255,.35), rgba(255,255,255,.6))" : "linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,.62))" }} />
            )}
            <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 8, padding: "12px 10px 8px 14px" }}>
              <Avatar a={owner} size={30} ink={ink} />
              <span style={{ minWidth: 0, flex: 1, display: "flex", alignItems: "baseline", gap: 5, overflow: "hidden", whiteSpace: "nowrap" }}>
                <span data-no-i18n="" style={{ fontFamily: postFontFamily(look.font), fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>@{p.ownerHandle}</span>
                <span style={{ color: hexAlpha(ink, 0.6), fontWeight: 600, fontSize: 13, flex: "none" }}>· {own ? "tu muro" : "su muro"}</span>
              </span>
              <button type="button" onClick={close} aria-label="Volver al frente de la card" title="Volver al frente"
                style={{ flex: "none", height: 30, padding: "0 11px 0 8px", borderRadius: 15, border: "none", display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer",
                  background: hexAlpha(ink, 0.12), color: ink, font: `650 13px ${UI_FONT}` }}>
                <V6Icon name="repeat" size={14} />Card
              </button>
            </div>
            <div role="tablist" aria-label="Dorso de la card" style={{ position: "relative", display: "flex", gap: 4, margin: "0 12px 8px", padding: 3, borderRadius: 10,
              background: hexAlpha(ink, 0.08), boxShadow: `inset 0 0 0 0.5px ${hexAlpha(ink, 0.12)}` }}>
              {tabs.map(t => {
                const on = tab === t.id;
                return (
                  <button key={t.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.id)}
                    style={{ position: "relative", flex: 1, minWidth: 0, height: 30, border: "none", borderRadius: 8, cursor: "pointer", padding: "0 6px",
                      display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, font: `650 13px ${UI_FONT}`, whiteSpace: "nowrap",
                      ...(on ? gel : { background: "transparent", color: hexAlpha(ink, 0.72) }) }}>
                    {t.label}
                    {t.n != null && <span data-no-i18n="" style={{ fontSize: 11.5, opacity: 0.75 }}>{formatViewCount(t.n)}</span>}
                    {t.dot && !on && <span aria-label="nuevos" style={{ width: 7, height: 7, borderRadius: 4, background: "#E2367F", flex: "none" }} />}
                  </button>
                );
              })}
            </div>
            <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column", borderTop: `1px solid ${hexAlpha(ink, 0.12)}` }}>
              {tab === "wall" && (
                <WallBody w={w} ink={ink} accent={look.accent} wallBg={look.bg} ownerHandle={p.ownerHandle} newTab={p.newTab}
                  loginHref={`/login?next=${typeof location !== "undefined" ? encodeURIComponent(location.pathname + "?muro=1") : "/"}`} />
              )}
              {tab === "resources" && (
                <ResourcesTab ownerId={p.ownerUserId} ownerHandle={p.ownerHandle} owner={{ id: p.ownerUserId, name: p.ownerHandle, ...owner }} resources={p.resources ?? []}
                  ink={ink} accent={look.accent} own={own} newTab={p.newTab} onDeleteResource={p.onDeleteResource} />
              )}
              {tab === "news" && own && <NoticesList ink={ink} newTab={p.newTab} unread={unread} onResources={() => setTab("resources")} />}
            </div>
          </div>
        </CardLayers>
      </div>
    </div>
  );
}

