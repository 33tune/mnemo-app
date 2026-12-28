"use client";
/**
 * Cuentas de antes de Premium (2026-12-28, pedido del usuario): conservan los stickers y las imágenes que ya tienen, y todo lo nuevo se paga
 * (decoKeptForMe en pro.ts). Antes de borrar uno se avisa que gratis no se puede volver a agregar. Una vez por visita: quien ya dijo que sí,
 * sigue borrando sin preguntas. Deshacer lo trae de vuelta igual que siempre.
 */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { decoKeptForMe } from "@/lib/pro";
import { openPaywall } from "@/components/pro/Paywall";

type Kind = "stickers" | "images";
interface Ask { kind: Kind; run: () => void }
const EVT = "ml-keep-deco";
let told = false, hosts = 0, open = false;

/** Does it now, or after the notice if this account could not put another one back. */
export function askBeforeDelete(kind: Kind, run: () => void): void {
  if (open) return;
  if (told || !hosts || !decoKeptForMe()) { run(); return; }
  window.dispatchEvent(new CustomEvent<Ask>(EVT, { detail: { kind, run } }));
}

export function KeepDecoHost() {
  const [ask, setAsk] = useState<Ask | null>(null);
  useEffect(() => {
    const on = (e: Event) => { open = true; setAsk((e as CustomEvent<Ask>).detail); };
    window.addEventListener(EVT, on); hosts++;
    return () => { hosts--; open = false; window.removeEventListener(EVT, on); };
  }, []);
  if (!ask) return null;
  const close = () => { open = false; setAsk(null); };
  return <KeepDecoDialog kind={ask.kind} onClose={close} onDelete={() => { told = true; close(); ask.run(); }} onPlans={() => { close(); openPaywall(ask.kind); }} />;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();
export function KeepDecoDialog({ kind, onClose, onDelete, onPlans }: { kind: Kind; onClose: () => void; onDelete: () => void; onPlans: () => void }) {
  const box = useRef<HTMLElement>(null), shut = useRef(onClose);
  shut.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    // Nothing behind hears the keys: Supr or the arrows would still act on what is selected.
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); shut.current(); }
      if (e.key !== "Tab" && e.key !== "Enter" && e.key !== " ") e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("keydown", key, true); before?.focus?.({ preventScroll: true }); };
  }, []);
  const title = "Si lo borras, no podrás agregar otro gratis";
  return createPortal(
    <div className="ml ml-blk" data-mnemo-ui="" data-export-skip="" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}
      onPointerDown={stop} onMouseDown={stop} onTouchStart={stop} onKeyDown={stop}>
      <section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="ml-blk__box">
        <h2>{title}</h2>
        <ul>
          <li>{kind === "stickers" ? "Los stickers que ya tienes se quedan en tu card." : "Las imágenes que ya tienes se quedan en tu sala."}</li>
          <li>Agregar stickers o imágenes nuevas es de Premium: un solo pago, para siempre.</li>
        </ul>
        <div className="ml-blk__acts">
          <button type="button" className="ml-btn ml-btn--secondary" onClick={onClose}>No borrar</button>
          <button type="button" className="ml-btn ml-btn--danger" onClick={onDelete}>Borrar igual</button>
        </div>
        <button type="button" className="ml-btn ml-btn--primary ml-blk__more" onClick={onPlans}>Ver Premium</button>
      </section>
    </div>, document.body);
}
