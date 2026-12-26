"use client";
/** Draws a box of artBoxes.ts around a post: background, ornaments (they may hang out of the edge) and the words on top. */
import React from "react";
import { artBox, type ArtId, type ArtLayer, type ArtPic } from "@/lib/artBoxes";

const size = (w: ArtPic["w"]) => (typeof w === "number" ? `${w}px` : `clamp(${w[0]}px, ${w[1]}cqi, ${w[2]}px)`);
function layerCss(l: ArtPic): React.CSSProperties {
  const url = `url(/cajas/${l.img}.webp)`, x = l.dx ?? 0, y = l.dy ?? 0, o = { opacity: l.opacity, filter: l.filter };
  if (l.at === "frame") return { ...o, inset: -(l.out ?? 0), border: `${l.w}px solid transparent`, borderImage: `${url} ${l.slice} / ${l.w}px ${l.repeat ?? "stretch"}` };
  if (l.at === "xt" || l.at === "xb") {
    const top = l.at === "xt";
    return { ...o, left: 0, right: 0, height: 128, [top ? "top" : "bottom"]: y, background: `${url} ${top || l.flip?.includes("Y") ? "0 0" : "0 100%"} / ${l.w}px auto repeat-x`, transform: l.flip };
  }
  const side = l.at === "t" || l.at === "b" ? { left: "50%", marginLeft: `calc(${size(l.w)} / -2 + ${x}px)` } : { [l.at.endsWith("l") ? "left" : "right"]: x };
  return { ...o, width: size(l.w), [l.at.startsWith("t") ? "top" : "bottom"]: y, ...side, transform: l.flip };
}

const light = (c: string) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 150;

export function ArtBox({ id, variant = 0, live, compact, pet, children }: { id: ArtId; variant?: number; live?: boolean; compact?: boolean; pet?: React.ReactNode; children: React.ReactNode }) {
  const b = artBox(id)!, v = b.variants[variant] ?? b.variants[0];
  const [t, s, bt] = compact ? b.pad.map(n => Math.round(n * 0.72)) : b.pad;
  const strip = (l: ArtPic) => l.at === "xt" || l.at === "xb", bgRadius = b.shape ? undefined : b.radius ?? 0;
  const draw = (l: ArtLayer, i: number) => l.at === "css"
    ? <span key={i} className={`abx__l ${l.cls.split(" ").map(c => `abx-${c}`).join(" ")}`} style={l.style}><i /><i /><i /></span>
    : l.at === "frame" || strip(l)
      ? <span key={i} className="abx__l" style={{ ...layerCss(l), ...(strip(l) ? { borderRadius: b.radius ?? 0 } : null) }} />
      : <img key={i} className="abx__l" src={`/cajas/${l.img}.webp`} alt="" decoding="async" loading="lazy" draggable={false} style={layerCss(l)} />;
  const over = (l: ArtLayer) => l.at !== "css" && !!l.over;
  return (
    <div className={`pth abx${light(v.ink ?? b.ink) ? " abx--lit" : b.halo ? " abx--halo" : ""}`} data-art={id} data-pa={live ? "" : undefined} style={{ padding: `${t}px ${s}px ${bt}px`, borderRadius: b.radius ?? 0, color: v.ink ?? b.ink }}>
      <span className="abx__art" aria-hidden style={{ filter: v.filter }}>
        <span className={`abx__bg${b.shape ? ` abx__bg--${b.shape}` : ""}`} style={{ inset: b.inset, background: b.bg, borderRadius: bgRadius, border: b.border, boxShadow: [b.shadow, b.glow].filter(Boolean).join(", ") || undefined }} />
        {b.layers.filter(l => !over(l)).map(draw)}
      </span>
      {pet}
      {/* The panel is painted apart, under the variant's filter: the words keep the exact color they were given. */}
      <div className={`pth__in${b.glass || b.panel ? " abx__glass" : ""}`} style={b.glass || b.panel ? { padding: b.panel?.padding, borderRadius: b.panel?.borderRadius ?? (typeof b.radius === "number" ? Math.max(0, b.radius - 6) : 0), transform: b.panel?.transform } : undefined}>
        {(b.glass || b.panel) && <span className="abx__pane" aria-hidden style={{ background: b.glass, ...b.panel, padding: undefined, transform: undefined, filter: v.filter }} />}
        {children}
      </div>
      {b.layers.some(over) && <span className="abx__art abx__art--over" aria-hidden style={{ filter: v.filter }}>{b.layers.filter(over).map(draw)}</span>}
    </div>
  );
}
