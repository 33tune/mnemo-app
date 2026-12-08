"use client";
/**
 * MyLand OS — ventana de desktop y tablet apaisada. Marco de vidrio, título con brillo, cierre rojo de gel
 * (40×22, área de 44) e interior opaco. Sale de su ícono del Dock (`origin` = transform-origin de la animación).
 *
 * - Varias a la vez: `useMlWindows()` lleva la pila (un clic trae al frente, `z` y `front` salen de ahí).
 * - Esc cierra la de adelante; al cerrar, el foco vuelve a lo que la abrió.
 * - Se mueve arrastrando la barra (sin salirse de la pantalla).
 * Tamaños: S 320 · M 380 (inspector) · L 460 (Social) · XL 720 (vista previa).
 */
import React, { useCallback, useId, useRef, useState } from "react";
import { Icon } from "@/ui/icons";
import { clampWindowPos, closeWindow, focusWindow, openWindow, topWindow, windowZ } from "./osLogic";
import { useEscLayer, useFocusReturn } from "./osLayers";

export type MlWindowSize = "s" | "m" | "l" | "xl";

export type MlWindowProps = {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  size?: MlWindowSize;
  /** Posición inicial (px desde arriba a la izquierda). */
  x?: number;
  y?: number;
  /** De `useMlWindows`: orden y si es la de adelante (por defecto, sola y adelante). */
  z?: number;
  front?: boolean;
  /** Se llama al tocarla (para traerla al frente). */
  onFocus?: () => void;
  /** transform-origin de la animación de entrada, p. ej. el ícono del Dock: "50% 120%". */
  origin?: string;
  draggable?: boolean;
  /** Alto fijo opcional (si no, se adapta al contenido). */
  height?: number;
  className?: string;
};

const EXIT_MS = 160;

export function MlWindow({
  title, onClose, children, size = "m", x = 80, y = 60, z = 800, front = true, onFocus, origin, draggable = true, height, className,
}: MlWindowProps) {
  const [pos, setPos] = useState({ x, y });
  const [closing, setClosing] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  useFocusReturn(root);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, EXIT_MS);
  }, [closing, onClose]);

  useEscLayer(true, () => { if (!front) return false; close(); return true; });

  const onBarDown = (e: React.PointerEvent) => {
    if (!draggable || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onBarMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const w = root.current?.offsetWidth ?? 380;
    setPos(clampWindowPos(e.clientX - d.dx, e.clientY - d.dy, w, window.innerWidth, window.innerHeight));
  };
  const onBarUp = () => { drag.current = null; };

  return (
    <div
      ref={root}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={["ml ml-win", `ml-win--${size}`, className].filter(Boolean).join(" ")}
      style={{ left: pos.x, top: pos.y, zIndex: z, height, transformOrigin: origin }}
      data-front={front}
      data-closing={closing || undefined}
      onPointerDownCapture={onFocus}
      onFocusCapture={front ? undefined : onFocus}
    >
      <div
        className="ml-win__bar"
        data-draggable={draggable}
        onPointerDown={onBarDown}
        onPointerMove={onBarMove}
        onPointerUp={onBarUp}
        onPointerCancel={onBarUp}
      >
        <h2 id={titleId} className="ml-win__title">{title}</h2>
        <button type="button" className="ml-win__close" aria-label="Cerrar" onClick={close}>
          <Icon name="close" size={12} />
        </button>
      </div>
      <div className="ml-win__body">{children}</div>
    </div>
  );
}

/** Pila de ventanas abiertas. `max` = cuántas pueden quedar abiertas (se cierra la de más atrás). */
export function useMlWindows(max = Infinity, baseZ = 800) {
  const [stack, setStack] = useState<string[]>([]);
  const open = useCallback((id: string) => setStack(s => openWindow(s, id, max)), [max]);
  const close = useCallback((id: string) => setStack(s => closeWindow(s, id)), []);
  const focus = useCallback((id: string) => setStack(s => (topWindow(s) === id ? s : focusWindow(s, id))), []);
  const toggle = useCallback((id: string) => setStack(s => (s.includes(id) ? closeWindow(s, id) : openWindow(s, id, max))), [max]);
  return {
    stack,
    open, close, focus, toggle,
    isOpen: (id: string) => stack.includes(id),
    /** Props para <MlWindow>: z, front, onFocus y onClose ya conectados. */
    windowProps: (id: string) => ({
      z: windowZ(stack, id, baseZ),
      front: topWindow(stack) === id,
      onFocus: () => focus(id),
      onClose: () => close(id),
    }),
  };
}
