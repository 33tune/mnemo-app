"use client";
/**
 * MyLand OS — avisos breves del shell («¡Copiado!», «Publicado en tu muro»). Cualquiera llama `shellToast(texto)`;
 * `<ShellToasts />` (montado una vez en el editor) los muestra: arriba en el celular, abajo sobre el Dock en la compu,
 * 2,4 s, role=status. Usa las clases .ml-toast de la Etapa 1.
 */
import React, { useEffect, useRef, useState } from "react";
import { TOAST_MS } from "@/ui/os/osLogic";

const EVENT = "ml-shell-toast";
export type ToastAction = { label: string; run: () => void };
type Detail = { text: string; action?: ToastAction };
/** Con `action` (p. ej. «Deshacer» al borrar: nunca se pide confirmación) dura 5 s. */
export const ACTION_TOAST_MS = 5000;
export function shellToast(text: string, action?: ToastAction) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<Detail>(EVENT, { detail: { text, action } }));
}

export function ShellToasts({ bottom }: { bottom?: number }) {
  const [msg, setMsg] = useState<{ text: string; action?: ToastAction; n: number } | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const on = (e: Event) => {
      const { text, action } = (e as CustomEvent<Detail>).detail;
      setMsg(m => ({ text, action, n: (m?.n ?? 0) + 1 }));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), action ? ACTION_TOAST_MS : TOAST_MS);
    };
    window.addEventListener(EVENT, on);
    return () => { window.removeEventListener(EVENT, on); window.clearTimeout(timer.current); };
  }, []);
  return (
    <div className="ml ml-toast-region ml-shell-toasts" data-mnemo-ui="" data-export-skip="" role="status" aria-live="polite"
      style={bottom !== undefined ? { top: "auto", bottom } : undefined}>
      {msg && <div key={msg.n} className="ml-toast" data-tone="ok"><span className="ml-toast__dot" aria-hidden="true" /><span className="ml-toast__text">{msg.text}</span>
        {msg.action && <button type="button" className="ml-toast__act" onClick={() => { msg.action?.run(); window.clearTimeout(timer.current); setMsg(null); }}>{msg.action.label}</button>}
      </div>}
    </div>
  );
}
