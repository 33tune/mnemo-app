"use client";
/** The plain box, further (Pro): gradient, glass, border, corners and effects. */
import React from "react";
import type { PostBox as Box } from "@/lib/proCore";

const GRADIENTS: [string, string][] = [["#1b0b18", "#5a1550"], ["#0b1830", "#3a2a7a"], ["#1a1a1a", "#4a4a4a"], ["#ff5fd2", "#8a7bff"], ["#0f2a12", "#2f6b3a"], ["#3a1500", "#a8461a"]];
const FRAME_COLORS = ["#ffffff", "#000000", "#e8cf86", "#e8bfc8", "#b7a4d4", "#ff5fd2", "#c6f432", "#5fe1ff", "#ff453a", "#8a7bff"];
const FRAMES: { id: NonNullable<Box["frame"]>; label: string }[] = [
  { id: "none", label: "Ninguno" }, { id: "thin", label: "Fino" }, { id: "dashed", label: "Punteado" }, { id: "neon", label: "Neón" }, { id: "glow", label: "Brillo" }, { id: "spin", label: "Degradé que gira" },
];
const SHAPES: { id: NonNullable<Box["shape"]>; label: string }[] = [{ id: "square", label: "Rectas" }, { id: "round", label: "Redondas" }, { id: "bubble", label: "Globito" }];
const FX: { id: NonNullable<Box["fx"]>[number]; label: string }[] = [{ id: "breathe", label: "Respirar" }, { id: "holo", label: "Holo suave" }, { id: "shine", label: "Destello" }];

/** Nothing left of it = no box at all (so a plain post stays free). */
export function tidyBox(b: Box): Box | undefined {
  const out = Object.fromEntries(Object.entries(b).filter(([k, v]) => v !== undefined && v !== false && !(k === "frame" && v === "none") && !(Array.isArray(v) && !v.length))) as Box;
  if (!out.frame) { delete out.frameColor; delete out.frameColor2; }
  return Object.keys(out).length ? out : undefined;
}

export function BoxFields({ box, set }: { box: Box | undefined; set: (b: Box | undefined) => void }) {
  const b = box ?? {}, put = (p: Partial<Box>) => set(tidyBox({ ...b, ...p }));
  const shape = b.shape ?? "square";
  const dot = (label: string, bg: string, on: boolean, go: () => void) => <button key={label} type="button" className="npw__sw npw__sw--s" aria-label={label} aria-pressed={on} style={{ background: bg }} onClick={go} />;
  const chip = (label: string, on: boolean, go: () => void) => <button key={label} type="button" className="npw__chip" aria-pressed={on} onClick={go}>{label}</button>;
  const row = (label: string, body: React.ReactNode) => <div className="npw__row"><span className="npw__l npw__l--w">{label}</span><div className="npw__wrap" role="group" aria-label={label}>{body}</div></div>;
  const framed = !!b.frame && b.frame !== "none";
  return <>
    {row("Degradé", <>
      {GRADIENTS.map(([a, z], i) => { const on = b.bg?.kind === "gradient" && b.bg.color === a && b.bg.to === z; return dot(`Degradé ${i + 1}`, `linear-gradient(135deg, ${a}, ${z})`, on, () => put({ bg: on ? undefined : { kind: "gradient", color: a, to: z, angle: 135 } })); })}
      {chip("Vidrio", b.bg?.kind === "glass", () => put({ bg: b.bg?.kind === "glass" ? undefined : { kind: "glass", color: "#ffffff" } }))}
    </>)}
    {row("Borde", FRAMES.map(f => chip(f.label, (b.frame ?? "none") === f.id, () => put({ frame: f.id }))))}
    {framed && row("Color", FRAME_COLORS.map(c => dot(c, c, (b.frameColor ?? "#ff5fd2") === c, () => put({ frameColor: c }))))}
    {b.frame === "spin" && row("Segundo", FRAME_COLORS.map(c => dot(`Segundo color ${c}`, c, (b.frameColor2 ?? "#8a7bff") === c, () => put({ frameColor2: c }))))}
    {row("Esquinas", <>
      {SHAPES.map(s => chip(s.label, shape === s.id, () => put({ shape: s.id === "square" ? undefined : s.id, ...(s.id === "square" ? { radius: undefined } : null) })))}
      {shape !== "square" && <input type="range" min={4} max={28} value={b.radius ?? 16} aria-label="Redondez" className="npw__range" onChange={e => put({ radius: +e.target.value })} />}
    </>)}
    {row("Efecto", <>
      {FX.map(f => { const on = !!b.fx?.includes(f.id); return chip(f.label, on, () => put({ fx: on ? b.fx?.filter(x => x !== f.id) : [...(b.fx ?? []), f.id] })); })}
      {chip("Sombra", !!b.shadow, () => put({ shadow: !b.shadow }))}
    </>)}
  </>;
}
