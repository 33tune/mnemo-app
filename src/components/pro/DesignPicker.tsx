"use client";
/**
 * "Diseño ▾" in the post writer (Pro only, 2026-11-30): ONE button with the active design; it opens a menu where every
 * design shows YOUR text inside (Mis diseños · Plantillas · Sin diseño · Crear). A design = box + bubble + blinkies + pet
 * + the text style (letter, colors, size, animation). Changing the text style or the bubble keeps the design: it shows
 * "modificado" and can be saved into it, saved as a new one, or undone.
 */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { saveMyProPrefs, lookIsEmpty, newId, MAX_PRESETS, type PostLook, type ProPrefs, type LookPreset } from "@/lib/pro";
import { postFontFamily, resolvePostStyle, cleanPostStyle, sameStyle, type PostStyle } from "@/lib/wall";
import { LookFrame, lookSwatch, BOX_TEMPLATES, POST_DESIGNS, DecoRow } from "./Look";
import { PostBox } from "./ProBits";

const UI = "var(--gf-font, system-ui, sans-serif)";
/** Open the Pro studio (CanvasBoard listens). */
export const OPEN_PRO_STUDIO = "ml-open-pro";

const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };
const sameLook = (a: PostLook | undefined, b: PostLook | undefined) => JSON.stringify(strip(a)) === JSON.stringify(strip(b));

export interface DesignState { name: string; preset?: LookPreset; modified: boolean; plain: boolean; look: PostLook }
export function designState(prefs: ProPrefs, style: PostStyle): DesignState {
  const look = prefs.look ?? {};
  const plain = !!prefs.plain || lookIsEmpty(strip(look));
  const preset = prefs.presets?.find(p => p.id === prefs.active);
  if (plain) return { name: "Sin diseño", plain: true, modified: false, look };
  if (!preset) {
    const tpl = look.frame && /^t\d+$/.test(look.frame.id) ? BOX_TEMPLATES[Number(look.frame.id.slice(1))]?.name
      : look.frame && /^d\d+$/.test(look.frame.id) ? POST_DESIGNS[Number(look.frame.id.slice(1))]?.name : undefined;
    return { name: tpl ?? "Mi diseño", plain: false, modified: false, look };
  }
  const styleChanged = !!preset.look.style && !sameStyle(cleanPostStyle(preset.look.style as PostStyle), cleanPostStyle(style));
  return { name: preset.name, preset, modified: !sameLook(preset.look, look) || styleChanged, plain: false, look };
}

/** Save / save as new / undo — shown when the design is "modificado". */
export async function saveIntoPreset(prefs: ProPrefs, style: PostStyle) {
  const id = prefs.active;
  if (!id) return;
  const look = { ...strip(prefs.look), style: cleanPostStyle(style) } as PostLook;
  await saveMyProPrefs({ ...prefs, presets: (prefs.presets ?? []).map(p => (p.id === id ? { ...p, look } : p)) });
}
export async function saveAsNewPreset(prefs: ProPrefs, style: PostStyle) {
  const presets = prefs.presets ?? [];
  if (presets.length >= MAX_PRESETS) return false;
  const id = newId();
  const look = { ...strip(prefs.look), style: cleanPostStyle(style) } as PostLook;
  await saveMyProPrefs({ ...prefs, plain: undefined, active: id, presets: [{ id, name: `Diseño ${presets.length + 1}`, look }, ...presets] });
  return true;
}
export async function undoToPreset(prefs: ProPrefs, setStyle: (s: PostStyle) => void) {
  const p = prefs.presets?.find(x => x.id === prefs.active);
  if (!p) return;
  if (p.look.style) setStyle(cleanPostStyle(p.look.style as PostStyle));
  await saveMyProPrefs({ ...prefs, plain: undefined, look: strip(p.look) });
}

/** v6 (5h): put one of the ready designs on — its frame and its bubble (blinkies and pets stay), and its letter / colors. */
export function withDesign(prefs: ProPrefs, i: number): ProPrefs {
  const d = POST_DESIGNS[i].look;
  return { ...prefs, plain: undefined, active: undefined, look: { ...strip(prefs.look), frame: d.frame, box: d.box, theme: undefined, card: undefined } };
}
export const designStyle = (i: number): PostStyle => cleanPostStyle(POST_DESIGNS[i].look.style as PostStyle);
const designOn = (prefs: ProPrefs | null | undefined, ds: DesignState | null, i: number) => !!prefs && !!ds && !ds.plain && !prefs.active && prefs.look?.frame?.id === `d${i}`;

