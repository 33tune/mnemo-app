"use client";
/**
 * Blinkie maker (Pro v2, 2026-11-30): big live preview on top, the text right under it, then rows of tiles you tap —
 * every tile IS the result (a mini blinkie with that background / font / border / movement), so nothing needs reading.
 * "Al azar" makes a new one; templates start from a classic. Works the same on phone and computer.
 */
import React, { useState } from "react";
import { BLINKIE_ANIMS, BLINKIE_BGS, BLINKIE_BORDERS, BLINKIE_FONTS, BLINKIE_ICONS, BLINKIE_SIZE, newId, type Blinkie as B } from "@/lib/proCore";
import Blinkie, { BLINKIE_TEMPLATES } from "./Blinkie";
import Sym from "./Sym";
import { MakerShell, Tile, Tiles, Colors, Dots, Dice, Symbols, COLORS } from "./Maker";

const font = "var(--gf-font)";
const BG_LABEL: Record<B["bg"]["kind"], string> = { solid: "Liso", gradient: "Degradé", stripes: "Rayas", checker: "Cuadros", dots: "Lunares", stars: "Estrellas", glitter: "Brillitos" };
const FONT_LABEL: Record<B["font"], string> = { pixel: "Pixel", chunky: "Arcade", terminal: "Terminal", tahoma: "Windows", gothic: "Gótica", cute: "Cute" };
const BORDER_LABEL: Record<B["border"]["style"], string> = { none: "Sin borde", solid: "Línea", dotted: "Puntitos", double: "Doble", pixel: "Botón", glow: "Neón" };
const ANIM_LABEL: Record<B["anim"], string> = { none: "Quieto", blink: "Parpadea", marquee: "Marquesina", rainbow: "Arcoíris", sparkle: "Destellos", bounce: "Salta", scan: "Monitor" };
const KIND_LABEL: Record<B["kind"], string> = { blinkie: "Blinkie", button: "Botón 88×31", banner: "Banner" };
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export function randomBlinkie(text = "myland 4ever"): B {
  const a = pick(COLORS);
  let ink = pick(COLORS);
  if (ink === a) ink = a === "#000000" ? "#ffffff" : "#000000";
  return {
    id: newId(), kind: "blinkie", text, font: pick(BLINKIE_FONTS.filter(f => f !== "gothic")), ink,
    bg: { kind: pick(BLINKIE_BGS), a, b: pick(COLORS) }, border: { style: pick(BLINKIE_BORDERS), color: pick(COLORS) },
    anim: pick(BLINKIE_ANIMS), ...(Math.random() < 0.6 ? { l: pick(BLINKIE_ICONS) } : null), ...(Math.random() < 0.4 ? { r: pick(BLINKIE_ICONS) } : null),
  };
}
export const fromTemplate = (t: Omit<B, "id">): B => ({ ...t, id: newId() });

