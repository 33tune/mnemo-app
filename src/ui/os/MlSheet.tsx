"use client";
/**
 * MyLand OS — hoja inferior (mobile y tablet retrato; en tablet, máx. 640 px centrada).
 *
 * - Alturas (por defecto 30 / 55 / 88 % y arranca en la media): se arrastra desde el asa o el título y sigue al
 *   dedo 1:1; al soltar va a la altura más cercana (o salta una con un envión). Tocar el asa pasa a la siguiente.
 * - Cierre: «Listo», deslizar hacia abajo desde la mínima, Esc o (si es modal) tocar el fondo. Nunca una ✕ escondida.
 * - Profundidad: un solo nivel adentro, con «‹ Volver» (`onBack`). Nunca una hoja encima de otra.
 * - No modal por defecto (la card de atrás se sigue tocando, como en el editor). `modal` agrega el fondo y
 *   encierra el Tab adentro.
 *
 * `open` lo maneja quien la usa; los cierres propios animan la salida y después llaman a `onClose`.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { MlButton } from "./MlButton";
import { SHEET_DEFAULT_DETENT, nextDetent, normalizeDetents, settleDetent } from "./osLogic";
import { trapTab, useEscLayer, useFocusReturn } from "./osLayers";

export type MlSheetProps = {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  /** Fracciones del alto de la pantalla (0,1–1). */
  detents?: readonly number[];
  initialDetent?: number;
  onDetentChange?: (index: number) => void;
  /** Muestra «‹ Volver» (detalle dentro de la hoja). */
  onBack?: () => void;
  /** Texto del botón de cierre; `null` lo oculta (entonces queda Esc, el gesto y el fondo). */
  doneLabel?: string | null;
  modal?: boolean;
  className?: string;
};

const EXIT_MS = 160;

function useViewportHeight() {
  const [vh, setVh] = useState(0);
  useEffect(() => {
    const read = () => setVh(window.visualViewport?.height ?? window.innerHeight);
    read();
    window.addEventListener("resize", read);
    window.visualViewport?.addEventListener("resize", read);
    return () => { window.removeEventListener("resize", read); window.visualViewport?.removeEventListener("resize", read); };
  }, []);
  return vh;
}

export function MlSheet(props: MlSheetProps) {
  // Se monta de nuevo en cada apertura: vuelve a la altura inicial y el foco se maneja de cero.
  return props.open ? <SheetBody {...props} /> : null;
}

function SheetBody({
  onClose, title, children, detents: rawDetents, initialDetent = SHEET_DEFAULT_DETENT, onDetentChange, onBack,
  doneLabel = "Listo", modal = false, className,
}: MlSheetProps) {
  const detents = normalizeDetents(rawDetents);
  const [index, setIndex] = useState(() => Math.min(Math.max(0, initialDetent), detents.length - 1));
  const [dragPx, setDragPx] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const vh = useViewportHeight();
  const root = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const drag = useRef<{ y: number; h: number; t: number; lastY: number; lastT: number; v: number; start: number; moved: boolean } | null>(null);

  useFocusReturn(root);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, EXIT_MS);
  }, [closing, onClose]);

  const goTo = (i: number) => { setIndex(i); onDetentChange?.(i); };

  useEscLayer(true, () => { close(); return true; });

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button:not(.ml-sheet__handle),a,input")) return;
    const h = root.current?.getBoundingClientRect().height ?? 0;
    drag.current = { y: e.clientY, h, t: e.timeStamp, lastY: e.clientY, lastT: e.timeStamp, v: 0, start: index, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = d.y - e.clientY; // positivo = hacia arriba
    if (!d.moved && Math.abs(dy) < 4) return;
    // Se captura recién al moverse: un toque quieto sigue siendo un clic del asa (cambiar de altura).
    if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    d.moved = true;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = (d.lastY - e.clientY) / dt / Math.max(1, vh);
    d.lastY = e.clientY; d.lastT = e.timeStamp;
    setDragPx(Math.max(0, Math.min(vh, d.h + dy)));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) { setDragPx(null); return; } // un toque: lo atiende el onClick del asa
    const fraction = (dragPx ?? d.h) / Math.max(1, vh);
    const to = settleDetent(fraction, d.v, detents, d.start);
    setDragPx(null);
    if (to < 0) close(); else goTo(to);
  };

  const height = dragPx !== null ? `${dragPx}px` : vh ? `${Math.round(detents[index] * vh)}px` : `${detents[index] * 100}vh`;

  return (
    <>
      {modal ? <div className="ml-sheet-scrim" aria-hidden="true" onClick={close} data-closing={closing || undefined} /> : null}
      <div
        ref={root}
        role="dialog"
        aria-modal={modal || undefined}
        aria-labelledby={titleId}
        tabIndex={-1}
        className={["ml ml-sheet", className].filter(Boolean).join(" ")}
        style={{ height }}
        data-dragging={dragPx !== null || undefined}
        data-closing={closing || undefined}
        onKeyDown={modal ? e => trapTab(e, root.current) : undefined}
      >
        <div className="ml-sheet__grab" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <button
            type="button"
            className="ml-sheet__handle"
            aria-label="Cambiar altura"
            onClick={() => goTo(nextDetent(index, detents.length))}
          />
          <div className={["ml-sheet__head", onBack && "ml-sheet__head--back"].filter(Boolean).join(" ")}>
            {onBack ? <MlButton variant="tertiary" size="sm" icon="chevron-left" onClick={onBack}>Volver</MlButton> : null}
            <h2 id={titleId} className="ml-sheet__title">{title}</h2>
            {doneLabel !== null ? <MlButton variant="primary" size="sm" onClick={close}>{doneLabel}</MlButton> : null}
          </div>
        </div>
        <div className="ml-sheet__body">{children}</div>
      </div>
    </>
  );
}
