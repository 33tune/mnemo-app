"use client";
/**
 * Muro (2026-11-25, v2 2026-11-26): the BACK of the card. Opening it turns the
 * card to its edge; there the back takes over — the same card seen from
 * behind: its background, border, glow, holo, retro, floating, tilt… (CardLayers
 * with the card's own effects), at the wall's fixed size (WALL_W × WALL_H, the
 * same for every card). The owner can give it its own background, font and
 * colors, or turn the card's effects off for the back (card.commentsBox).
 *
 * Pocket OS (2026-12-14): the back is the owner's phone (PocketOS): Muro, Amigos, MP3, Fragmentos, Personalizar.
 * Avisos moved to Social (SocialNotices). (The Feed moved to Explorar, 2026-11-28.)
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ProfileCardData } from "@/types";
import CardLayers from "@/components/canvas/CardLayers";
import { useCardInteractions } from "@/hooks/useCardInteractions";
import { useWall } from "@/hooks/useWall";
import { useCommentCount } from "@/hooks/useComments";
import { getProfileCardEffects } from "@/lib/profileCardEffects";
import { cardIsLight } from "@/lib/cardColors";
import { fxCardColors } from "@/lib/cardPalette";
import { resolveWallLook, readableOn, wallBackEffects, WALL_W, WALL_H } from "@/lib/wall";
import { UI_FONT } from "./WallParts";
import PocketOS, { type PocketPatch } from "@/components/pocket/PocketOS";
import { backModesOf, cleanPocket, type PocketLook } from "@/lib/pocket";
import { useIsPremium, useMyPremium } from "@/lib/pro";
import type { Resource } from "@/lib/resources";

const TURN_MS = 230;
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Turn an element by `from`→`to` degrees on Y, added to its own transform. */
export function turn(el: HTMLElement, from: number, to: number, ms: number, easing: string, keep: boolean): Animation | null {
  const kf = [{ transform: `perspective(1600px) rotateY(${from}deg)` }, { transform: `perspective(1600px) rotateY(${to}deg)` }];
  try {
    const a = el.animate(kf, { duration: ms, easing, fill: keep ? "forwards" : "none", composite: "add" } as KeyframeAnimationOptions);
    // Turned away = gone (its edge never peeks out); the fade rides on the same animation's lifetime.
    if (keep && Math.abs(to) === 90) {
      const fade = el.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.85 }, { opacity: 0, offset: 1 }], { duration: ms, fill: "forwards" });
      const cancel = a.cancel.bind(a);
      a.cancel = () => { fade.cancel(); cancel(); };
    }
    return a;
  } catch {
    return el.animate([{ opacity: from === 0 ? 1 : 0 }, { opacity: to === 0 ? 1 : 0 }], { duration: ms, easing, fill: keep ? "forwards" : "none" });
  }
}

/** The back's effects (wall.ts › wallBackEffects). */
export const backEffects = wallBackEffects;

type Tab = "wall" | "resources" | "settings";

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
  /** Open on this app (Fragmentos from an aviso or ?muro=recursos). Avisos moved to Social (2026-12-14). */
  startTab?: Tab | "feed";
  /** Open on this Pocket OS app (a widget in the room, 2026-12-21). */
  startApp?: import("@/lib/pocket").PocketApp;
  /** Changes on every request to open the back (so an open phone goes to startTab again). */
  startKey?: number;
  /** Recursos: the card's stickers + the room's public images. */
  resources?: Resource[];
  /** Editor: take a resource out of the card / room (Borrar). */
  onDeleteResource?: (key: string) => void;
  /** Pocket OS (2026-12-14): the owner's plan includes the player (CanvasBoard's roomPro: no second query). */
  ownerPlayer: boolean;
  /** Editor only: Personalizar / Amigos / MP3 save on the card through the editor (its plan checks apply). */
  onPatch?: (patch: PocketPatch) => void;
  onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
}

