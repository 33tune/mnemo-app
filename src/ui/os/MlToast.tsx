"use client";
/**
 * MyLand OS — aviso temporal (toast). Uno a la vez (el nuevo reemplaza al anterior). Mobile: arriba, bajo la
 * barra; desktop y tablet apaisada: abajo, centrado sobre el Dock. 2,4 s, o 6 s si tiene una acción
 * («Deshacer»). Se pausa mientras el mouse o el foco están encima.
 *
 * Borrar nunca pide confirmación: se borra y se muestra un aviso con «Deshacer».
 *
 * Uso: envolver la pantalla con <MlToastProvider> y llamar `const toast = useMlToast(); toast.show({...})`.
 * La región (role=status, aria-live) está siempre montada para que los lectores de pantalla la anuncien.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MlButton } from "./MlButton";
import { toastDuration } from "./osLogic";

export type MlToastTone = "ok" | "warn" | "error" | "info";
export type MlToastInput = {
  text: string;
  /** Punto de color: ok = verde (guardado), warn = ámbar (borrado / sin publicar), error = rojo. */
  tone?: MlToastTone;
  action?: { label: string; onClick: () => void };
  /** ms; por defecto 2400 (6000 con acción). */
  duration?: number;
};
type Shown = MlToastInput & { id: number };

type Ctx = { show: (t: MlToastInput) => void; dismiss: () => void };
const ToastCtx = createContext<Ctx | null>(null);

const EXIT_MS = 160;

export function MlToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Shown | null>(null);
  const [closing, setClosing] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const left = useRef(0);
  const since = useRef(0);
  const seq = useRef(0);

  const clear = () => { window.clearTimeout(timer.current); timer.current = undefined; };

  const dismiss = useCallback(() => {
    clear();
    setClosing(true);
    window.setTimeout(() => { setToast(null); setClosing(false); }, EXIT_MS);
  }, []);

  const run = useCallback((ms: number) => {
    clear();
    left.current = ms;
    since.current = Date.now();
    timer.current = window.setTimeout(dismiss, ms);
  }, [dismiss]);

  const show = useCallback((t: MlToastInput) => {
    setClosing(false);
    setToast({ ...t, id: ++seq.current });
    run(t.duration ?? toastDuration(!!t.action));
  }, [run]);

  const pause = () => {
    if (timer.current === undefined) return;
    clear();
    left.current = Math.max(800, left.current - (Date.now() - since.current));
  };
  const resume = () => { if (toast && !closing && timer.current === undefined) run(left.current); };

  useEffect(() => clear, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="ml ml-toast-region" role="status" aria-live="polite" aria-atomic="true">
        {toast ? (
          <div
            key={toast.id}
            className="ml-toast"
            data-tone={toast.tone ?? "info"}
            data-action={!!toast.action}
            data-closing={closing || undefined}
            onPointerEnter={pause}
            onPointerLeave={resume}
            onFocus={pause}
            onBlur={resume}
          >
            <span className="ml-toast__dot" aria-hidden="true" />
            <span className="ml-toast__text">{toast.text}</span>
            {toast.action ? (
              <MlButton
                variant="primary"
                size="sm"
                onClick={() => { toast.action!.onClick(); dismiss(); }}
              >
                {toast.action.label}
              </MlButton>
            ) : null}
          </div>
        ) : null}
      </div>
    </ToastCtx.Provider>
  );
}

export function useMlToast(): Ctx {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useMlToast: falta <MlToastProvider> arriba");
  return ctx;
}
