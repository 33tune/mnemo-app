"use client";
/**
 * Box maker (Pro v2.1, 2026-11-30): the whole post's frame, made like a blinkie — background, border, corners and
 * symbols, a window bar, the text color and subtle effects. The 10 ready frames are where you start.
 */
import React, { useState } from "react";
import { BOX_BARS, BOX_BGS, BOX_BORDERS, BOX_FX, BLINKIE_ICONS, newId, type BoxDesign } from "@/lib/proCore";
import { BoxFrame, BOX_TEMPLATES } from "./Look";
import Sym from "./Sym";
import { MakerShell, Tile, Tiles, Colors, Dots, Symbols } from "./Maker";

const font = "var(--gf-font)";
const BG_LABEL: Record<BoxDesign["bg"]["kind"], string> = { solid: "Liso", gradient: "Degradé", vgradient: "Degradé ↓", stripes: "Rayas", checker: "Cuadros", dots: "Lunares", stars: "Estrellas", glitter: "Brillitos", scanlines: "Monitor", ruled: "Cuaderno" };
const BORDER_LABEL: Record<BoxDesign["border"]["style"], string> = { none: "Sin borde", solid: "Línea", dashed: "Rayitas", dotted: "Puntitos", double: "Doble", neon: "Neón", glow: "Brillo", window: "Ventana", chrome: "Cromo", photo: "Polaroid" };
const BAR_LABEL: Record<BoxDesign["bar"], string> = { none: "Sin barra", win98: "Windows 98", aero: "Aero", y2k: "Y2K", blurbs: "Perfil 2006", chat: "Chat", term: "Consola" };
const FX_LABEL: Record<typeof BOX_FX[number], string> = { breathe: "Respirar", holo: "Holo suave", shine: "Destello", shadow: "Sombra" };

export const boxFromTemplate = (i: number): BoxDesign => { const { name: _n, ...t } = BOX_TEMPLATES[i]; return { ...t, id: newId() }; };

/** A small post inside a box (previews and tiles). */
export function BoxSample({ box, handle, live, small }: { box: BoxDesign; handle: string; live?: boolean; small?: boolean }) {
  return (
    <BoxFrame box={box} handle={handle} live={!!live} compact={small}>
      <div style={{ display: "flex", gap: 7, alignItems: "flex-start" }}>
        <span style={{ width: small ? 18 : 28, height: small ? 18 : 28, borderRadius: "50%", flex: "none", background: "linear-gradient(135deg,#ff5fd2,#8a7bff)" }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ font: `650 ${small ? 10 : 12.5}px ${font}`, color: box.ink, marginBottom: small ? 2 : 4 }}>@{handle}</div>
          <span style={{ display: "inline-block", padding: small ? "3px 7px" : "7px 11px", borderRadius: 12, borderTopLeftRadius: 4, background: "#2a2733", color: "#fff", font: `500 ${small ? 10 : 14}px ${font}` }}>Hola :)</span>
        </div>
      </div>
    </BoxFrame>
  );
}