/** A post sample inside a look (tiles, preview). */
export function LookSample({ look, text, style, handle, compact, live }: { look: PostLook; text: string; style: PostStyle; handle: string; compact?: boolean; live?: boolean }) {
  const st = resolvePostStyle(style);
  return (
    <LookFrame look={look} handle={handle} live={!!live} compact={compact}>
      <div style={{ display: "flex", gap: compact ? 6 : 9, alignItems: "flex-start" }}>
        <span style={{ width: compact ? 18 : 28, height: compact ? 18 : 28, borderRadius: "50%", flex: "none", background: "linear-gradient(135deg,#ff5fd2,#8a7bff)" }} />
        <div style={{ minWidth: 0 }}>
          {!compact && <div style={{ font: `650 12px ${UI}`, color: lookInkOr(look), marginBottom: 4 }}>@{handle}</div>}
          <PostBox box={look.box} base={{ display: "inline-block", maxWidth: "100%", padding: compact ? "4px 8px" : "8px 12px", borderRadius: 14, borderTopLeftRadius: 4,
            background: st.bg, color: st.color, fontFamily: postFontFamily(st.font), fontSize: compact ? 12 : Math.max(13, st.size), lineHeight: 1.3,
            whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...(compact ? { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } : null) }}>
            {text || "Hola :)"}
          </PostBox>
          {!compact && look.deco && <DecoRow deco={look.deco} live={!!live} />}
        </div>
      </div>
    </LookFrame>
  );
}
const lookInkOr = (l: PostLook) => l.frame?.ink ?? "#f4f2f7";

