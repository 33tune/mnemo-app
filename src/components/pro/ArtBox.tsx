"use client";
/** Draws a box of artBoxes.ts around a post: background, ornaments (they may hang out of the edge) and the words on top. */
import React from "react";
import { artBox, inkSize, type ArtId, type ArtInk, type ArtLayer, type ArtMarco, type ArtMove, type ArtPic } from "@/lib/artBoxes";

const moving = (m: ArtMove | undefined) => (m ? ` abx-m abx-m--${m[0]}` : "");
const timing = (m: ArtMove | undefined): React.CSSProperties => (m ? { animationDuration: m[1] ? `${m[1]}s` : undefined, animationDelay: m[2] ? `${m[2]}s` : undefined } : {});
const size = (w: ArtPic["w"]) => (typeof w === "number" ? `${w}px` : `clamp(${w[0]}px, ${w[1]}cqi, ${w[2]}px)`);
function layerCss(l: ArtPic, tone?: string): React.CSSProperties {
  const url = `url(/temas/${l.img}.webp)`, x = l.dx ?? 0, y = l.dy ?? 0, o = { opacity: l.opacity, filter: [l.filter, tone, l.flat || l.at === "frame" ? "" : "drop-shadow(2px 3px 0 rgba(0, 0, 0, .34))"].filter(Boolean).join(" ") || undefined, ...timing(l.move) };
  if (l.at === "frame") return { ...o, inset: -(l.out ?? 0), border: "1px solid transparent", borderImage: `${url} ${l.slice} / ${size(l.h ?? l.w)} ${size(l.w)} ${size(l.hb ?? l.h ?? l.w)} ${l.repeat ?? "stretch"}` };
  if (l.at === "xt" || l.at === "xb") {
    const top = l.at === "xt";
    // The wind needs one more repeat hidden at the side: it slides exactly that and starts again without a jump.
    return { ...o, left: 0, right: l.move?.[0] === "wind" ? -Number(l.w) : 0, ["--w" as string]: `${l.w}px`, height: typeof l.h === "number" ? l.h : 128, [top ? "top" : "bottom"]: y, background: `${url} ${top || l.flip?.includes("Y") ? "0 0" : "0 100%"} / ${l.w}px auto repeat-x`, transform: l.flip };
  }
  const side = l.at === "t" || l.at === "b" ? { left: "50%", marginLeft: `calc(${size(l.w)} / -2 + ${x}px)` } : { [l.at.endsWith("l") ? "left" : "right"]: x };
  return { ...o, width: size(l.w), [l.at.startsWith("t") ? "top" : "bottom"]: y, ...side, transform: l.flip };
}

const cells = (n: number) => `calc(var(--px) * ${n})`;
/** One ink: the drawing is a mask over its color, at a whole number of pixels per cell. */
function inkCss(l: ArtInk): React.CSSProperties {
  const [w, h] = inkSize(l.svg), url = `url(/temas/ink/${l.svg}.svg)`, x = l.rep?.includes("x"), y = l.rep?.includes("y");
  const at = `${url} 0 ${l.y[0] === "b" ? "100%" : "0"} / ${cells(w)} ${cells(h)} ${x && y ? "repeat" : x ? "repeat-x" : y ? "repeat-y" : "no-repeat"}`;
  return {
    ...(l.raw ? { background: at } : { backgroundColor: `var(--c${l.c})`, WebkitMask: at, mask: at }),
    ...(x ? { left: 0, right: 0 } : l.x[0] === "c" ? { left: "50%", marginLeft: cells(l.x[1] - w / 2), width: cells(w) } : { [l.x[0] === "l" ? "left" : "right"]: cells(l.x[1]), width: cells(w) }),
    ...(y && !l.rows ? { top: 0, bottom: 0 } : { [l.y[0] === "t" ? "top" : "bottom"]: cells(l.y[1]), height: cells(h * (l.rows ?? 1)) }),
    opacity: l.soft, transform: l.flip, ...timing(l.move),
  };
}

const fcells = (n: number) => `calc(var(--fp) * ${n})`;
const three = (c: number[], of: (n: number) => string | number) => c.map(of).join(" ");
/** A cut frame: its corners and plain sides, and over them the whole ornaments that fit. The browser does all of it: nothing is measured. */
function marco(l: ArtMarco, tone: string | undefined, k: number) {
  const cls = `abx__l abx-marco${l.smooth ? " abx-marco--fine" : ""}`;
  const edge = (img: string, c: number[], repeat: string): React.CSSProperties => ({ filter: tone, borderImage: `url(/temas/${img}.webp) ${three(c, n => n * 3)} / ${three(c, fcells)} ${repeat}` });
  return (
    <React.Fragment key={k}>
      {!l.loose && <span className={cls} style={edge(`mc_${l.img}`, l.cut, l.tile ? "round" : "stretch round")} />}
      {l.orn && <span className={cls} style={edge(`mc_${l.img}_o`, l.orn, "space")} />}
      {l.one && <span className="abx__l abx-marco abx-marco--one" style={{ filter: tone, width: fcells(l.one[0]), height: fcells(l.one[1]), marginLeft: fcells(-l.one[0] / 2), backgroundImage: `url(/temas/mc_${l.img}_1.webp)` }} />}
    </React.Fragment>
  );
}

