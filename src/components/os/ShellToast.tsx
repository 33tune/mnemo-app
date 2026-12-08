"use client";
/**
 * MyLand OS — avisos breves del shell («¡Copiado!», «Publicado en tu muro»). Cualquiera llama `shellToast(texto)`;
 * `<ShellToasts />` (montado una vez en el editor) los muestra: arriba en el celular, abajo sobre el Dock en la compu,
 * 2,4 s, role=status. Usa las clases .ml-toast de la Etapa 1.
 */
import React, { useEffect, useRef, useState } from "react";
import { TOAST_MS } from "@/ui/os/osLogic";

const EVENT = "ml-shell-toast";
export function shellToast(text: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: text }));
}

export function ShellToasts({ bottom }: { bottom?: number }) {
  const [msg, setMsg] = useState<{ text: string; n: number } | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const on = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      setMsg(m => ({ text, n: (m?.n ?? 0) + 1 }));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), TOAST_MS);
    };
    window.addEventListener(EVENT, on);
    return () => { window.removeEventListener(EVENT, on); window.clearTimeout(timer.current); };
  }, []);
  return (
    <div className="ml ml-toast-region ml-shell-toasts" data-mnemo-ui="" data-export-skip="" role="status" aria-live="polite"
      style={bottom !== undefined ? { top: "auto", bottom } : undefined}>
      {msg && <div key={msg.n} className="ml-toast" data-tone="ok"><span className="ml-toast__dot" aria-hidden="true" /><span className="ml-toast__text">{msg.text}</span></div>}
    </div>
  );
}