export default function DesignPicker({ prefs, text, style, setStyle, onBusy, handle }: {
  prefs: ProPrefs; text: string; style: PostStyle; setStyle: (s: PostStyle) => void; onBusy?: (b: boolean) => void; handle: string;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"mine" | "tpl">("mine");
  const btn = useRef<HTMLButtonElement>(null);
  const ds = designState(prefs, style);
  const presets = prefs.presets ?? [];
  const sample = text.trim().slice(0, 40);

  const apply = async (next: ProPrefs, nextStyle?: PostStyle) => {
    if (nextStyle) setStyle(nextStyle);
    setOpen(false);
    onBusy?.(true);
    await saveMyProPrefs(next);
    onBusy?.(false);
  };
  const sw = lookSwatch(ds.plain ? undefined : ds.look);

  return (
    <>
      <button ref={btn} type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="dialog" aria-label={`Diseño: ${ds.name}`}
        style={{ display: "flex", alignItems: "center", gap: 8, height: 36, padding: "0 10px 0 5px", borderRadius: 11, border: "none", cursor: "pointer",
          background: "rgba(127,127,127,.16)", color: "inherit", font: `600 13px ${UI}`, maxWidth: 220, boxShadow: open ? "0 0 0 2px #4AA8F5" : undefined }}>
        <span aria-hidden style={{ width: 24, height: 24, borderRadius: 7, flex: "none", boxSizing: "border-box", ...sw,
          ...(ds.plain ? { boxShadow: "inset 0 0 0 1.5px rgba(127,127,127,.6)" } : null) }} />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ds.name}</span>
        {ds.modified && <span style={{ flex: "none", background: "#4a3c08", color: "#ffd84a", font: `700 10px ${UI}`, padding: "2px 6px", borderRadius: 99 }}>modificado</span>}
        <span aria-hidden style={{ opacity: .55, flex: "none" }}>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <Popover anchor={btn.current} onClose={() => setOpen(false)} width={440}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            <b style={{ font: `700 14px ${UI}`, flex: 1 }}>Diseño del post</b>
            <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new Event(OPEN_PRO_STUDIO)); }}
              style={{ border: "none", background: "none", color: "#4AA8F5", font: `600 12.5px ${UI}`, cursor: "pointer" }}>Abrir Estudio ›</button>
          </div>
          <div role="tablist" style={{ display: "flex", gap: 3, padding: 3, borderRadius: 10, background: "rgba(255,255,255,.06)", marginBottom: 10 }}>
            {([["mine", "Mis diseños"], ["tpl", "Plantillas"]] as const).map(([id, label]) => (
              <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}
                style={{ flex: 1, height: 30, borderRadius: 8, border: "none", cursor: "pointer", font: `600 12.5px ${UI}`,
                  background: tab === id ? "rgba(255,255,255,.14)" : "transparent", color: tab === id ? "#fff" : "#aaa" }}>{label}</button>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, maxHeight: 330, overflowY: "auto" }}>
            {tab === "mine" ? <>
              <Tile label="Sin diseño" on={ds.plain} onClick={() => apply({ ...prefs, plain: true })}>
                <div style={{ height: 58, display: "grid", placeItems: "center", color: "#888", font: `600 12px ${UI}` }}>Normal</div>
              </Tile>
              {presets.map(p => (
                <Tile key={p.id} label={p.name} on={!ds.plain && prefs.active === p.id}
                  onClick={() => apply({ ...prefs, plain: undefined, active: p.id, look: strip(p.look) }, p.look.style ? cleanPostStyle(p.look.style as PostStyle) : undefined)}>
                  <LookSample look={p.look} text={sample} style={(p.look.style as PostStyle) ?? style} handle={handle} compact />
                </Tile>
              ))}
              <Tile label="Crear" on={false} onClick={() => { setOpen(false); window.dispatchEvent(new Event(OPEN_PRO_STUDIO)); }}>
                <div style={{ height: 58, display: "grid", placeItems: "center", color: "#4AA8F5", font: `700 24px ${UI}` }}>+</div>
              </Tile>
            </> : <>{POST_DESIGNS.map((d, i) => (
              <Tile key={d.name} label={d.name} on={designOn(prefs, ds, i)} onClick={() => apply(withDesign(prefs, i), designStyle(i))}>
                <LookSample look={d.look} text={sample} style={d.look.style as PostStyle} handle={handle} compact />
              </Tile>
            ))}{BOX_TEMPLATES.map((t, i) => {
              const { name, ...rest } = t;
              const look: PostLook = { frame: { ...rest, id: `t${i}` } };
              return (
                <Tile key={name} label={name} on={!ds.plain && !prefs.active && prefs.look?.frame?.id === `t${i}`}
                  onClick={() => apply({ ...prefs, plain: undefined, active: undefined, look: { ...strip(prefs.look), frame: look.frame, theme: undefined, card: undefined } })}>
                  <LookSample look={look} text={sample} style={style} handle={handle} compact />
                </Tile>
              );
            })}</>}
          </div>
        </Popover>
      )}
    </>
  );
}

