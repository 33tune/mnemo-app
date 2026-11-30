"use client";
/**
 * Blinkie maker (Pro v2, 2026-11-30): big live preview on top, the text right under it, then rows of tiles you tap —
 * every tile IS the result (a mini blinkie with that background / font / border / movement), so nothing needs reading.
 * "Al azar" makes a new one; templates start from a classic. Works the same on phone and computer.
 */
import React, { useState } from "react";
import { BLINKIE_ANIMS, BLINKIE_BGS, BLINKIE_BORDERS, BLINKIE_FONTS, BLINKIE_ICONS, BLINKIE_SIZE, newId, type Blinkie as B } from "@/lib/proCore";
import Blinkie, { BLINKIE_TEMPLATES } from "./Blinkie";

const font = "var(--gf-font)";
const COLORS = ["#ffffff", "#000000", "#ff4fa3", "#ff2d7a", "#ffe3f1", "#b25bff", "#24006b", "#00e5ff", "#33ff66", "#ffff00", "#ff9f1a", "#ff3b3b", "#c0c0c0", "#0d0b10", "#e8d48a", "#1a1450"];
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
  const sample = (patch: Partial<B>) => ({ ...b, ...patch, kind: "blinkie" as const, id: "s" });

  return (
    <div style={{ display: "grid", gap: 4 }}>
      {/* Big live preview */}
      <div style={{ display: "grid", placeItems: "center", padding: "20px 12px", borderRadius: 14, minHeight: 96,
        background: "repeating-conic-gradient(var(--gf-well) 0 25%, transparent 0 50%) 0 0 / 16px 16px" }}>
        <Blinkie b={b} scale={b.kind === "banner" ? 1.4 : 2.2} live />
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <input value={b.text} maxLength={40} onChange={e => set({ text: e.target.value.replace(/[<>]/g, "") })} placeholder="Escribe tu blinkie"
          aria-label="Texto del blinkie" className="gf-field" autoFocus
          style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 12, padding: "0 14px", font: `600 16px ${font}` }} />
        <button type="button" className="gf-btn gf-btn--pill" onClick={() => setB({ ...randomBlinkie(b.text || "myland 4ever"), id: b.id })} style={{ height: 44 }}>
          <Dice /> Al azar
        </button>
      </div>

      <Row label="Forma">
        {(Object.keys(BLINKIE_SIZE) as B["kind"][]).map(k => {
          const [w, h] = BLINKIE_SIZE[k];
          return (
            <Tile key={k} on={b.kind === k} label={KIND_LABEL[k]} onClick={() => set({ kind: k })}>
              <span style={{ width: w / 4, height: h / 4 + 4, borderRadius: 2, border: "2px solid currentColor", display: "block" }} />
            </Tile>
          );
        })}
      </Row>

      <Row label="Fondo">
        {BLINKIE_BGS.map(k => <Tile key={k} on={b.bg.kind === k} label={BG_LABEL[k]} onClick={() => set({ bg: { ...b.bg, kind: k, b: b.bg.b ?? "#ffffff" } })}>
          <Blinkie b={sample({ bg: { ...b.bg, kind: k, b: b.bg.b ?? "#ffffff" }, text: "", l: undefined, r: undefined, anim: "none" })} scale={0.5} />
        </Tile>)}
      </Row>
      <Colors label={twoColors ? "Color 1" : "Color de fondo"} value={b.bg.a} onPick={c => set({ bg: { ...b.bg, a: c } })} />
      {twoColors && <Colors label="Color 2" value={b.bg.b ?? "#ffffff"} onPick={c => set({ bg: { ...b.bg, b: c } })} />}

      <Row label="Letra">
        {BLINKIE_FONTS.map(k => <Tile key={k} on={b.font === k} label={FONT_LABEL[k]} onClick={() => set({ font: k })}>
          <Blinkie b={{ ...sample({ font: k, text: "Abc", l: undefined, r: undefined, anim: "none" }), kind: "button" }} scale={0.8} />
        </Tile>)}
      </Row>
      <Colors label="Color de la letra" value={b.ink} onPick={c => set({ ink: c })} />

      <Row label="Borde">
        {BLINKIE_BORDERS.map(k => <Tile key={k} on={b.border.style === k} label={BORDER_LABEL[k]} onClick={() => set({ border: { ...b.border, style: k } })}>
          <Blinkie b={sample({ border: { ...b.border, style: k }, text: "", l: undefined, r: undefined, anim: "none" })} scale={0.5} />
        </Tile>)}
      </Row>
      {b.border.style !== "none" && <Colors label="Color del borde" value={b.border.color} onPick={c => set({ border: { ...b.border, color: c } })} />}

      <Row label="Movimiento">
        {BLINKIE_ANIMS.map(k => <Tile key={k} on={b.anim === k} label={ANIM_LABEL[k]} onClick={() => set({ anim: k })}>
          <Blinkie b={{ ...sample({ anim: k, text: "hola", l: undefined, r: undefined }), kind: "button" }} scale={0.8} live />
        </Tile>)}
      </Row>

      <Row label="Símbolos">
        {(["l", "r"] as const).map(side => (
          <div key={side} style={{ display: "flex", flexWrap: "wrap", gap: 5, width: "100%", alignItems: "center" }}>
            <span style={{ font: `600 12px ${font}`, color: "var(--gf-ink3)", width: 64 }}>{side === "l" ? "Izquierda" : "Derecha"}</span>
            <button type="button" className="gf-chip" aria-pressed={!b[side]} onClick={() => set({ [side]: undefined })} style={{ height: 32 }}>—</button>
            {BLINKIE_ICONS.map(i => (
              <button key={i} type="button" className="gf-chip" aria-pressed={b[side] === i} aria-label={`Símbolo ${i}`} onClick={() => set({ [side]: i })}
                style={{ width: 32, height: 32, padding: 0, justifyContent: "center", fontSize: 16, fontFamily: "'Segoe UI Symbol','Noto Sans Symbols 2','DejaVu Sans',sans-serif" }}>{i}{"︎"}</button>
            ))}
          </div>
        ))}
      </Row>

      <Row label="Empieza con uno">
        {BLINKIE_TEMPLATES.map((t, i) => (
          <button key={i} type="button" onClick={() => setB({ ...t, id: b.id })} aria-label={`Plantilla: ${t.text}`}
            style={{ border: "none", padding: 4, background: "none", cursor: "pointer", borderRadius: 8 }}>
            <Blinkie b={{ ...t, id: "t" + i }} scale={t.kind === "banner" ? 0.55 : 0.9} />
          </button>
        ))}
      </Row>

      <div style={{ position: "sticky", bottom: -28, display: "flex", gap: 8, padding: "12px 0 14px", marginTop: 6, background: "var(--gf-group)", borderTop: "1px solid var(--gf-line, rgba(0,0,0,.08))" }}>
        <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" onClick={() => onSave({ ...b, text: b.text.trim() })} style={{ flex: 1, height: 46, font: `700 15px ${font}` }}>Guardar y usar en mis posts</button>
        <button type="button" className="gf-btn gf-btn--pill" onClick={onCancel} style={{ height: 46 }}>Cancelar</button>
        {onDelete && <button type="button" className="gf-btn gf-btn--pill" onClick={onDelete} style={{ height: 46, color: "#e5484d" }}>Borrar</button>}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ marginTop: 12 }}>
      <div className="gf-foot" style={{ margin: "0 0 7px", color: "var(--gf-ink3)" }}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{children}</div>
    </div>
  );
}
export function Tile({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} title={label}
      style={{ display: "grid", justifyItems: "center", alignContent: "center", gap: 5, minWidth: 82, minHeight: 58, padding: "8px 6px 6px", borderRadius: 12, cursor: "pointer",
        border: "none", background: on ? "color-mix(in srgb, #c6f432 26%, var(--gf-well))" : "var(--gf-well)", color: "var(--gf-ink)",
        boxShadow: on ? "inset 0 0 0 2px #9ccc20" : "inset 0 0 0 1px rgba(0,0,0,.06)", font: `600 11px ${font}` }}>
      <span style={{ display: "grid", placeItems: "center", minHeight: 20, width: 76, overflow: "hidden" }}>{children}</span>
      <span>{label}</span>
    </button>
  );
}
export function Colors({ label, value, onPick }: { label: string; value: string; onPick: (c: string) => void }) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 8 }}>
      <span style={{ font: `600 12px ${font}`, color: "var(--gf-ink3)", minWidth: 64 }}>{label}</span>
      {COLORS.map(c => (
        <button key={c} type="button" onClick={() => onPick(c)} aria-pressed={value.toLowerCase() === c} aria-label={c}
          style={{ width: 26, height: 26, borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: c,
            boxShadow: value.toLowerCase() === c ? "0 0 0 2px var(--gf-group, #fff), 0 0 0 4px #9ccc20" : "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
      ))}
      <label title="Otro color" style={{ position: "relative", width: 26, height: 26, borderRadius: "50%", cursor: "pointer", overflow: "hidden",
        background: "conic-gradient(#ff3b3b, #ffe21a, #3bff6b, #1ae0ff, #b25bff, #ff3b3b)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,.2)" }}>
        <input type="color" value={value} onChange={e => onPick(e.target.value)} aria-label={`${label}: otro color`}
          style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer" }} />
      </label>
    </div>
  );
}
function Dice() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8" cy="8" r="1.3" fill="currentColor" /><circle cx="16" cy="16" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></svg>;
}
