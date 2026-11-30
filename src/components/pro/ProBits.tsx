"use client";
/**
 * myLand Pro (2026-11-30): what others SEE of a Pro member — badge, post box, photo ring, name with the card's look.
 * Animations are subtle and cheap (src/styles/pro.css): they run only on screen and only MAX_ANIMATED at once.
 */
import React, { useEffect, useRef, useState } from "react";
import { FOUNDER_BADGE, PRO_BADGE, proOf, serialLabel, type AvatarRing, type PostBox, type ProInfo } from "@/lib/proCore";
import { getFontStyle } from "@/lib/fontList";
import { readableOn } from "@/lib/wall";
import { ensureFont } from "@/lib/gothicFonts";

// ── Only a few animated at once, only while visible ──────────────────────────
const MAX_ANIMATED = 4;
const running = new Set<Element>();
const waiting = new Set<Element>();
const setters = new WeakMap<Element, (on: boolean) => void>();
let io: IntersectionObserver | null = null;
function pump() {
  for (const el of [...waiting]) {
    if (running.size >= MAX_ANIMATED) break;
    waiting.delete(el); running.add(el); setters.get(el)?.(true);
  }
}
function observer() {
  if (io || typeof IntersectionObserver === "undefined") return io;
  io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) { if (!running.has(e.target)) waiting.add(e.target); }
      else { waiting.delete(e.target); if (running.delete(e.target)) setters.get(e.target)?.(false); }
    }
    pump();
  }, { threshold: 0.2 });
  return io;
}
/** true while this element may animate (on screen and inside the cap). */
export function useBoxAnim(ref: React.RefObject<HTMLElement | null>, wants: boolean): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !wants) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const o = observer();
    if (!o) return;
    setters.set(el, setOn);
    o.observe(el);
    return () => { o.unobserve(el); waiting.delete(el); if (running.delete(el)) pump(); setters.delete(el); setOn(false); };
  }, [ref, wants]);
  return on;
}

// ── Badge ────────────────────────────────────────────────────────────────────
export function ProBadge({ pro, size = 16, serial }: { pro: ProInfo | null | undefined; size?: number; serial?: boolean }) {
  if (!pro || pro.prefs.badgeHidden) return null;
  const founder = pro.tier === "founder";
  const label = founder ? `Fundador ${serialLabel(pro.serial)}` : "Pro";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, flex: "none" }} title={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pbadge" src={founder ? FOUNDER_BADGE : PRO_BADGE} alt={label} width={size} height={size} draggable={false} />
      {serial && founder && pro.serial ? <span style={{ font: `800 ${Math.round(size * 0.62)}px system-ui, sans-serif`, color: "#d9a821", letterSpacing: ".02em" }}>{serialLabel(pro.serial)}</span> : null}
    </span>
  );
}

// ── Post box ─────────────────────────────────────────────────────────────────
const RADIUS: Record<NonNullable<PostBox["shape"]>, (r: number) => string> = {
  bubble: r => `${r}px ${r}px ${r}px 5px`,
  round: r => `${r}px`,
  square: () => "4px",
};