const light = (c: string) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 150;

export function ArtBox({ id, variant = 0, live, compact, pet, photo, children }: { id: ArtId; variant?: number; live?: boolean; compact?: boolean; pet?: React.ReactNode; /** A picture that is all the post: it goes where the background was, under the frame. */ photo?: React.ReactNode; children: React.ReactNode }) {
  const b = artBox(id)!, v = b.variants[variant] ?? b.variants[0];
  const [t, s, bt] = compact ? b.pad.map(n => Math.round(n * 0.72)) : b.pad;
  const m = b.marco, tallest = m && b.layers.find((l): l is ArtMarco => l.at === "marco")!.cut;
  const strip = (l: ArtPic) => l.at === "xt" || l.at === "xb";
  const bgRadius = b.shape ? undefined : b.radius ?? 0;
  // Each layer takes the tone by itself: a filter around all of them would be worked out again on every frame of whatever moves inside.
  const tone = v.filter;
  const draw = (l: ArtLayer, i: number): React.ReactNode => l.at === "marco" ? marco(l, tone, i) : l.at === "ink" ? <span key={i} className={`abx__l${moving(l.move)}`} style={inkCss(l)} /> : l.at === "css"
    ? <span key={i} className={`abx__l ${l.cls.split(" ").map(c => `abx-${c}`).join(" ")}`} style={{ ...l.style, filter: tone }}><i /><i /><i /></span>
    : l.at === "frame" || strip(l)
      ? strip(l) && l.move?.[0] === "wind"
        ? <span key={i} className="abx__clip" style={{ borderRadius: b.radius ?? 0 }}><span className={`abx__l${moving(l.move)}`} style={layerCss(l, tone)} /></span>
        : <span key={i} className={`abx__l${moving(l.move)}`} style={{ ...layerCss(l, tone), ...(strip(l) ? { borderRadius: b.radius ?? 0 } : null) }} />
      : <img key={i} className={`abx__l${moving(l.move)}`} src={`/temas/${l.img}.webp`} alt="" decoding="async" loading="lazy" draggable={false} style={layerCss(l, tone)} />;
  const over = (l: ArtLayer) => !!l.over;
  const pane = !photo && !!(b.glass || b.panel);
  return (
    <div className={`pth abx${b.room ? ` abx--ink${b.center ? " abx--center" : ""}` : light(v.ink ?? b.ink) ? " abx--lit" : b.halo ? " abx--halo" : ""}`} data-art={id} data-marco={m?.grow} data-pa={live ? "" : undefined} style={{ ...Object.fromEntries((v.pal ?? []).map((c, i) => [`--c${i}`, c])), padding: photo || b.room || m ? 0 : `${t}px max(12px, min(${s}px, ${(s / 3).toFixed(1)}%)) ${bt}px`, borderRadius: b.radius ?? 0, color: v.ink ?? b.ink }}>
      {b.aura && <span className={`abx__art abx-aura abx-aura--${b.aura[0]}`} aria-hidden style={{ inset: m ? fcells(m.bg) : b.inset, borderRadius: bgRadius, filter: tone, ["--au" as string]: b.aura[1] }} />}
      <span className="abx__art" aria-hidden>
        <span className={`abx__bg${b.shape ? ` abx__bg--${b.shape}` : ""}`} style={{ inset: m ? fcells(m.bg) : b.inset, background: b.bg, filter: tone, borderRadius: bgRadius, border: b.border, boxShadow: [b.shadow, b.glow].filter(Boolean).join(", ") || undefined }}>
          {m && b.bg.startsWith("url") && <><i /><i /><i /></>}
        </span>
        {photo && !b.photo && <span className={`abx__bg abx__photo${b.shape ? ` abx__bg--${b.shape}` : ""}`} style={{ inset: m?.mat ? three(m.mat, fcells) : m ? fcells(m.bg) : b.inset, borderRadius: bgRadius, border: b.border }}>{photo}</span>}
        {b.layers.filter(l => !over(l)).map(draw)}
        {photo && b.photo && <span className="abx__bg abx__photo" style={{ inset: b.photo[0], borderRadius: b.photo[1] }}>{photo}</span>}
      </span>
      {pet}
      {/* The panel is painted apart, under the variant's filter: the words keep the exact color they were given. */}
      <div className={`pth__in${pane ? " abx__glass" : ""}`} style={photo ? undefined : m ? { margin: `${three(m.room, fcells)}`, minHeight: fcells(tallest![0] + tallest![2] - m.room[0] - m.room[2]) } : pane || b.room ? { margin: b.room?.map(cells).join(" "), padding: b.panel?.padding, borderRadius: b.panel?.borderRadius ?? (typeof b.radius === "number" ? Math.max(0, b.radius - 6) : 0), transform: b.panel?.transform } : undefined}>
        {pane && <span className="abx__pane" aria-hidden style={{ background: b.glass, ...b.panel, padding: undefined, transform: undefined, filter: v.filter }} />}
        {children}
      </div>
      {b.layers.some(over) && <span className="abx__art abx__art--over" aria-hidden>{b.layers.filter(over).map(draw)}</span>}
    </div>
  );
}