export default function BoxMaker({ start, handle, onSave, onCancel, onDelete }: {
  start: BoxDesign; handle: string; onSave: (b: BoxDesign) => void; onCancel: () => void; onDelete?: () => void;
}) {
  const [b, setB] = useState<BoxDesign>(start);
  const set = (patch: Partial<BoxDesign>) => setB(x => ({ ...x, ...patch }));
  const two = !["solid"].includes(b.bg.kind);
  const fx = b.fx ?? [];
  const mini = (patch: Partial<BoxDesign>) => <span style={{ display: "block", width: 70, pointerEvents: "none" }}><BoxFrame box={{ ...b, ...patch, bar: "none", corner: undefined }} handle="" live={false} compact><span style={{ display: "block", height: 8 }} /></BoxFrame></span>;

  return (
    <MakerShell
      preview={<div style={{ width: "100%", maxWidth: 360 }}><BoxSample box={b} handle={handle} live /></div>}
      start="tpl"
      groups={[
        { id: "tpl", label: "Empezar de", summary: "Plantillas", content: (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
            {BOX_TEMPLATES.map((t, i) => (
              <button key={t.name} type="button" onClick={() => setB({ ...boxFromTemplate(i), id: b.id })} aria-label={`Empezar de ${t.name}`}
                style={{ border: "none", padding: 6, borderRadius: 12, cursor: "pointer", background: "var(--gf-group)", textAlign: "left", display: "grid", gap: 4 }}>
                <span style={{ pointerEvents: "none" }}><BoxSample box={{ ...t, id: "t" }} handle="tu" small /></span>
                <span style={{ font: `650 12px ${font}`, color: "var(--gf-ink)" }}>{t.name}</span>
              </button>
            ))}
          </div>
        ) },
        { id: "bg", label: "Fondo", summary: <>{BG_LABEL[b.bg.kind]} <Dots colors={two ? [b.bg.a, b.bg.b ?? "#ffffff"] : [b.bg.a]} /></>, content: (
          <>
            <Tiles>{BOX_BGS.map(k => <Tile key={k} on={b.bg.kind === k} label={BG_LABEL[k]} onClick={() => set({ bg: { ...b.bg, kind: k, b: b.bg.b ?? "#ffffff" } })}>
              {mini({ bg: { ...b.bg, kind: k, b: b.bg.b ?? "#ffffff" } })}
            </Tile>)}</Tiles>
            <Colors label={two ? "Color 1" : "Color"} value={b.bg.a} onPick={c => set({ bg: { ...b.bg, a: c } })} />
            {two && <Colors label="Color 2" value={b.bg.b ?? "#ffffff"} onPick={c => set({ bg: { ...b.bg, b: c } })} />}
          </>
        ) },
        { id: "border", label: "Borde", summary: <>{BORDER_LABEL[b.border.style]} {b.border.style !== "none" && <Dots colors={[b.border.color]} />}</>, content: (
          <>
            <Tiles>{BOX_BORDERS.map(k => <Tile key={k} on={b.border.style === k} label={BORDER_LABEL[k]} onClick={() => set({ border: { ...b.border, style: k } })}>
              {mini({ border: { ...b.border, style: k } })}
            </Tile>)}</Tiles>
            {b.border.style !== "none" && <>
              <Colors label="Color del borde" value={b.border.color} onPick={c => set({ border: { ...b.border, color: c } })} />
              <Slider label="Grosor" min={1} max={6} value={b.border.w} onChange={v => set({ border: { ...b.border, w: v } })} />
            </>}
          </>
        ) },
        { id: "corner", label: "Esquinas", summary: <>{b.radius}px {b.corner ? <Sym s={b.corner} /> : null}</>, content: (
          <>
            <Slider label="Redondez" min={0} max={28} value={b.radius} onChange={v => set({ radius: v })} />
            <div className="gf-foot" style={{ margin: "12px 0 6px", color: "var(--gf-ink3)" }}>Símbolo en las esquinas</div>
            <Symbols value={b.corner} icons={BLINKIE_ICONS} onPick={v => set({ corner: v })} />
          </>
        ) },
        { id: "bar", label: "Ventana", summary: BAR_LABEL[b.bar], content: (
          <Tiles>{BOX_BARS.map(k => <Tile key={k} on={b.bar === k} label={BAR_LABEL[k]} onClick={() => set({ bar: k })}>
            <span style={{ display: "block", width: 70, pointerEvents: "none" }}><BoxFrame box={{ ...b, bar: k, corner: undefined }} handle="tu" live={false} compact><span style={{ display: "block", height: 6 }} /></BoxFrame></span>
          </Tile>)}</Tiles>
        ) },
        { id: "ink", label: "Texto", summary: <Dots colors={[b.ink]} />, content: <Colors value={b.ink} onPick={c => set({ ink: c })} /> },
        { id: "fx", label: "Efectos", summary: fx.map(f => FX_LABEL[f]).join(" · ") || "Ninguno", content: (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {BOX_FX.map(f => {
              const on = fx.includes(f);
              return <button key={f} type="button" className="gf-chip" aria-pressed={on} onClick={() => set({ fx: on ? fx.filter(x => x !== f) : [...fx, f] })} style={{ height: 36 }}>{FX_LABEL[f]}</button>;
            })}
          </div>
        ) },
      ]}
      footer={<>
        <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" onClick={() => onSave(b)} style={{ flex: 1, height: 46, font: `700 15px ${font}` }}>Guardar y usar</button>
        <button type="button" className="gf-btn gf-btn--pill" onClick={onCancel} style={{ height: 46 }}>Cancelar</button>
        {onDelete && <button type="button" className="gf-btn gf-btn--pill" onClick={onDelete} style={{ height: 46, color: "#e5484d" }}>Borrar</button>}
      </>}
    />
  );
}

function Slider({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  return (
    <label style={{ display: "grid", gap: 4, marginTop: 10, font: `600 12px ${font}`, color: "var(--gf-ink3)" }}>
      {label}
      <input type="range" min={min} max={max} value={value} onChange={e => onChange(+e.target.value)} style={{ width: "100%", accentColor: "#9ccc20" }} />
    </label>
  );
}
