"use client";
/**
 * Mis salas (2026-12-01, acordado con el usuario): Estudio Pro › Mis salas. Save the whole room (card + room) in a slot
 * and switch between them. Pro: 3 · Fundador: 5. Without Pro they stay saved with a lock ("Hazte Pro para usarlas").
 */
import React, { useCallback, useEffect, useState } from "react";
import { deletePreset, listPresets, presetError, renamePreset, type PresetList, type RoomPreset } from "@/lib/roomPresets";
import { CREEM_ON } from "@/lib/payProvider";

const font = "var(--gf-font)";
export interface PresetActions { save: (name: string, id?: string | null) => Promise<string | null>; apply: (id: string) => Promise<string | null> }

function Thumb({ p, locked }: { p: RoomPreset; locked?: boolean }) {
  const t = p.thumb ?? {};
  const wall = t.wallpaper && /^https?:\/\//.test(t.wallpaper) ? `url("${t.wallpaper}") center/cover` : undefined;
  const photo = t.photo && /^https?:\/\//.test(t.photo) ? t.photo : null;
  return (
    <span aria-hidden style={{ position: "relative", width: 72, height: 48, borderRadius: 9, flex: "none", overflow: "hidden", display: "grid", placeItems: "center",
      background: wall ?? t.bg ?? "#16141c", boxShadow: "inset 0 0 0 .5px rgba(0,0,0,.3)", filter: locked ? "grayscale(.6) brightness(.75)" : undefined }}>
      <span style={{ width: 20, height: 28, borderRadius: 4, background: t.cardBg || "rgba(255,255,255,.9)", boxShadow: "0 1px 3px rgba(0,0,0,.35)", display: "grid", placeItems: "center", overflow: "hidden" }}>
        {photo && <img src={photo} alt="" style={{ width: 12, height: 12, borderRadius: 6, objectFit: "cover" }} />}
      </span>
      {locked && <span style={{ position: "absolute", width: 24, height: 24, borderRadius: 12, display: "grid", placeItems: "center", background: "rgba(255,255,255,.92)", color: "#15171a" }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>}
    </span>
  );
}

export function MisSalas({ actions, locked }: { actions?: PresetActions; locked?: boolean }) {
  const [list, setList] = useState<PresetList | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null);
  const reload = useCallback(() => listPresets().then(setList), []);
  useEffect(() => { void reload(); }, [reload]);

  if (list === undefined) return <p style={{ color: "var(--gf-ink3)", font: `500 13px ${font}` }}>Cargando…</p>;
  if (list === null) return <p style={{ color: "var(--gf-ink2)" }}>No se pudieron cargar tus salas.</p>;
  const isLocked = locked || list.limit === 0;
  const items = list.items;
  const lastApplied = items.reduce<RoomPreset | null>((a, b) => (b.applied_at && (!a?.applied_at || b.applied_at > a.applied_at) ? b : a), null);
  const free = Math.max(0, list.limit - items.length);
  const say = (m: string | null) => { setMsg(m); if (m) window.setTimeout(() => setMsg(null), 4000); };

  const doSave = async (id: string | null, name: string) => {
    if (!actions) return;
    setBusy(id ?? "new");
    const err = await actions.save(name, id);
    setBusy(null); setNaming(null);
    if (err) say(presetError(err)); else { say(id ? "Sala reemplazada por la actual." : "Sala guardada."); void reload(); }
  };
  const doApply = async (id: string) => {
    if (!actions) return;
    setBusy(id); setConfirm(null);
    const err = await actions.apply(id);
    setBusy(null);
    if (err) say(presetError(err));
  };

  return (
    <div>
      <p style={{ margin: "0 2px 12px", font: `500 13px/1.45 ${font}`, color: "var(--gf-ink2)" }}>
        Guarda tu card y tu sala completas y cambia entre ellas cuando quieras. {CREEM_ON ? "Pro: 3 salas." : "Pro: 3 salas · Fundador: 5."}
      </p>
      {isLocked && (
        <div className="gf-group" style={{ padding: 14, marginBottom: 12 }}>
          <b style={{ display: "block", font: `700 15px ${font}`, color: "var(--gf-ink)" }}>Hazte Pro para usarlas</b>
          <p style={{ margin: "4px 0 10px", font: `500 12.5px/1.45 ${font}`, color: "var(--gf-ink2)" }}>{items.length ? "Tus salas siguen guardadas. Vuelves a usarlas cuando vuelvas a Pro." : (CREEM_ON ? "Con Pro guardas hasta 3 salas." : "Con Pro guardas hasta 3 salas (5 con Fundador).")}</p>
          <a href="/store?from=mis_salas" className="gf-btn gf-btn--lima" style={{ display: "flex", justifyContent: "center", height: 40, borderRadius: 999, textDecoration: "none" }}>Hazte Pro</a>
        </div>
      )}
      <div className="gf-group" style={{ display: "grid" }}>
        {items.map((p, i) => {
          const inUse = lastApplied?.id === p.id;
          return (
            <div key={p.id} style={{ borderTop: i ? "0.5px solid var(--gf-hair)" : undefined, padding: "10px 12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Thumb p={p} locked={isLocked} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", font: `600 14.5px ${font}`, color: "var(--gf-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-no-i18n="">{p.name}</b>
                  <small style={{ font: `500 12px ${font}`, color: "var(--gf-ink3)" }}>{inUse ? "Puesta ahora" : `Guardada el ${new Date(p.updated_at).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}`}</small>
                </div>
                {!isLocked && (inUse
                  ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4, font: `700 12.5px ${font}`, color: "var(--gf-lima-text)", whiteSpace: "nowrap" }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>En uso</span>
                  : <button type="button" className="gf-btn gf-btn--lima" disabled={!!busy || !actions} onClick={() => setConfirm(p.id)}>{busy === p.id ? "Poniendo…" : "Poner"}</button>)}
                <button type="button" className="gf-btn gf-btn--round" aria-label={`Opciones de ${p.name}`} aria-expanded={menu === p.id} onClick={() => setMenu(m => (m === p.id ? null : p.id))}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
                </button>
              </div>
              {confirm === p.id && (
                <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "var(--gf-well)", font: `500 12.5px/1.45 ${font}`, color: "var(--gf-ink)" }}>
                  Tu card y tu sala actuales se reemplazan por «{p.name}», también en tu perfil público. Si quieres conservar la actual, guárdala antes en un lugar libre.
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button type="button" className="gf-btn" onClick={() => setConfirm(null)}>Cancelar</button>
                    <button type="button" className="gf-btn gf-btn--lima" onClick={() => void doApply(p.id)}>Poner «{p.name}»</button>
                  </div>
                </div>
              )}
              {menu === p.id && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {!isLocked && <button type="button" className="gf-chip" onClick={() => { setMenu(null); setNaming({ id: p.id, name: p.name }); }}>Cambiar nombre</button>}
                  {!isLocked && actions && <button type="button" className="gf-chip" disabled={!!busy} onClick={() => { setMenu(null); void doSave(p.id, p.name); }}>Reemplazar por la actual</button>}
                  <button type="button" className="gf-chip" style={{ color: "#e5484d" }} onClick={async () => { setMenu(null); if (await deletePreset(p.id)) void reload(); }}>Borrar</button>
                </div>
              )}
              {naming?.id === p.id && (
                <form style={{ display: "flex", gap: 8, marginTop: 10 }} onSubmit={async e => { e.preventDefault(); if (await renamePreset(p.id, naming.name)) { setNaming(null); void reload(); } }}>
                  <input className="gf-field" autoFocus value={naming.name} maxLength={40} aria-label="Nombre de la sala" onChange={e => setNaming({ id: p.id, name: e.target.value })} style={{ flex: 1, height: 36, padding: "0 10px", borderRadius: 9 }} />
                  <button type="submit" className="gf-btn gf-btn--lima">Listo</button>
                </form>
              )}
            </div>
          );
        })}
        {!isLocked && Array.from({ length: free }, (_, i) => (
          <div key={`free${i}`} style={{ borderTop: items.length || i ? "0.5px solid var(--gf-hair)" : undefined, padding: "10px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span aria-hidden style={{ width: 72, height: 48, borderRadius: 9, flex: "none", display: "grid", placeItems: "center", background: "var(--gf-well)", color: "var(--gf-ink3)", boxShadow: "var(--gf-well-edge)", font: `400 22px ${font}` }}>+</span>
              <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", font: `600 14.5px ${font}`, color: "var(--gf-ink)" }}>Lugar libre</b>{i === 0 && <small style={{ font: `500 12px ${font}`, color: "var(--gf-ink3)" }}>{free === 1 ? "Queda 1" : `Quedan ${free}`}</small>}</div>
              {i === 0 && actions && <button type="button" className="gf-btn" disabled={!!busy} onClick={() => setNaming({ id: null, name: `Sala ${items.length + 1}` })}>{busy === "new" ? "Guardando…" : "Guardar la actual"}</button>}
            </div>
            {i === 0 && naming?.id === null && (
              <form style={{ display: "flex", gap: 8, marginTop: 10 }} onSubmit={e => { e.preventDefault(); void doSave(null, naming.name); }}>
                <input className="gf-field" autoFocus value={naming.name} maxLength={40} aria-label="Nombre de la sala" onChange={e => setNaming({ id: null, name: e.target.value })} style={{ flex: 1, height: 36, padding: "0 10px", borderRadius: 9 }} />
                <button type="submit" className="gf-btn gf-btn--lima">Guardar</button>
              </form>
            )}
          </div>
        ))}
        {!items.length && isLocked && <p style={{ margin: 0, padding: 14, font: `500 13px ${font}`, color: "var(--gf-ink3)" }}>Todavía no guardaste ninguna sala.</p>}
      </div>
      {!actions && !isLocked && <p style={{ margin: "10px 2px 0", font: `500 12px ${font}`, color: "var(--gf-ink3)" }}>Para guardar o poner una sala, abre el editor de tu sala.</p>}
      {msg && <p role="status" style={{ margin: "10px 2px 0", font: `600 13px ${font}`, color: "var(--gf-ink)" }}>{msg}</p>}
    </div>
  );
}
