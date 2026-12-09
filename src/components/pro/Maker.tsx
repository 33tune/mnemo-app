"use client";
/**
 * The maker layout shared by the blinkie and box makers (Pro v2.1): the thing you are making ALWAYS in view (sticky
 * on top), and the options as an accordion — one group open at a time, each closed group shows what it is set to, so
 * the list stays short and the preview never scrolls away. Same on phone and computer.
 */
import React, { useRef, useState } from "react";
import Sym from "./Sym";

const font = "var(--gf-font)";
export const COLORS = ["#ffffff", "#000000", "#ff4fa3", "#ff2d7a", "#ffe3f1", "#b25bff", "#24006b", "#00e5ff", "#33ff66", "#ffff00", "#ff9f1a", "#ff3b3b", "#c0c0c0", "#0d0b10", "#e8d48a", "#1a1450"];

export interface MakerGroup { id: string; label: string; summary?: React.ReactNode; content: React.ReactNode }

export function MakerShell({ preview, top, groups, start, footer }: {
  preview: React.ReactNode; top?: React.ReactNode; groups: MakerGroup[]; start?: string; footer: React.ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(start ?? groups[0]?.id ?? null);
  const heads = useRef(new Map<string, HTMLButtonElement>());
  const toggle = (id: string) => {
    setOpen(o => (o === id ? null : id));
    // Bring the opened group right under the preview.
    requestAnimationFrame(() => heads.current.get(id)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  return (
    <div style={{ display: "grid" }}>
      <div style={{ position: "sticky", top: -10, zIndex: 3, margin: "-10px -2px 0", padding: "10px 2px 10px", background: "var(--gf-group)",
        boxShadow: "0 10px 14px -12px rgba(0,0,0,.35)" }}>
        <div style={{ display: "grid", placeItems: "center", padding: "16px 10px", borderRadius: 14, minHeight: 84,
          background: "repeating-conic-gradient(var(--gf-well) 0 25%, transparent 0 50%) 0 0 / 16px 16px" }}>{preview}</div>
        {top && <div style={{ marginTop: 8 }}>{top}</div>}
      </div>
      <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
        {groups.map(g => {
          const isOpen = open === g.id;
          return (
            <div key={g.id} style={{ borderRadius: 14, background: "var(--gf-well)", boxShadow: isOpen ? "inset 0 0 0 1.5px var(--ml-focus, #f5f5f7)" : undefined }}>
              <button type="button" ref={el => { if (el) heads.current.set(g.id, el); }} aria-expanded={isOpen} onClick={() => toggle(g.id)}
                style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 48, padding: "6px 12px 6px 14px", border: "none", background: "none",
                  cursor: "pointer", color: "var(--gf-ink)", textAlign: "left", scrollMarginTop: 150 }}>
                <span style={{ font: `700 14px ${font}`, flex: "none" }}>{g.label}</span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 6, overflow: "hidden",
                  font: `500 12.5px ${font}`, color: "var(--gf-ink3)" }}>{!isOpen && g.summary}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden
                  style={{ flex: "none", transform: isOpen ? "rotate(180deg)" : undefined, transition: "transform .18s" }}><path d="M6 9l6 6 6-6" /></svg>
              </button>
              {isOpen && <div style={{ padding: "2px 12px 14px" }}>{g.content}</div>}
            </div>
          );
        })}
      </div>
      <div style={{ position: "sticky", bottom: -28, zIndex: 3, display: "flex", gap: 8, padding: "12px 0 14px", marginTop: 10, background: "var(--gf-group)" }}>{footer}</div>
    </div>
  );
}

export function Tiles({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{children}</div>;
}
export function Tile({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} title={label}
      style={{ display: "grid", justifyItems: "center", alignContent: "center", gap: 5, minWidth: 82, minHeight: 58, padding: "8px 6px 6px", borderRadius: 12, cursor: "pointer",
        border: "none", background: on ? "color-mix(in srgb, var(--ml-focus, #f5f5f7) 14%, var(--gf-group))" : "var(--gf-group)", color: "var(--gf-ink)",
        boxShadow: on ? "inset 0 0 0 2px var(--ml-focus, #f5f5f7)" : "inset 0 0 0 1px rgba(0,0,0,.08)", font: `600 11px ${font}` }}>
      <span style={{ display: "grid", placeItems: "center", minHeight: 20, width: 76, overflow: "hidden" }}>{children}</span>
      <span>{label}</span>
    </button>
  );
}
export function Colors({ label, value, onPick }: { label?: string; value: string; onPick: (c: string) => void }) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 10 }}>
      {label && <span style={{ font: `600 12px ${font}`, color: "var(--gf-ink3)", width: "100%" }}>{label}</span>}
      {COLORS.map(c => (
        <button key={c} type="button" onClick={() => onPick(c)} aria-pressed={value.toLowerCase() === c} aria-label={c}
          style={{ width: 28, height: 28, borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: c,
            boxShadow: value.toLowerCase() === c ? "0 0 0 2px var(--gf-well, #fff), 0 0 0 4px var(--ml-focus, #f5f5f7)" : "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
      ))}
      <label title="Otro color" style={{ position: "relative", width: 28, height: 28, borderRadius: "50%", cursor: "pointer", overflow: "hidden",
        background: "conic-gradient(#ff3b3b, #ffe21a, #3bff6b, #1ae0ff, #b25bff, #ff3b3b)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,.2)" }}>
        <input type="color" value={value} onChange={e => onPick(e.target.value)} aria-label={`${label ?? "Color"}: otro color`}
          style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer" }} />
      </label>
    </div>
  );
}
/** A dot (or two) of the chosen colors, for a closed group's summary. */
export function Dots({ colors }: { colors: string[] }) {
  return <span style={{ display: "inline-flex" }}>{colors.map((c, i) => <span key={i} style={{ width: 16, height: 16, borderRadius: 8, background: c, marginLeft: i ? -5 : 0, boxShadow: "0 0 0 1.5px var(--gf-well), inset 0 0 0 1px rgba(0,0,0,.2)" }} />)}</span>;
}
export function Dice() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8" cy="8" r="1.3" fill="currentColor" /><circle cx="16" cy="16" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></svg>;
}
export function Symbols({ value, onPick, icons }: { value?: string; onPick: (s: string | undefined) => void; icons: readonly string[] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
      <button type="button" className="gf-chip" aria-pressed={!value} onClick={() => onPick(undefined)} style={{ height: 34, minWidth: 34 }}>—</button>
      {icons.map(i => (
        <button key={i} type="button" className="gf-chip" aria-pressed={value === i} aria-label={`Símbolo ${i}`} onClick={() => onPick(i)}
          style={{ width: 34, height: 34, padding: 0, justifyContent: "center", fontSize: 16 }}><Sym s={i} /></button>
      ))}
    </div>
  );
}