export default function BlinkieMaker({ start, onSave, onCancel, onDelete }: {
  start: B; onSave: (b: B) => void; onCancel: () => void; onDelete?: () => void;
}) {
  const [b, setB] = useState<B>(start);
  const set = (patch: Partial<B>) => setB(x => ({ ...x, ...patch }));
  const twoColors = b.bg.kind !== "solid";
  const sample = (patch: Partial<B>): B => ({ ...b, ...patch, kind: "blinkie", id: "s" });
  const tileB = (patch: Partial<B>): B => ({ ...sample(patch), kind: "button" });

  return (
    <MakerShell
      preview={<Blinkie b={b} scale={b.kind === "banner" ? 1.35 : b.kind === "button" ? 2.6 : 2.1} live />}
      top={
        <div style={{ display: "flex", gap: 8 }}>
          <input value={b.text} maxLength={40} onChange={e => set({ text: e.target.value.replace(/[<>]/g, "") })} placeholder="Escribe tu blinkie"
            aria-label="Texto del blinkie" className="gf-field"
            style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 12, padding: "0 14px", font: `600 16px ${font}` }} />
          <button type="button" className="gf-btn gf-btn--pill" onClick={() => setB({ ...randomBlinkie(b.text || "myland 4ever"), id: b.id })} style={{ height: 44 }}>
            <Dice /> Al azar
          </button>
        </div>
      }
      start="bg"
      groups={[
        { id: "kind", label: "Forma", summary: KIND_LABEL[b.kind], content: (
          <Tiles>{(Object.keys(BLINKIE_SIZE) as B["kind"][]).map(k => {
            const [w, h] = BLINKIE_SIZE[k];
            return <Tile key={k} on={b.kind === k} label={KIND_LABEL[k]} onClick={() => set({ kind: k })}>
              <span style={{ width: w / 4, height: h / 4 + 4, borderRadius: 2, border: "2px solid currentColor", display: "block" }} />
            </Tile>;
          })}</Tiles>
        ) },
        { id: "bg", label: "Fondo", summary: <>{BG_LABEL[b.bg.kind]} <Dots colors={twoColors ? [b.bg.a, b.bg.b ?? "#ffffff"] : [b.bg.a]} /></>, content: (
          <>
            <Tiles>{BLINKIE_BGS.map(k => <Tile key={k} on={b.bg.kind === k} label={BG_LABEL[k]} onClick={() => set({ bg: { ...b.bg, kind: k, b: b.bg.b ?? "#ffffff" } })}>
              <Blinkie b={sample({ bg: { ...b.bg, kind: k, b: b.bg.b ?? "#ffffff" }, text: "", l: undefined, r: undefined, anim: "none" })} scale={0.5} />
            </Tile>)}</Tiles>
            <Colors label={twoColors ? "Color 1" : "Color"} value={b.bg.a} onPick={c => set({ bg: { ...b.bg, a: c } })} />
            {twoColors && <Colors label="Color 2" value={b.bg.b ?? "#ffffff"} onPick={c => set({ bg: { ...b.bg, b: c } })} />}
          </>
        ) },
        { id: "font", label: "Letra", summary: <>{FONT_LABEL[b.font]} <Dots colors={[b.ink]} /></>, content: (
          <>
            <Tiles>{BLINKIE_FONTS.map(k => <Tile key={k} on={b.font === k} label={FONT_LABEL[k]} onClick={() => set({ font: k })}>
              <Blinkie b={tileB({ font: k, text: "Abc", l: undefined, r: undefined, anim: "none" })} scale={0.8} />
            </Tile>)}</Tiles>
            <Colors label="Color de la letra" value={b.ink} onPick={c => set({ ink: c })} />
          </>
        ) },
        { id: "border", label: "Borde", summary: <>{BORDER_LABEL[b.border.style]} {b.border.style !== "none" && <Dots colors={[b.border.color]} />}</>, content: (
          <>
            <Tiles>{BLINKIE_BORDERS.map(k => <Tile key={k} on={b.border.style === k} label={BORDER_LABEL[k]} onClick={() => set({ border: { ...b.border, style: k } })}>
              <Blinkie b={sample({ border: { ...b.border, style: k }, text: "", l: undefined, r: undefined, anim: "none" })} scale={0.5} />
            </Tile>)}</Tiles>
            {b.border.style !== "none" && <Colors label="Color del borde" value={b.border.color} onPick={c => set({ border: { ...b.border, color: c } })} />}
          </>
        ) },
        { id: "anim", label: "Movimiento", summary: ANIM_LABEL[b.anim], content: (
          <Tiles>{BLINKIE_ANIMS.map(k => <Tile key={k} on={b.anim === k} label={ANIM_LABEL[k]} onClick={() => set({ anim: k })}>
            <Blinkie b={tileB({ anim: k, text: "hola", l: undefined, r: undefined })} scale={0.8} live />
          </Tile>)}</Tiles>
        ) },
        { id: "sym", label: "Símbolos", summary: b.l || b.r ? <>{b.l && <Sym s={b.l} />}{b.r && <Sym s={b.r} />}</> : "Ninguno", content: (
          <div style={{ display: "grid", gap: 10 }}>
            <div><div className="gf-foot" style={{ margin: "0 0 6px", color: "var(--gf-ink3)" }}>Izquierda</div><Symbols value={b.l} icons={BLINKIE_ICONS} onPick={v => set({ l: v })} /></div>
            <div><div className="gf-foot" style={{ margin: "0 0 6px", color: "var(--gf-ink3)" }}>Derecha</div><Symbols value={b.r} icons={BLINKIE_ICONS} onPick={v => set({ r: v })} /></div>
          </div>
        ) },
        { id: "tpl", label: "Empezar de un clásico", content: (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {BLINKIE_TEMPLATES.map((t, i) => (
              <button key={i} type="button" onClick={() => setB({ ...t, id: b.id })} aria-label={`Plantilla: ${t.text}`}
                style={{ border: "none", padding: 4, background: "none", cursor: "pointer", borderRadius: 8 }}>
                <Blinkie b={{ ...t, id: "t" + i }} scale={t.kind === "banner" ? 0.55 : 0.9} />
              </button>
            ))}
          </div>
        ) },
      ]}
      footer={<>
        <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" onClick={() => onSave({ ...b, text: b.text.trim() })} style={{ flex: 1, height: 46, font: `700 15px ${font}` }}>Guardar y usar</button>
        <button type="button" className="gf-btn gf-btn--pill" onClick={onCancel} style={{ height: 46 }}>Cancelar</button>
        {onDelete && <button type="button" className="gf-btn gf-btn--pill" onClick={onDelete} style={{ height: 46, color: "#e5484d" }}>Borrar</button>}
      </>}
    />
  );
}
