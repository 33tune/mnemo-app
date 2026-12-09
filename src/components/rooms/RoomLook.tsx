"use client";
/**
 * Personalizar mis salas (2026-12-01): like the post boxes — ready-made styles ("Para empezar"), your own saved styles
 * ("Tus estilos", up to 8) and a maker with every option (theme, bar color, background, button color, font, bubbles,
 * corners, frame). Plus the pinned rules / description. room = null edits the default (and every open room of theirs).
 */
import React, { useEffect, useMemo, useState } from "react";
import { MAX_ROOM_DESIGNS, myChatPrefs, saveDesigns, saveLook, type LiveRoom, type RoomDesign, type RoomStyle, type RoomTheme } from "@/lib/chatRooms";
import { useViewerId } from "@/lib/viewer";
import { RAv, RI, RIco, ROOM_ACCENTS, ROOM_BGS, ROOM_FONTS, ROOM_FRAMES, ROOM_TEMPLATES, ROOM_THEMES, roomLook, SalaCard, useFaces } from "./RoomBits";

export const OPEN_LOOK = "ml-open-chatroom-look";
export function openRoomLook(room: string | null = null, start?: { style: RoomStyle | null; rules: string | null }) {
  window.dispatchEvent(new CustomEvent(OPEN_LOOK, { detail: { room, start } }));
}

const font = "var(--gf-font)";
const Foot = ({ children }: { children: React.ReactNode }) => <p className="gf-foot" style={{ margin: "16px 2px 7px" }}>{children}</p>;
const BAR_COLORS = ["#1f8be0", "#1fa86a", "#e8459a", "#8a5cf0", "#f08a1f", "#e5484d", "#7fb800", "#2c3a5c", "#0f3d12", "#5a0a1e", "#111111", "#c9ccd2"];
const BODY_COLORS = ["#ffffff", "#f3f0ff", "#fff0f6", "#eefbf2", "#fff8e6", "#e8f4ff", "#1a2338", "#04140a", "#160609", "#111111"];
const strip = (d: RoomStyle & { id?: string; name?: string }): RoomStyle => { const { id: _i, name: _n, ...st } = d; return st; };
const sameStyle = (a: RoomStyle, b: RoomStyle) => JSON.stringify(strip(a)) === JSON.stringify(strip(b));
const newId = () => Math.random().toString(36).slice(2, 10);

/** A little chat window in a style (tiles). */
function MiniRoom({ st, label }: { st: RoomStyle; label?: string }) {
  const lk = roomLook(st);
  return (
    <div className={`cr-card ${lk.cls}`} style={{ ...lk.vars, pointerEvents: "none", boxShadow: "0 0 0 .5px rgba(0,0,0,.25)" }} aria-hidden>
      <div className="cr-bar" style={{ height: 20, fontSize: 10.5, padding: "0 6px", gap: 4 }}><span className="cr-ico" style={{ width: 12, height: 12 }} /><b>{label ?? "Sala"}</b></div>
      <div className="cr-msgs" style={{ padding: "6px 7px", gap: 3, overflow: "hidden", height: 52 }}>
        <div className="cr-m__t" style={{ font: "600 10px/1.2 var(--cr-font)" }}><b style={{ color: "var(--cr-ac)", fontSize: 10 }}>luna</b><p style={{ fontSize: 10.5, padding: st.bubbles ? "3px 7px" : 0 }}>holaa</p></div>
        <div className="cr-m__t" style={{ font: "600 10px/1.2 var(--cr-font)" }}><b style={{ color: "#c2186b", fontSize: 10 }}>rawr</b><p style={{ fontSize: 10.5, padding: st.bubbles ? "3px 7px" : 0 }}>re lindo</p></div>
      </div>
    </div>
  );
}

