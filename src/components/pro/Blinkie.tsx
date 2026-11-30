"use client";
/**
 * Blinkie engine (Pro v2, 2026-11-30): a retro badge (150×20 blinkie, 88×31 button, 234×60 banner) drawn ONLY with CSS
 * from a tiny JSON — no image, nothing uploaded, nothing stored but the JSON. Scales to any size without blur: every
 * measure is in `em`, and 1em = one design pixel (container query units, px fallback on old Safari).
 * Animations run only while the post is on screen (`live`), and never with "reduce motion".
 */
import React, { useEffect } from "react";
import { BLINKIE_SIZE, type Blinkie as B } from "@/lib/proCore";
import { ensureGoogleFont, ensureFont } from "@/lib/gothicFonts";
import Sym from "./Sym";

export const BLINKIE_FONT_CSS: Record<B["font"], { css: string; g?: string; gothic?: string; em: number; cw: number }> = {
  // em = text size in design px for a 20px-high blinkie; cw = average glyph width / size (to shrink long text)
  pixel: { css: "'Silkscreen', monospace", g: "Silkscreen", em: 9, cw: 0.78 },
  chunky: { css: "'Press Start 2P', monospace", g: "Press+Start+2P", em: 7, cw: 1 },
  terminal: { css: "'VT323', monospace", g: "VT323", em: 15, cw: 0.5 },
  tahoma: { css: "Tahoma, Verdana, 'DejaVu Sans', sans-serif", em: 10, cw: 0.56 },
  gothic: { css: "'UnifrakturMaguntia', serif", gothic: "UnifrakturMaguntia", em: 13, cw: 0.55 },
  cute: { css: "'Pixelify Sans', sans-serif", g: "Pixelify+Sans:wght@500", em: 11, cw: 0.6 },
};

function bgCss(b: B["bg"]): string {
  const a = b.a, c = b.b ?? "#ffffff";
  switch (b.kind) {
    case "gradient": return `linear-gradient(90deg, ${a}, ${c})`;
    case "stripes": return `repeating-linear-gradient(135deg, ${a} 0 3em, ${c} 3em 6em)`;
    case "checker": return `repeating-conic-gradient(${a} 0 25%, ${c} 0 50%) 0 0 / 6em 6em`;
    case "dots": return `radial-gradient(${c} 0.9em, transparent 1.2em) 0 0 / 5em 5em, ${a}`;
    case "stars": return `radial-gradient(${c} 0.6em, transparent 0.9em) 2em 3em / 13em 9em, radial-gradient(${c} 0.45em, transparent 0.7em) 9em 1em / 17em 11em, radial-gradient(${c} 0.5em, transparent 0.8em) 5em 7em / 11em 13em, ${a}`;
    case "glitter": return `radial-gradient(#ffffff 0.35em, transparent 0.6em) 0 0 / 3.5em 4em, radial-gradient(${c} 0.4em, transparent 0.7em) 1.7em 2em / 4em 3.5em, ${a}`;
    default: return a;
  }
}
function borderCss(bd: B["border"]): React.CSSProperties {
  const c = bd.color;
  switch (bd.style) {
    case "none": return {};
    case "dotted": return { border: `1em dotted ${c}` };
    case "double": return { border: `3em double ${c}` };
    case "pixel": return { boxShadow: `inset 0 0 0 1em ${c}, inset 0 0 0 2em #ffffff66` };
    case "glow": return { border: `1em solid ${c}`, boxShadow: `0 0 4em ${c}, inset 0 0 3em ${c}88` };
    default: return { border: `1em solid ${c}` };
  }
}
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