function Tile({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label}
      style={{ display: "grid", gap: 4, padding: 5, borderRadius: 12, border: "none", cursor: "pointer", textAlign: "left", color: "#ddd",
        background: on ? "rgba(74,168,245,.14)" : "rgba(255,255,255,.05)", boxShadow: on ? "inset 0 0 0 2px #4AA8F5" : undefined }}>
      <span style={{ display: "block", pointerEvents: "none", overflow: "hidden", borderRadius: 8, maxHeight: 74 }}>{children}</span>
      <span style={{ font: `600 11.5px ${UI}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "0 2px" }}>{label}</span>
    </button>
  );
}

/** Anchored menu: opens below the button when there is room, else above; closes on outside tap / Esc. */
export function Popover({ anchor, onClose, children, width = 300 }: { anchor: HTMLElement | null; onClose: () => void; children: React.ReactNode; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; up: boolean } | null>(null);
  useEffect(() => {
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const w = Math.min(width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
    const up = window.innerHeight - r.bottom < 380 && r.top > window.innerHeight - r.bottom;
    setPos({ left, top: up ? r.top - 8 : r.bottom + 8, up });
    const off = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", esc, true); };
  }, [anchor, onClose, width]);
  if (!pos || typeof document === "undefined") return null;
  return createPortal(
    <div ref={ref} role="dialog" data-mnemo-ui="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
      style={{ position: "fixed", left: pos.left, top: pos.top, transform: pos.up ? "translateY(-100%)" : undefined, width: Math.min(width, window.innerWidth - 16),
        zIndex: 2147483000, background: "#1d1c22", color: "#f4f2f7", borderRadius: 18, border: "1px solid rgba(255,255,255,.12)",
        boxShadow: "0 18px 50px rgba(0,0,0,.55)", padding: 12, font: `500 13px ${UI}` }}>
      {children}
    </div>, document.body);
}

/**
 * v6 (4e): the designs as a horizontal strip right under the writer — tap to try it on the post (live preview above),
 * «Editar …» / «Crear» open Estudio Pro. Without Pro the strip shows the templates with a lock (→ /pro).
 */
export function DesignStrip({ prefs, text, style, setStyle, onBusy, handle }: {
  prefs: ProPrefs | null; text: string; style: PostStyle; setStyle: (s: PostStyle) => void; onBusy?: (b: boolean) => void; handle: string;
}) {
  const sample = text.trim().slice(0, 40);
  const ds = prefs ? designState(prefs, style) : null;
  const apply = async (next: ProPrefs, nextStyle?: PostStyle) => {
    if (nextStyle) setStyle(nextStyle);
    onBusy?.(true);
    await saveMyProPrefs(next);
    onBusy?.(false);
  };
  const studio = () => window.dispatchEvent(new Event(OPEN_PRO_STUDIO));
  const toPro = () => { window.location.href = "/pro"; };
  const tile = (key: string, label: string, on: boolean, onClick: () => void, body: React.ReactNode, lock?: boolean) => (
    <button key={key} type="button" className="v6-dstrip__tile v6-press" aria-pressed={on} aria-label={lock ? `${label} (Pro)` : label} onClick={onClick}>
      <span className="v6-dstrip__img">{body}{lock && <span className="v6-dstrip__lock" aria-hidden><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>}</span>
      <span className="v6-dstrip__name" data-no-i18n={key.startsWith("p:") || undefined}>{label}</span>
    </button>
  );
  const presets = prefs?.presets ?? [];
  return (
    <div className="v6-dstrip">
      <div className="v6-dstrip__head">
        <b>Diseño del post</b>
        {prefs
          ? <button type="button" className="v6-link" onClick={studio}>{ds && !ds.plain ? <>Editar «<span data-no-i18n="">{ds.name}</span>» ›</> : "Crear nuevo ›"}</button>
          : <a className="v6-link" href="/pro">Hazte Pro ›</a>}
      </div>
      <div className="v6-dstrip__row" role="listbox" aria-label="Diseño del post">
        {tile("plain", "Sin diseño", !ds || ds.plain, () => { if (prefs) void apply({ ...prefs, plain: true }); },
          <span className="v6-dstrip__none" />)}
        {presets.map(p => tile(`p:${p.id}`, p.name, !!ds && !ds.plain && prefs!.active === p.id,
          () => void apply({ ...prefs!, plain: undefined, active: p.id, look: strip(p.look) }, p.look.style ? cleanPostStyle(p.look.style as PostStyle) : undefined),
          <LookSample look={p.look} text={sample} style={(p.look.style as PostStyle) ?? style} handle={handle} compact />))}
        {POST_DESIGNS.map((d, i) => tile(`d${i}`, d.name, designOn(prefs, ds, i),
          () => (prefs ? void apply(withDesign(prefs, i), designStyle(i)) : toPro()),
          <LookSample look={d.look} text={sample} style={d.look.style as PostStyle} handle={handle} compact />, !prefs))}
        {BOX_TEMPLATES.map((t, i) => {
          const { name, ...rest } = t;
          const look: PostLook = { frame: { ...rest, id: `t${i}` } };
          const on = !!ds && !ds.plain && !prefs?.active && prefs?.look?.frame?.id === `t${i}`;
          return tile(`t${i}`, name, on,
            () => (prefs ? void apply({ ...prefs, plain: undefined, active: undefined, look: { ...strip(prefs.look), frame: look.frame, theme: undefined, card: undefined } }) : toPro()),
            <LookSample look={look} text={sample} style={style} handle={handle} compact />, !prefs);
        })}
        {prefs && tile("new", "Crear", false, studio, <span className="v6-dstrip__plus">+</span>)}
      </div>
      <p className="v6-dstrip__hint">{prefs ? "Toca un diseño para probarlo en tu post." : "Los diseños de post son de myLand Pro."}</p>
    </div>
  );
}