function Tile({ on, label, onClick, onEdit, children }: { on: boolean; label: string; onClick: () => void; onEdit?: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: "relative" }}>
      <button type="button" className="gf-group" aria-pressed={on} onClick={onClick}
        style={{ width: "100%", padding: 6, border: 0, cursor: "pointer", display: "grid", gap: 5, textAlign: "left", boxShadow: on ? "0 0 0 2px var(--ml-focus, #f5f5f7)" : undefined }}>
        {children}
        <span style={{ font: `600 11.5px ${font}`, color: "var(--gf-ink2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: onEdit ? 22 : 0 }} data-no-i18n="">{label}</span>
      </button>
      {onEdit && (
        <button type="button" className="gf-btn gf-btn--round" aria-label={`Editar ${label}`} onClick={onEdit}
          style={{ position: "absolute", right: 4, bottom: 3, width: 24, height: 24, minWidth: 24 }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" /></svg>
        </button>
      )}
    </div>
  );
}

function ColorRow({ value, options, onPick, auto, autoLabel = "Del tema" }: { value?: string; options: string[]; onPick: (c?: string) => void; auto?: boolean; autoLabel?: string }) {
  return (
    <div className="gf-group" style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: 12, alignItems: "center" }}>
      {auto && <button type="button" className="gf-chip" aria-pressed={!value} onClick={() => onPick(undefined)}>{autoLabel}</button>}
      {options.map(c => (
        <button key={c} type="button" aria-label={c} aria-pressed={value === c} onClick={() => onPick(c)}
          style={{ width: 26, height: 26, borderRadius: 13, border: 0, cursor: "pointer", background: c, boxShadow: value === c ? "0 0 0 2px var(--gf-group,#fff), 0 0 0 4px var(--ml-focus, #f5f5f7)" : "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
      ))}
      <label title="Cualquier color" style={{ position: "relative", width: 26, height: 26, borderRadius: 13, cursor: "pointer", background: "conic-gradient(#f44,#fd4,#4f6,#4df,#46f,#d4f,#f44)", boxShadow: value && !options.includes(value) ? "0 0 0 2px var(--gf-group,#fff), 0 0 0 4px var(--ml-focus, #f5f5f7)" : "inset 0 0 0 1px rgba(0,0,0,.2)" }}>
        <input type="color" value={value ?? "#1f8be0"} onChange={e => onPick(e.target.value)} aria-label="Elegir cualquier color" style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%", height: "100%" }} />
      </label>
    </div>
  );
}

function Seg<T extends string>({ items, value, onPick, label }: { items: { id: T; name: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="gf-seg" role="radiogroup" aria-label={label}>
      {items.map(i => <button key={i.id} type="button" role="radio" aria-checked={value === i.id} aria-selected={value === i.id} onClick={() => onPick(i.id)} style={{ flex: 1 }}>{i.name}</button>)}
    </div>
  );
}

/** The maker: every option of a room style, with a name. */
function StyleMaker({ start, existing, onSave, onCancel, onDelete, preview }: {
  start: RoomDesign; existing: boolean; onSave: (d: RoomDesign) => void; onCancel: () => void; onDelete?: () => void; preview: (st: RoomStyle) => React.ReactNode;
}) {
  const [d, setD] = useState<RoomDesign>(start);
  const set = (p: Partial<RoomDesign>) => setD(x => ({ ...x, ...p }));
  return (
    <div>
      <div style={{ position: "sticky", top: 0, zIndex: 1, padding: "12px 0", background: "var(--gf-body)" }}>{preview(d)}</div>
      <Foot>NOMBRE</Foot>
      <input className="gf-field" value={d.name} maxLength={30} onChange={e => set({ name: e.target.value })} aria-label="Nombre del estilo" style={{ width: "100%", boxSizing: "border-box", height: 40, padding: "0 12px", borderRadius: 10, fontSize: 15 }} />
      <Foot>TEMA BASE</Foot>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {(Object.keys(ROOM_THEMES) as RoomTheme[]).map(k => {
          const t = ROOM_THEMES[k]; const on = (d.theme ?? "aero") === k && !d.bar;
          return (
            <button key={k} type="button" className="gf-group" aria-pressed={on} onClick={() => set({ theme: k, bar: undefined })}
              style={{ padding: 6, border: 0, cursor: "pointer", display: "grid", boxShadow: on ? "0 0 0 2px var(--ml-focus, #f5f5f7)" : undefined }}>
              <span style={{ height: 12, borderRadius: "6px 6px 0 0", background: t.bar }} />
              <span style={{ height: 26, borderRadius: "0 0 6px 6px", background: t.body, boxShadow: "inset 0 0 0 .5px rgba(0,0,0,.15)" }} />
              <span style={{ font: `600 12px ${font}`, color: "var(--gf-ink2)", marginTop: 5 }}>{t.name}</span>
            </button>
          );
        })}
      </div>
      <Foot>COLOR DE LA BARRA</Foot>
      <ColorRow auto value={d.bar} options={BAR_COLORS} onPick={c => set({ bar: c })} />
      <Foot>FONDO DEL CHAT</Foot>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {ROOM_BGS.map(b => {
          const on = (d.bg ?? "tema") === b.id;
          const v = roomLook({ ...d, bg: b.id }).vars as Record<string, string>;
          return (
            <button key={b.id} type="button" className="gf-group" aria-pressed={on} onClick={() => set({ bg: b.id })} style={{ padding: 5, border: 0, cursor: "pointer", boxShadow: on ? "0 0 0 2px var(--ml-focus, #f5f5f7)" : undefined }}>
              <span style={{ display: "block", height: 34, borderRadius: 7, background: v["--cr-body"], boxShadow: "inset 0 0 0 .5px rgba(0,0,0,.2)" }} />
              <span style={{ display: "block", font: `600 11px ${font}`, color: "var(--gf-ink2)", marginTop: 4 }}>{b.name}</span>
            </button>
          );
        })}
        <button type="button" className="gf-group" aria-pressed={d.bg === "color"} onClick={() => set({ bg: "color", body: d.body ?? "#fff0f6" })} style={{ padding: 5, border: 0, cursor: "pointer", boxShadow: d.bg === "color" ? "0 0 0 2px var(--ml-focus, #f5f5f7)" : undefined }}>
          <span style={{ display: "block", height: 34, borderRadius: 7, background: "conic-gradient(#fbd,#bdf,#bfd,#ffd,#fbd)" }} />
          <span style={{ display: "block", font: `600 11px ${font}`, color: "var(--gf-ink2)", marginTop: 4 }}>Un color</span>
        </button>
      </div>
      {d.bg === "color" && <div style={{ marginTop: 8 }}><ColorRow value={d.body} options={BODY_COLORS} onPick={c => set({ body: c ?? "#ffffff" })} /></div>}
      <Foot>COLOR DE LOS BOTONES Y TU NOMBRE</Foot>
      <ColorRow auto value={d.accent} options={ROOM_ACCENTS} onPick={c => set({ accent: c })} />
      <Foot>LETRA</Foot>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {ROOM_FONTS.map(f => <button key={f.id} type="button" className="gf-chip" aria-pressed={(d.font ?? "sistema") === f.id} onClick={() => set({ font: f.id })} style={{ fontFamily: f.css }}>{f.name}</button>)}
      </div>
      <Foot>MENSAJES</Foot>
      <Seg label="Mensajes" items={[{ id: "planos", name: "Planos" }, { id: "burbujas", name: "En burbujas" }]} value={d.bubbles ? "burbujas" : "planos"} onPick={v => set({ bubbles: v === "burbujas" })} />
      <Foot>ESQUINAS</Foot>
      <Seg label="Esquinas" items={[{ id: "rectas", name: "Rectas" }, { id: "suaves", name: "Suaves" }, { id: "redondas", name: "Redondas" }]} value={d.round ?? "suaves"} onPick={v => set({ round: v })} />
      <Foot>MARCO</Foot>
      <Seg label="Marco" items={ROOM_FRAMES} value={d.frame ?? "vidrio"} onPick={v => set({ frame: v })} />
      <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
        <button type="button" className="gf-btn" onClick={onCancel} style={{ flex: 1, justifyContent: "center", height: 44, borderRadius: 999 }}>Cancelar</button>
        <button type="button" className="gf-btn gf-btn--lima" onClick={() => onSave({ ...d, name: d.name.trim() || "Mi estilo" })} style={{ flex: 2, justifyContent: "center", height: 44, borderRadius: 999 }}>{existing ? "Guardar cambios" : "Guardar y usar"}</button>
      </div>
      {onDelete && <button type="button" className="gf-btn gf-btn--danger" onClick={onDelete} style={{ width: "100%", justifyContent: "center", height: 40, borderRadius: 999, marginTop: 8 }}>Borrar este estilo</button>}
    </div>
  );
}

export function RoomLookEditor({ room, start, phone, onClose }: { room: string | null; start?: { style: RoomStyle | null; rules: string | null }; phone: boolean; onClose: () => void }) {
  const viewer = useViewerId();
  const [style, setStyle] = useState<RoomStyle | null>(start ? start.style ?? {} : null);
  const [rules, setRules] = useState(start?.rules ?? "");
  const [designs, setDesigns] = useState<RoomDesign[]>([]);
  const [making, setMaking] = useState<{ d: RoomDesign; existing: boolean } | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  useEffect(() => { void myChatPrefs().then(p => { if (!start) { setStyle(p?.style ?? {}); setRules(p?.rules ?? ""); } setDesigns(p?.designs ?? []); }); }, [start]);
  const me = useFaces(viewer ? [viewer] : []).get(viewer ?? "");
  const st = style ?? {};
  const sample = (s: RoomStyle): LiveRoom => ({
    id: "sample", owner: viewer ?? "x", handle: me?.handle || "tu_usuario", topic: "Así se ve tu sala", private: false, max_members: 20, seated: 4,
    created_at: new Date(Date.now() - 20 * 60_000).toISOString(), ends_at: new Date(Date.now() + 40 * 60_000).toISOString(), my_state: "in", faces: viewer ? [viewer] : [], tier: null, style: s,
  });
  const preview = (s: RoomStyle) => {
    const lk = roomLook(s);
    return (
      <div style={{ display: "grid", gridTemplateColumns: phone ? "1fr" : "1fr 1fr", gap: 10 }}>
        <SalaCard room={sample(s)} style={{ pointerEvents: "none" }} compact={phone} />
        {!phone && (
          <div className={`cr-card ${lk.cls}`} style={{ ...lk.vars, pointerEvents: "none", display: "flex", flexDirection: "column" }} aria-hidden>
            <div className="cr-bar"><span className="cr-ico"><RIco d={RI.chat} s={11} /></span><b>Así se ve tu sala</b></div>
            {rules.trim() && <div className="cr-pinned" style={{ padding: "6px 9px", fontSize: 11.5 }}><span className="cr-pinned__i" /><div style={{ minWidth: 0 }}><b>Fijado</b><p>{rules.trim()}</p></div></div>}
            <div className="cr-msgs" style={{ flex: 1, padding: "8px 9px", gap: 6 }}>
              {[["luna", "alguien vio el post de nico??"], [me?.handle || "tú", "siii re lindo el zorrito"]].map(([h, t], i) => (
                <div key={i} className="cr-m" style={{ padding: 0 }}><RAv id={String(i)} handle={h} size={18} />
                  <div className="cr-m__t"><b style={{ color: i ? "var(--cr-ac)" : "#c2186b", fontSize: 11.5 }}>{h}</b><p style={{ fontSize: 11.5 }}>{t}</p></div></div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };
  const persistDesigns = async (next: RoomDesign[]) => { setDesigns(next); const saved = await saveDesigns(next); if (saved) setDesigns(saved); };
  const apply = async (s: RoomStyle) => {
    setStyle(s); setState("saving");
    setState((await saveLook(room, s, rules.trim() || null)) ? "saved" : "error");
  };
  const save = async () => {
    setState("saving");
    const ok = await saveLook(room, st, rules.trim() || null);
    setState(ok ? "saved" : "error");
    if (ok) window.setTimeout(onClose, 450);
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2147481400, background: phone ? undefined : "rgba(0,0,0,.4)", display: "grid", placeItems: phone ? "stretch" : "center" }}
      data-mnemo-ui="" data-export-skip="" onMouseDown={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} onKeyDown={e => { if (e.key === "Escape") onClose(); e.stopPropagation(); }}>
      <section className="gf-win ml-glasswin" role="dialog" aria-label="Personalizar mis salas"
        style={{ width: phone ? "100%" : "min(520px, calc(100vw - 28px))", height: phone ? "100%" : "min(800px, calc(100vh - 40px))", borderRadius: phone ? 0 : 18, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div className={phone ? "gf-head gf-head--phone" : "gf-head"}>
          <h2 className="gf-title" style={{ flex: 1, fontSize: 20 }}>{making ? (making.existing ? "Editar estilo" : "Crear un estilo") : room ? "Personalizar la sala" : "Personalizar mis salas"}</h2>
          <button type="button" className="gf-btn gf-btn--round" onClick={making ? () => setMaking(null) : onClose} aria-label={making ? "Volver" : "Cerrar"}><RIco d={making ? RI.back : RI.close} s={14} /></button>
        </div>
        {style === null ? <p style={{ padding: 16, color: "var(--gf-ink3)" }}>Cargando…</p> : making ? (
          <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 18px" }}>
            <StyleMaker key={making.d.id} start={making.d} existing={making.existing} preview={preview} onCancel={() => setMaking(null)}
              onDelete={making.existing ? () => { void persistDesigns(designs.filter(x => x.id !== making.d.id)); setMaking(null); } : undefined}
              onSave={async d => {
                const next = designs.some(x => x.id === d.id) ? designs.map(x => (x.id === d.id ? d : x)) : [d, ...designs].slice(0, MAX_ROOM_DESIGNS);
                setMaking(null);
                await persistDesigns(next);
                await apply(strip(d));
              }} />
          </div>
        ) : <>
          <div style={{ flex: "none", padding: "14px 16px", background: "var(--gf-check, transparent)" }}>{preview(st)}</div>
          <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 18px" }}>
            <Foot>REGLAS O DESCRIPCIÓN · QUEDA FIJADA ARRIBA DEL CHAT</Foot>
            <textarea className="gf-field" value={rules} maxLength={300} rows={3} placeholder="Ej.: Hablamos de música de los 2000. Sin spam, buena onda." aria-label="Reglas o descripción"
              onChange={e => { setRules(e.target.value); setState("idle"); }} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", minHeight: 70, padding: "10px 12px", font: `500 15px/1.4 ${font}`, borderRadius: 12 }} />
            <p style={{ margin: "5px 4px 0", font: `500 12px ${font}`, color: "var(--gf-ink3)" }}>{rules.length} / 300</p>
            <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" disabled={designs.length >= MAX_ROOM_DESIGNS}
              onClick={() => setMaking({ d: { ...st, id: newId(), name: `Estilo ${designs.length + 1}` }, existing: false })}
              style={{ width: "100%", height: 46, marginTop: 16, font: `700 15px ${font}` }}>{designs.length >= MAX_ROOM_DESIGNS ? `Tienes ${MAX_ROOM_DESIGNS} estilos (el máximo)` : "+ Crear un estilo"}</button>
            {designs.length > 0 && <>
              <Foot>TUS ESTILOS · TOCA PARA USAR · LÁPIZ PARA EDITAR</Foot>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                {designs.map(d => <Tile key={d.id} on={sameStyle(d, st)} label={d.name} onClick={() => { setStyle(strip(d)); setState("idle"); }} onEdit={() => setMaking({ d, existing: true })}><MiniRoom st={d} label={d.name} /></Tile>)}
              </div>
            </>}
            <Foot>PARA EMPEZAR · LÁPIZ PARA HACERLO TUYO</Foot>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
              {ROOM_TEMPLATES.map(t => (
                <Tile key={t.name} on={sameStyle(strip(t), st)} label={t.name} onClick={() => { setStyle(strip(t)); setState("idle"); }}
                  onEdit={() => setMaking({ d: { ...strip(t), id: newId(), name: t.name }, existing: false })}><MiniRoom st={t} label={t.name} /></Tile>
              ))}
            </div>
            <p style={{ margin: "14px 4px 0", font: `500 12.5px/1.45 ${font}`, color: "var(--gf-ink3)" }}>
              {room ? "Se aplica a esta sala y queda como tu estilo para las próximas." : "Se aplica a tus salas abiertas y a las que abras después."} Los blinkies que armaste en Estudio Pro los pones en tus mensajes, desde la sala.
            </p>
          </div>
          <div style={{ flex: "none", padding: "10px 16px calc(12px + env(safe-area-inset-bottom, 0px))", borderTop: "0.5px solid var(--gf-hair)" }}>
            <button type="button" className="gf-btn gf-btn--lima" disabled={state === "saving"} onClick={save}
              style={{ width: "100%", justifyContent: "center", height: 46, borderRadius: 999, fontSize: 15.5 }}>
              {state === "saving" ? "Guardando…" : state === "saved" ? "Guardado" : state === "error" ? "No se pudo. Prueba de nuevo" : "Guardar"}
            </button>
          </div>
        </>}
      </section>
    </div>
  );
}
