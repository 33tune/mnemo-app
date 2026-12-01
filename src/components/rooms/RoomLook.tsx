"use client";
/**
 * Personalizar mis salas (2026-12-01): theme, accent, frame, background and the pinned rules / description of the
 * person's chat rooms. room = null edits the default (and every open room of theirs); a room id edits that one.
 */
import React, { useEffect, useMemo, useState } from "react";
import { myChatPrefs, saveLook, type LiveRoom, type RoomStyle, type RoomTheme } from "@/lib/chatRooms";
import { useViewerId } from "@/lib/viewer";
import { RAv, RI, RIco, ROOM_ACCENTS, ROOM_BGS, ROOM_FRAMES, ROOM_THEMES, roomLook, SalaCard, useFaces } from "./RoomBits";

export const OPEN_LOOK = "ml-open-chatroom-look";
export function openRoomLook(room: string | null = null, start?: { style: RoomStyle | null; rules: string | null }) {
  window.dispatchEvent(new CustomEvent(OPEN_LOOK, { detail: { room, start } }));
}

const Foot = ({ children }: { children: React.ReactNode }) => <p className="gf-foot" style={{ margin: "16px 2px 7px" }}>{children}</p>;

export function RoomLookEditor({ room, start, phone, onClose }: { room: string | null; start?: { style: RoomStyle | null; rules: string | null }; phone: boolean; onClose: () => void }) {
  const viewer = useViewerId();
  const [style, setStyle] = useState<RoomStyle | null>(start ? start.style ?? {} : null);
  const [rules, setRules] = useState(start?.rules ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  useEffect(() => { if (!start) void myChatPrefs().then(p => { setStyle(p?.style ?? {}); setRules(p?.rules ?? ""); }); }, [start]);
  const me = useFaces(viewer ? [viewer] : []).get(viewer ?? "");
  const st = style ?? {};
  const set = (patch: Partial<RoomStyle>) => { setStyle({ ...st, ...patch }); setState("idle"); };
  const sample: LiveRoom = useMemo(() => ({
    id: "sample", owner: viewer ?? "x", handle: me?.handle || "tu_usuario", topic: "Así se ve tu sala", private: false, max_members: 20, seated: 4,
    created_at: new Date(Date.now() - 20 * 60_000).toISOString(), ends_at: new Date(Date.now() + 40 * 60_000).toISOString(), my_state: "in", faces: viewer ? [viewer] : [], tier: null, style: st,
  }), [viewer, me?.handle, st]);
  const look = roomLook(st);
  const save = async () => {
    setState("saving");
    const ok = await saveLook(room, st, rules.trim() || null);
    setState(ok ? "saved" : "error");
    if (ok) window.setTimeout(onClose, 500);
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2147481400, background: phone ? undefined : "rgba(0,0,0,.4)", display: "grid", placeItems: phone ? "stretch" : "center" }}
      data-mnemo-ui="" data-export-skip="" onMouseDown={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} onKeyDown={e => { if (e.key === "Escape") onClose(); e.stopPropagation(); }}>
      <section className="gf-win" role="dialog" aria-label="Personalizar mis salas"
        style={{ width: phone ? "100%" : "min(480px, calc(100vw - 28px))", height: phone ? "100%" : "min(760px, calc(100vh - 40px))", borderRadius: phone ? 0 : 18, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div className={phone ? "gf-head gf-head--phone" : "gf-head"}>
          <h2 className="gf-title" style={{ flex: 1, fontSize: 20 }}>{room ? "Personalizar la sala" : "Personalizar mis salas"}</h2>
          <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar"><RIco d={RI.close} s={14} /></button>
        </div>
        {style === null ? <p style={{ padding: 16, color: "var(--gf-ink3)" }}>Cargando…</p> : <>
          {/* Live preview: the card in Explorar / the Feed + a piece of the open chat */}
          <div style={{ flex: "none", display: "grid", gridTemplateColumns: phone ? "1fr" : "1fr 1fr", gap: 10, padding: "14px 16px", background: "var(--gf-check, transparent)" }}>
            <SalaCard room={sample} style={{ pointerEvents: "none" }} compact={phone} />
            {!phone && (
              <div className={`cr-card ${look.cls}`} style={{ ...look.vars, pointerEvents: "none", display: "flex", flexDirection: "column" }} aria-hidden>
                <div className="cr-bar"><span className="cr-ico"><RIco d={RI.chat} s={11} /></span><b>Así se ve tu sala</b></div>
                {rules.trim() && <div className="cr-pinned" style={{ padding: "6px 9px", fontSize: 11.5 }}><span className="cr-pinned__i" /><div style={{ minWidth: 0 }}><b>Fijado</b><p>{rules.trim()}</p></div></div>}
                <div style={{ flex: 1, padding: "8px 9px", display: "grid", gap: 6, alignContent: "start" }}>
                  {[["luna", "alguien vio el post de nico??"], [me?.handle || "tú", "siii re lindo el zorrito"]].map(([h, t], i) => (
                    <div key={i} style={{ display: "flex", gap: 6 }}><RAv id={String(i)} handle={h} size={18} />
                      <div style={{ font: "500 11.5px/1.3 var(--gf-font)", color: "var(--cr-text)" }}><b style={{ color: i ? "var(--cr-ac)" : "#c2186b" }}>{h}</b> {t}</div></div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 18px" }}>
            <Foot>REGLAS O DESCRIPCIÓN · QUEDA FIJADA ARRIBA DEL CHAT</Foot>
            <textarea className="gf-field" value={rules} maxLength={300} rows={3} placeholder="Ej.: Hablamos de música de los 2000. Sin spam, buena onda." aria-label="Reglas o descripción"
              onChange={e => { setRules(e.target.value); setState("idle"); }} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", minHeight: 76, padding: "10px 12px", font: "500 15px/1.4 var(--gf-font)", borderRadius: 12 }} />
            <p style={{ margin: "5px 4px 0", font: "500 12px var(--gf-font)", color: "var(--gf-ink3)" }}>{rules.length} / 300</p>
            <Foot>TEMA</Foot>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {(Object.keys(ROOM_THEMES) as RoomTheme[]).map(k => {
                const t = ROOM_THEMES[k];
                const on = (st.theme ?? "aero") === k;
                return (
                  <button key={k} type="button" className="gf-group" aria-pressed={on} onClick={() => set({ theme: k })}
                    style={{ padding: 6, border: 0, cursor: "pointer", display: "grid", gap: 0, boxShadow: on ? "0 0 0 2px #9ccc20" : undefined }}>
                    <span style={{ height: 12, borderRadius: "6px 6px 0 0", background: t.bar }} />
                    <span style={{ height: 30, borderRadius: "0 0 6px 6px", background: t.body, boxShadow: "inset 0 0 0 .5px rgba(0,0,0,.15)" }} />
                    <span style={{ font: "600 12px var(--gf-font)", color: "var(--gf-ink2)", marginTop: 5 }}>{t.name}</span>
                  </button>
                );
              })}
            </div>
            <Foot>COLOR DE LOS BOTONES Y TU NOMBRE</Foot>
            <div className="gf-group" style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 12 }}>
              <button type="button" className="gf-chip" aria-pressed={!st.accent} onClick={() => set({ accent: undefined })}>Del tema</button>
              {ROOM_ACCENTS.map(c => (
                <button key={c} type="button" aria-label={c} aria-pressed={st.accent === c} onClick={() => set({ accent: c })}
                  style={{ width: 28, height: 28, borderRadius: 14, border: 0, cursor: "pointer", background: c, boxShadow: st.accent === c ? "0 0 0 2px var(--gf-group,#fff), 0 0 0 4px #9ccc20" : "inset 0 0 0 1px rgba(0,0,0,.2)" }} />
              ))}
            </div>
            <Foot>MARCO</Foot>
            <div className="gf-seg" role="radiogroup" aria-label="Marco">
              {ROOM_FRAMES.map(f => <button key={f.id} type="button" role="radio" aria-checked={(st.frame ?? "vidrio") === f.id} aria-selected={(st.frame ?? "vidrio") === f.id} onClick={() => set({ frame: f.id })} style={{ flex: 1 }}>{f.name}</button>)}
            </div>
            <Foot>FONDO DEL CHAT</Foot>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {ROOM_BGS.map(b => {
                const on = (st.bg ?? "tema") === b.id;
                const v = roomLook({ ...st, bg: b.id }).vars as Record<string, string>;
                return (
                  <button key={b.id} type="button" className="gf-group" aria-pressed={on} onClick={() => set({ bg: b.id })}
                    style={{ padding: 5, border: 0, cursor: "pointer", boxShadow: on ? "0 0 0 2px #9ccc20" : undefined }}>
                    <span style={{ display: "block", height: 40, borderRadius: 7, background: v["--cr-body"], boxShadow: "inset 0 0 0 .5px rgba(0,0,0,.2)" }} />
                    <span style={{ display: "block", font: "600 11.5px var(--gf-font)", color: "var(--gf-ink2)", marginTop: 4 }}>{b.name}</span>
                  </button>
                );
              })}
            </div>
            <p style={{ margin: "14px 4px 0", font: "500 12.5px/1.45 var(--gf-font)", color: "var(--gf-ink3)" }}>
              {room ? "Se aplica a esta sala y queda como tu estilo para las próximas." : "Se aplica a tus salas abiertas y a las que abras después."}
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
