"use client";
/**
 * Muro v2 (2026-11-26): a post's text with its animation (brillo, destello,
 * arcoíris, rebote, ola, temblor). One set of keyframes for the whole page;
 * nothing moves with "reduce motion". Rebote / ola animate each letter.
 * 2026-12-23: only while the post is on screen, and by words (not letters) on
 * phones when the text is long — every moving letter is its own layer, and a
 * wall full of "ola" posts made iPhones close the page.
 */
import React, { useEffect, useRef, useState } from "react";
import { contrast, inkOn, type PostFx } from "@/lib/wall";
import { BIG, bits, type MarkSet, type PostMark } from "@/lib/postMarks";
import { fxPieces } from "@/lib/postFxPieces";

const CSS = `
@keyframes mnw-glow{0%,100%{text-shadow:0 0 4px var(--c),0 0 10px var(--c)}50%{text-shadow:0 0 8px var(--c),0 0 22px var(--c)}}
@keyframes mnw-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes mnw-rainbow{0%{filter:hue-rotate(0deg)}100%{filter:hue-rotate(360deg)}}
@keyframes mnw-bounce{0%,100%{transform:translateY(0)}30%{transform:translateY(-.28em)}60%{transform:translateY(0)}}
@keyframes mnw-wave{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-.16em) rotate(-4deg)}75%{transform:translateY(.12em) rotate(4deg)}}
@keyframes mnw-shake{0%,100%{transform:translate(0,0)}20%{transform:translate(-1px,1px)}40%{transform:translate(1px,-1px)}60%{transform:translate(-1px,0)}80%{transform:translate(1px,1px)}}
.mnw-l{display:inline-block;white-space:pre}
.mnw-ta::placeholder{color:var(--ph);opacity:1}
@media (prefers-reduced-motion: reduce){[data-mnw-fx],[data-mnw-fx] .mnw-l{animation:none!important}}
`;
let injected = false;
export function useCss() {
  if (injected || typeof document === "undefined") return;
  injected = true;
  const s = document.createElement("style");
  s.id = "mnemo-post-fx";
  s.textContent = CSS;
  document.head.appendChild(s);
}

/** Links in a post open in a new tab (http / https only; nofollow). */
/** A marked word: bigger, painted or highlighted (its letters always read on the highlight). */
export function markCss(m: MarkSet, unseen = false): React.CSSProperties {
  const big = m.b ? { fontSize: `${BIG}em`, lineHeight: 1.25 } : null;
  if (unseen) return { ...big };
  const color = m.h && (!m.c || contrast(m.c, m.h) < 3) ? inkOn(m.h) : m.c;
  return { ...big, ...(color ? { color, WebkitTextFillColor: color, ["--c" as string]: color } : null), ...(m.h ? { background: m.h, borderRadius: ".14em", padding: "0 .12em", margin: "0 -.12em", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone", textShadow: "none" } : null) };
}
function Marked({ text, from, marks }: { text: string; from: number; marks?: PostMark[] }) {
  if (!marks?.length) return <>{text}</>;
  return <>{bits(text, marks, from).map(b => (b.m ? <span key={b.s} style={markCss(b.m)}>{b.t}</span> : <React.Fragment key={b.s}>{b.t}</React.Fragment>))}</>;
}
const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;
function Linked({ text, marks }: { text: string; marks?: PostMark[] }) {
  const parts = text.split(URL_RE);
  let from = 0;
  const at = parts.map(s => { const x = from; from += s.length; return x; });
  return <>{parts.map((s, i) => (i % 2
    ? <a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}
        style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 2, overflowWrap: "anywhere" }}>{s.replace(/^https?:\/\/(www\.)?/, "")}</a>
    : <Marked key={i} text={s} from={at[i]} marks={marks} />))}</>;
}

/** The texts on screen, in the order they came in: only the first few move, so a page full of effects stays light. */
const turns = new Set<(on: boolean) => void>();
const deal = () => { let left = coarse() ? 3 : 6; turns.forEach(set => set(left-- > 0)); };
/** Whether the text is on screen and has its turn (true where the browser cannot tell). */
function useOnScreen(ref: React.RefObject<HTMLElement | null>, wants: boolean): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !wants) return;
    if (typeof IntersectionObserver === "undefined") { setOn(true); return; }
    const io = new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) turns.add(setOn); else { turns.delete(setOn); setOn(false); } deal(); });
    io.observe(el);
    return () => { io.disconnect(); turns.delete(setOn); deal(); };
  }, [ref, wants]);
  return on;
}
/** 0–1: how bright a color looks. */
const HEX = /^#[0-9a-f]{6}$/i, rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const bright = (c: string) => (HEX.test(c) ? rgb(c).reduce((s, v, i) => s + v * [0.3, 0.59, 0.11][i], 0) / 255 : 0);
/** White, black or grey: turning its hue does nothing, so «Arcoíris» brings its own colors. */
/** A dark letter shines in a lighter tone of itself: pure white would leave a hole in it on a light box. */
const lighter = (c: string) => (HEX.test(c) ? `rgb(${rgb(c).map(v => Math.round(v + (255 - v) * 0.42)).join(", ")})` : "#ffffff");
const grey = (c: string) => HEX.test(c) && Math.max(...rgb(c)) - Math.min(...rgb(c)) < 48;
const rainbow = (c: string) => `linear-gradient(90deg, ${[0, 45, 100, 170, 220, 285, 360].map(h => `hsl(${h} 78% ${bright(c) > 0.5 ? 74 : 38}%)`).join(", ")})`;
const clipped = (image: string): React.CSSProperties => ({ backgroundImage: image, backgroundSize: "200% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", textShadow: "none" });
const coarse = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