/** The bubble of a post: the free look (style) plus, for Pro, the box they designed. */
export function PostBox({ box, base, children, onPointerUp, defaultShape = "bubble", inner, under }: {
  /** Drawn inside the box, under the content (a roaming pet). */
  under?: React.ReactNode;
  box: PostBox | undefined;
  defaultShape?: NonNullable<PostBox["shape"]>;
  /** Style of the content wrapper (e.g. flex for the whole-post box). */
  inner?: React.CSSProperties;
  /** The normal bubble look (padding, colors, font…). */
  base: React.CSSProperties;
  children: React.ReactNode;
  onPointerUp?: React.PointerEventHandler<HTMLDivElement>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const fx = box?.fx ?? [];
  const animated = !!box && (box.frame === "spin" || fx.length > 0);
  const on = useBoxAnim(ref, animated);
  if (!box) return <div onPointerUp={onPointerUp} style={under ? { ...base, position: "relative" } : base}>{under}{under ? <span style={{ position: "relative", zIndex: 2, display: "block", ...inner }}>{children}</span> : children}</div>;
  const f1 = box.frameColor ?? "#ff5fd2", f2 = box.frameColor2 ?? "#8a7bff";
  const own = base.background as string | undefined;
  // Vidrio = the post's own color, see-through (the text keeps its contrast on any wall).
  const bg = box.bg?.kind === "gradient" && box.bg.color
    ? `linear-gradient(${box.bg.angle ?? 135}deg, ${box.bg.color}, ${box.bg.to ?? box.bg.color})`
    : box.bg?.kind === "glass" ? `color-mix(in srgb, ${own ?? "#16141c"} 62%, transparent)`
    : box.bg?.color ?? own;
  const r = box.radius ?? 16;
  const frame = box.frame && box.frame !== "none" ? box.frame : null;
  const cls = ["pbox", frame && `pbox--${frame}`, box.shadow && "pbox--shadow"].filter(Boolean).join(" ");
  // The text stays readable on the box's own background (solid / gradient: its first color).
  const underBg = box.bg?.kind === "color" || box.bg?.kind === "gradient" ? box.bg.color : undefined;
  const textColor = underBg && typeof base.color === "string" && /^#[0-9a-fA-F]{6}$/.test(base.color) ? readableOn(base.color, underBg) : base.color;
  const style: React.CSSProperties = {
    ...base,
    color: textColor,
    background: frame === "spin" ? undefined : bg,
    borderRadius: RADIUS[box.shape ?? defaultShape](r), borderTopLeftRadius: undefined,
    // The box decides its own edge: no "melts into the wall" outline.
    boxShadow: undefined,
    ...(box.bg?.kind === "glass" ? { boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,255,255,.18)" } : null),
    ["--pf1" as string]: f1, ["--pf2" as string]: f2, ["--pbg" as string]: bg ?? "#16141c",
  };
  return (
    <div ref={ref} className={cls} data-pa={on ? "" : undefined} onPointerUp={onPointerUp} style={style}>
      {fx.includes("breathe") && <span className="pbox__halo" aria-hidden />}
      {fx.includes("holo") && <span className="pbox__holo" aria-hidden />}
      {fx.includes("shine") && <span className="pbox__shine" aria-hidden />}
      {under}
      <span className="pbox__t" style={inner}>{children}</span>
    </div>
  );
}

// ── Photo ring (Founder) ─────────────────────────────────────────────────────
const RING_DEFAULT: Record<AvatarRing["style"], string[]> = {
  gradient: ["#ff5fd2", "#8a7bff", "#5fe1ff", "#c6f432"],
  glow: ["#ffffff"],
  neon: ["#00ffd5"],
  gold: ["#7a5a12", "#ffe58a", "#b58a1d", "#fff3c4"],
};
export function RingAvatar({ ring, size, children }: { ring: AvatarRing | undefined; size: number; children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const moving = !!ring && ring.motion !== "still" && !!ring.motion;
  const on = useBoxAnim(ref, moving);
  if (!ring) return <>{children}</>;
  const w = ring.width ?? 3;
  const cs = ring.colors?.length ? ring.colors : RING_DEFAULT[ring.style];
  const paint = ring.style === "gradient" ? `conic-gradient(${[...cs, cs[0]].join(", ")})`
    : ring.style === "gold" ? `linear-gradient(135deg, ${cs.join(", ")})`
    : ring.style === "neon" ? `conic-gradient(${cs[0]}, transparent 25%, ${cs[0]} 50%, transparent 75%, ${cs[0]})`
    : cs[0];
  return (
    <span ref={ref} className={`pring pring--${ring.style} pring--${ring.motion ?? "still"}`} data-pa={on ? "" : undefined}
      style={{ width: size + w * 2, height: size + w * 2, ["--pr" as string]: paint, ["--prc" as string]: cs[0] }}>
      <span style={{ borderRadius: "50%", overflow: "hidden", display: "grid", lineHeight: 0 }}>{children}</span>
    </span>
  );
}

// ── Name with the card's look (Founder) ──────────────────────────────────────
export function ProName({ text, look, fallback }: { text: string; look: { font?: string; colors?: string[]; color?: string } | undefined; fallback: React.CSSProperties }) {
  useEffect(() => { if (look?.font) ensureFont(look.font); }, [look?.font]);
  if (!look) return <span style={fallback}>{text}</span>;
  const style: React.CSSProperties = { ...fallback, fontFamily: look.font ? getFontStyle(look.font) : fallback.fontFamily };
  if (look.colors && look.colors.length >= 2) {
    Object.assign(style, { backgroundImage: `linear-gradient(90deg, ${look.colors.join(", ")})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" });
  } else if (look.color) style.color = look.color;
  return <span style={style}>{text}</span>;
}

/** Someone's Pro (tier, number, choices) from the public table — null when not Pro. */
export function useProOf(userId: string | null | undefined): ProInfo | null {
  const [pro, setPro] = useState<ProInfo | null>(null);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    import("@/lib/supabase/client").then(({ createClient }) =>
      createClient().from("pro_members").select("tier, serial, prefs, until").eq("user_id", userId).maybeSingle()
        .then(({ data }) => {
          const until = (data as { until?: string | null } | null)?.until;
          if (alive) setPro(data && (!until || Date.parse(until) > Date.now()) ? proOf(data) : null);
        }, () => {}));
    return () => { alive = false; };
  }, [userId]);
  return pro;
}
