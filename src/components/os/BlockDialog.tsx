"use client";
/** «¿Bloquear a @x?» (2026-12-27): says what changes before doing it; the notice after it can undo it. */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { blockUser, unblockUser } from "@/lib/blocks";
import { shellToast } from "./ShellToast";

const stop = (e: React.SyntheticEvent) => e.stopPropagation();
export function BlockDialog({ id, handle, onClose }: { id: string; handle: string; onClose: () => void }) {
  const [wipe, setWipe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close.current(); } };
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("keydown", esc, true); before?.focus?.({ preventScroll: true }); };
  }, []);
  const who = `@${handle || "?"}`;
  const go = async () => {
    setBusy(true); setFailed(false);
    if (!(await blockUser(id, wipe))) { setBusy(false); setFailed(true); return; }
    shellToast(`Bloqueaste a ${who}`, { label: "Deshacer", run: () => { void unblockUser(id); } });
    close.current();
  };
  return createPortal(
    <div className="ml ml-blk" data-mnemo-ui="" data-export-skip="" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget && !busy) onClose(); }}
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop} onKeyDown={stop}>
      <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Bloquear a ${who}`} className="ml-blk__box">
        <h2>{`¿Bloquear a ${who}?`}</h2>
        <ul>
          <li>No verás más sus posts, respuestas ni avisos.</li>
          <li>No podrá escribir en tu muro, responderte ni mencionarte.</li>
          <li>No le avisamos. Puedes quitar el bloqueo en Vos › Cuenta.</li>
        </ul>
        <label className="ml-blk__wipe">
          <input type="checkbox" checked={wipe} disabled={busy} onChange={e => setWipe(e.target.checked)} />
          <span><b>Borrar lo que escribió en mi muro</b><small>Si no, tus visitas lo siguen viendo.</small></span>
        </label>
        {failed && <p role="alert">No se pudo bloquear. Prueba de nuevo.</p>}
        <div className="ml-blk__acts">
          <button type="button" className="ml-btn ml-btn--secondary" disabled={busy} onClick={onClose}>Cancelar</button>
          <button type="button" className="ml-btn ml-btn--danger" disabled={busy} onClick={() => void go()}>Sí, bloquear</button>
        </div>
      </section>
    </div>, document.body);
}