/** `plain`: exactly what was typed (no short links), for the box where it is being written. */
export function PostText({ text, fx, color, plain, marks }: { text: string; fx?: PostFx; color: string; plain?: boolean; marks?: PostMark[] }) {
  useCss();
  const ref = useRef<HTMLSpanElement>(null);
  const on = useOnScreen(ref, !!fx);
  const said = plain ? <Marked text={text} from={0} marks={marks} /> : <Linked text={text} marks={marks} />;
  if (!fx) return <span data-no-i18n="">{said}</span>;
  const base = { "--c": color } as React.CSSProperties;
  if (fx === "bounce" || fx === "wave" || fx === "shake") {
    const pieces = fxPieces(text, coarse());
    let from = 0;
    const dress = marks?.length ? pieces.map(p => { const x = from; from += p.t.length; const m = marks.find(k => k.s <= x && x < k.e); return m && markCss(m); }) : null;
    const moving = pieces.filter(p => p.move).length;
    // Long posts: the letters move in short groups so it stays readable and light.
    const step = fx === "shake" ? 0 : Math.max(0.03, Math.min(0.08, 2 / Math.max(1, moving)));
    const words: { p: (typeof pieces)[number]; i: number }[][] = [];
    const letter = (p?: (typeof pieces)[number]) => !!p?.move && !!p.t.trim();
    pieces.forEach((p, i) => { if (letter(p) && letter(pieces[i - 1])) words[words.length - 1].push({ p, i }); else words.push([{ p, i }]); });
    const name = fx === "bounce" ? "mnw-bounce" : fx === "wave" ? "mnw-wave" : "mnw-shake";
    const dur = fx === "bounce" ? 1.2 : fx === "wave" ? 1.6 : 0.35;
    // The pieces stay the same on and off screen (only the animation comes and goes): the post never changes size.
    return (
      <span ref={ref} data-mnw-fx="" aria-label={text} style={base}>
        {words.map(w => {
          const inner = w.map(({ p, i }) => p.t === "\n" ? <br key={i} />
            : !p.move || !p.t.trim() ? <React.Fragment key={i}>{p.t}</React.Fragment>
            : <span key={i} aria-hidden className="mnw-l" style={on || dress?.[i] ? { ...dress?.[i], ...(on ? { animation: `${name} ${dur}s ease-in-out ${(i * step).toFixed(2)}s infinite` } : null) } : undefined}>{p.t}</span>);
          // A word never breaks between two of its letters (one longer than the line still can).
          return w.length > 1 && w.reduce((n, { p }) => n + p.t.length, 0) <= 18 ? <span key={w[0].i} style={{ whiteSpace: "nowrap" }}>{inner}</span> : <React.Fragment key={w[0].i}>{inner}</React.Fragment>;
        })}
      </span>
    );
  }
  if (fx === "glow") return <span ref={ref} data-mnw-fx="" style={{ ...base, animation: on ? "mnw-glow 2.2s ease-in-out infinite" : undefined }}>{said}</span>;
  if (fx === "rainbow" && grey(color)) return <span ref={ref} data-mnw-fx="" style={{ ...base, ...clipped(rainbow(color)), animation: on ? "mnw-shimmer 7s linear infinite" : undefined }}>{said}</span>;
  if (fx === "rainbow") return <span ref={ref} data-mnw-fx="" style={{ ...base, display: "inline", animation: on ? "mnw-rainbow 4s linear infinite" : undefined }}>{said}</span>;
  // shimmer: a band sweeps over the text — of light, or see-through when the letters are already white.
  return (
    <span ref={ref} data-mnw-fx="" style={{ ...base, ...clipped(`linear-gradient(100deg, ${color} 40%, ${bright(color) > 0.82 ? `${color}40` : bright(color) < 0.42 ? lighter(color) : "#ffffff"} 50%, ${color} 60%)`),
      animation: on ? "mnw-shimmer 2.6s linear infinite" : undefined }}>{marks?.length ? <Marked text={text} from={0} marks={marks} /> : text}</span>
  );
}

/** The six animations as tiny previews for the picker (icons over words). */
export const FX_LABEL: Record<PostFx, string> = {
  glow: "Brillo", shimmer: "Destello", rainbow: "Arcoíris", bounce: "Rebote", wave: "Ola", shake: "Temblor",
};
/** The picker writes each name moving (letter by letter, out of the translator's reach). */
export const FX_LABEL_EN: Record<PostFx, string> = {
  glow: "Glow", shimmer: "Shine", rainbow: "Rainbow", bounce: "Bounce", wave: "Wave", shake: "Shake",
};