/** One blinkie. `width` = CSS width (defaults to its design size × scale); it never exceeds its container. */
export default function Blinkie({ b, scale = 1, live = false, style }: { b: B; scale?: number; live?: boolean; style?: React.CSSProperties }) {
  const [W, H] = BLINKIE_SIZE[b.kind];
  const f = BLINKIE_FONT_CSS[b.font];
  useEffect(() => { if (f.g) ensureGoogleFont(f.g); if (f.gothic) ensureFont(f.gothic); }, [f]);
  // Text size: the font's size for this height, shrunk so the text fits (marquee scrolls instead).
  const icons = (b.l ? 1 : 0) + (b.r ? 1 : 0);
  const base = f.em * (b.kind === "banner" ? 2.4 : b.kind === "button" ? 1.05 : 1);
  const room = W * 0.9 - icons * base * 1.3;
  const len = Math.max(1, [...b.text].length);
  // Buttons (88×31) wrap long text into two lines, like the classics.
  const twoLines = b.kind === "button" && b.anim !== "marquee" && len * f.cw * base > room;
  const fs = b.anim === "marquee" ? base
    : twoLines ? Math.max(4, Math.min(H * 0.36, (room * 1.9) / (len * f.cw)))
    : Math.max(4, Math.min(base, room / (len * f.cw)));
  const shadow = lum(b.ink) > 0.55 ? "rgba(0,0,0,.55)" : "rgba(255,255,255,.55)";
  const icon = (s: string) => <span className="blk__i" style={{ fontSize: `${base * 1.15}em`, display: "inline-flex" }}><Sym s={s} /></span>;
  return (
    <span className="blkw" style={{ width: W * scale, maxWidth: "100%", ["--blk-u" as string]: `${scale}px`, ["--blk-w" as string]: W, ...style }}>
      <span className={`blk blk--${b.anim}`} data-pa={live ? "" : undefined} role="img" aria-label={b.text || "blinkie"}
        style={{ aspectRatio: `${W} / ${H}`, background: bgCss(b.bg), color: b.ink, fontFamily: f.css, ...borderCss(b.border),
          justifyContent: b.anim === "marquee" ? "flex-start" : "center" }}>
        {b.anim === "sparkle" && <span className="blk__sp" aria-hidden />}
        {b.anim === "scan" && <span className="blk__scan" aria-hidden />}
        {b.anim !== "marquee" && b.l && icon(b.l)}
        <span className="blk__t" style={{ fontSize: `${fs}em`, textShadow: `0.1em 0.1em 0 ${shadow}`, ...(twoLines ? { whiteSpace: "normal", textAlign: "center", lineHeight: 1.05 } : null) }}>
          {b.anim === "marquee" && b.l ? <><Sym s={b.l} />{" "}</> : null}{b.text}{b.anim === "marquee" && b.r ? <>{" "}<Sym s={b.r} /></> : null}
        </span>
        {b.anim !== "marquee" && b.r && icon(b.r)}
      </span>
    </span>
  );
}

/** Templates to start from (a tap loads one; then everything is editable). */
export const BLINKIE_TEMPLATES: Omit<B, "id">[] = [
  { kind: "blinkie", text: "too kawaii to live", font: "pixel", ink: "#ff4fa3", bg: { kind: "solid", a: "#ffe3f1" }, border: { style: "dotted", color: "#ff4fa3" }, anim: "blink", l: "♥" },
  { kind: "blinkie", text: "born to be emo", font: "pixel", ink: "#ffffff", bg: { kind: "checker", a: "#111111", b: "#ff2d7a" }, border: { style: "solid", color: "#000000" }, anim: "none", r: "☠" },
  { kind: "blinkie", text: "dark angel", font: "gothic", ink: "#e8dcf5", bg: { kind: "gradient", a: "#0d0b10", b: "#3a1e57" }, border: { style: "double", color: "#b7a9c9" }, anim: "sparkle", l: "✝", r: "✝" },
  { kind: "blinkie", text: "RAWR XD", font: "chunky", ink: "#000000", bg: { kind: "stripes", a: "#00e5ff", b: "#ff2fa6" }, border: { style: "solid", color: "#000000" }, anim: "bounce" },
  { kind: "blinkie", text: "i ♡ myland", font: "terminal", ink: "#33ff66", bg: { kind: "solid", a: "#000000" }, border: { style: "glow", color: "#33ff66" }, anim: "scan" },
  { kind: "blinkie", text: "star girl", font: "cute", ink: "#ffffff", bg: { kind: "stars", a: "#1a1450", b: "#fff7a8" }, border: { style: "solid", color: "#fff7a8" }, anim: "sparkle", l: "★" },
  { kind: "button", text: "best viewed in myland", font: "pixel", ink: "#00ff66", bg: { kind: "solid", a: "#000000" }, border: { style: "pixel", color: "#9a9a9a" }, anim: "none" },
  { kind: "button", text: "NETSCAPE NOW!", font: "tahoma", ink: "#000080", bg: { kind: "gradient", a: "#c0c0c0", b: "#ffffff" }, border: { style: "pixel", color: "#808080" }, anim: "none", l: "⚡" },
  { kind: "banner", text: "¡¡GRATIS!! visita mi muro", font: "terminal", ink: "#ffff00", bg: { kind: "gradient", a: "#000000", b: "#24006b" }, border: { style: "solid", color: "#ffff00" }, anim: "marquee", l: "✦", r: "✦" },
  { kind: "blinkie", text: "angel energy", font: "tahoma", ink: "#7b6fc9", bg: { kind: "glitter", a: "#f4f1ff", b: "#e8d48a" }, border: { style: "solid", color: "#e8d48a" }, anim: "sparkle", l: "✧", r: "✧" },
];