export default function WallPanel(p: WallPanelProps) {
  const look = resolveWallLook(p.card);
  const w = useWall(p.ownerUserId, true);
  const count = useCommentCount(p.ownerUserId);
  const own = w.isOwner;
  // Pocket OS: the OWNER's Premium (themes, icons) from the database, never from the card. Mine from my store; a visit's
  // from premium_list (cached, the same list the badges use).
  const myPremium = useMyPremium();
  const theirPremium = useIsPremium(own ? null : p.ownerUserId);
  const ownerPremium = own ? !!myPremium : !!theirPremium;
  // The look Pocket OS shows (with the owner's try): the back's layers follow it.
  const [pk, setPk] = useState<{ look: PocketLook; trying: boolean } | null>(null);
  const onLook = React.useCallback((l: PocketLook, trying: boolean) => setPk(prev => (prev && prev.look === l && prev.trying === trying ? prev : { look: l, trying })), []);
  const shell = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const cardAnim = useRef<Animation | null>(null);
  const [box, setBox] = useState<{ left: number; top: number; scale: number } | null>(null);
  const [phase, setPhase] = useState<"in" | "shown" | "out">("in");
  const closingRef = useRef(false);

  // Phones get the light back (see wallBackEffects) and no tilt by finger.
  const [lite] = useState(() => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 700));
  // The back draws the card's or its own background / effects as today; a Pocket OS wallpaper or effect draws over it.
  const modes = pk ? backModesOf(pk.look) : null;
  const backCard = useMemo(() => (modes ? { ...p.card, commentsBox: { ...p.card.commentsBox, ...modes } } : p.card),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.card, modes?.bgMode, modes?.fxMode]);
  const fx = useMemo(() => backEffects(backCard, { lite }), [backCard, lite]);
  const light = useMemo(() => cardIsLight({ ...p.card, effects: fx } as ProfileCardData, fx), [p.card, fx]);
  const colors = useMemo(() => fxCardColors(p.card, getProfileCardEffects(p.card)), [p.card]);
  const ix = useCardInteractions(fx, face as React.RefObject<HTMLElement | null>, true);
  const ink = readableOn(look.color, look.bg);
  // Corners: today's (commentsBox.radius or the card's) unless a Premium theme the owner may use sets its own.
  const themed = !!cleanPocket(p.card.pocket).t && (ownerPremium || !!pk?.trying);
  const radius = themed && pk ? pk.look.radius : look.radius;

  // Where it sits: centered on the card, the wall's fixed size, scaled down only to fit the screen.
  useLayoutEffect(() => {
    const place = () => {
      const top0 = p.top ?? 0;
      const vw = window.innerWidth - (p.right ?? 0), vh = window.innerHeight - (p.bottom ?? 0) - top0;
      const scale = Math.min(1, (vw - 24) / WALL_W, (vh - 32) / WALL_H);
      const width = WALL_W * scale, height = WALL_H * scale;
      const r = p.getCard()?.getBoundingClientRect();
      // Phones: centered on the free screen (the same size and place on every card, mine included); computers: on the card.
      const phone = window.innerWidth < 700;
      const cx = r && !phone ? r.left + r.width / 2 : vw / 2, cy = r && !phone ? r.top + r.height / 2 : top0 + vh / 2;
      const n = {
        scale,
        left: Math.round(Math.max(12, Math.min(vw - width - 12, cx - width / 2))),
        top: Math.round(top0 + Math.max(16, Math.min(vh - height - 16, cy - top0 - height / 2))),
      };
      setBox(b => (b && b.left === n.left && b.top === n.top && b.scale === n.scale ? b : n));
    };
    place();
    // The room behind can move after a side panel opens or closes (the editor re-centers it, sometimes animated): follow
    // the card for a moment, and on any scroll, so the back never stays off the card (2026-12-21 bug: it stayed shifted
    // left after closing a side menu). One read per frame, only while it settles.
    let raf = 0, until = performance.now() + 900;
    const follow = () => { place(); raf = performance.now() < until ? requestAnimationFrame(follow) : 0; };
    raf = requestAnimationFrame(follow);
    const later = () => { until = performance.now() + 300; if (!raf) raf = requestAnimationFrame(follow); };
    window.addEventListener("resize", later);
    const settled = (e: Event) => { if (!shell.current?.contains(e.target as Node)) later(); };
    window.addEventListener("scroll", settled, true);
    window.addEventListener("transitionend", settled, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", later); window.removeEventListener("scroll", settled, true); window.removeEventListener("transitionend", settled, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.right, p.bottom, p.top]);

  // Open: the card turns away, then the back turns in.
  useEffect(() => {
    const el = p.getCard();
    const ms = reduced() ? 1 : TURN_MS;
    cardAnim.current = el ? turn(el, 0, 90, ms, "cubic-bezier(.55,0,.9,.45)", true) : null;
    // Turned away = asleep: no animations, nothing drawn (frees the GPU on phones).
    const sleep = window.setTimeout(() => { if (el && !closingRef.current) { el.setAttribute("data-fx-paused", ""); el.style.visibility = "hidden"; } }, ms + 20);
    const t = window.setTimeout(() => {
      setPhase("shown");
      if (shell.current) turn(shell.current, -90, 0, reduced() ? 1 : TURN_MS + 60, "cubic-bezier(.12,.6,.3,1)", false);
      shell.current?.focus({ preventScroll: true });
    }, ms);
    // Closed before that: the card must not be left hidden.
    return () => { window.clearTimeout(t); window.clearTimeout(sleep); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
    const ms = reduced() ? 1 : TURN_MS;
    const a = shell.current ? turn(shell.current, 0, -90, ms, "cubic-bezier(.55,0,.9,.45)", true) : null;
    let done = false;
    const back = () => {
      if (done) return;
      done = true;
      const el = p.getCard();
      if (el) { el.style.visibility = ""; el.removeAttribute("data-fx-paused"); }
      cardAnim.current?.cancel();
      cardAnim.current = null;
      if (el) turn(el, 90, 0, reduced() ? 1 : TURN_MS + 60, "cubic-bezier(.12,.6,.3,1)", false);
      p.onClosed();
    };
    // The timer: an animation the browser drops (hidden tab, power saving) must not leave the back open for good.
    if (a) { a.onfinish = back; window.setTimeout(back, ms + 400); } else back();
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

  return (
    <div ref={shell} tabIndex={-1} data-mnemo-ui="" data-export-skip="" data-wall-panel="" role="dialog" aria-label={`Muro de @${p.ownerHandle}`}
      onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      onWheel={e => e.stopPropagation()}
      style={{ position: "fixed", zIndex: 2147481500, left: box.left, top: box.top, width: WALL_W * box.scale, height: WALL_H * box.scale, outline: "none",
        visibility: phase === "in" ? "hidden" : "visible" }}>
      <div ref={face}
        onMouseMove={ix.onMouseMove} onMouseEnter={ix.onMouseEnter} onMouseLeave={ix.onMouseLeave}
        style={{ position: "absolute", left: 0, top: 0, width: WALL_W, height: WALL_H, transform: `scale(${box.scale})`, transformOrigin: "0 0" }}>
        <CardLayers cardId={`${p.card.id}-wall`} effects={fx} borderRadius={radius} lightCard={light} cardW={WALL_W} cardH={WALL_H} cardColors={colors} entering={false}>
          <div style={{ position: "absolute", inset: 0, borderRadius: radius, overflow: "hidden", display: "flex", flexDirection: "column",
            color: ink, font: `500 14px ${UI_FONT}` }}>
            {look.bgImage && (!pk || pk.look.wallpaper === "own") && (
              <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none",
                background: light ? "linear-gradient(rgba(255,255,255,.35), rgba(255,255,255,.6))" : "linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,.62))" }} />
            )}
            {/* Pocket OS (2026-12-14): the back is the owner's phone. */}
            <PocketOS card={p.card} ownerUserId={p.ownerUserId} ownerHandle={p.ownerHandle} own={own}
              ownerPremium={ownerPremium} ownerPlayer={p.ownerPlayer} w={w} count={count}
              wallInk={ink} wallBg={look.bg} wallAccent={look.accent} backLight={light} newTab={p.newTab}
              resources={p.resources ?? []} onDeleteResource={p.onDeleteResource}
              onPatch={own ? p.onPatch : undefined} onUploadSong={own ? p.onUploadSong : undefined}
              onFlip={close} onLook={onLook}
              startApp={p.startApp ?? (p.startTab === "resources" ? "board" : p.startTab === "settings" && own ? "settings" : undefined)} startKey={p.startKey} />
          </div>
        </CardLayers>
      </div>
    </div>
  );
}
