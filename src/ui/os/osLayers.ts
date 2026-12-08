"use client";
/**
 * MyLand OS — lo que comparten la hoja y las ventanas:
 * - Esc cierra el contenedor de arriba (una sola escucha para toda la app; cada capa decide si le toca).
 * - Al cerrar, el foco vuelve al control que la abrió.
 */
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";

/** Devuelve true si atendió el Esc (entonces no sigue a las capas de abajo). */
type EscHandler = () => boolean;
const layers: { current: EscHandler }[] = [];
let listening = false;

function onKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || e.defaultPrevented) return;
  for (let i = layers.length - 1; i >= 0; i--) {
    if (layers[i].current()) { e.preventDefault(); e.stopPropagation(); return; }
  }
}

/** Registra una capa mientras `active`; la última registrada se consulta primero. */
export function useEscLayer(active: boolean, handler: EscHandler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const entry = { get current() { return ref.current; } };
    layers.push(entry);
    if (!listening) { document.addEventListener("keydown", onKey); listening = true; }
    return () => {
      const i = layers.indexOf(entry);
      if (i >= 0) layers.splice(i, 1);
      if (!layers.length && listening) { document.removeEventListener("keydown", onKey); listening = false; }
    };
  }, [active]);
}

/** Al montar guarda el elemento con foco y mueve el foco a `target`; al desmontar lo devuelve (si sigue en la página). */
export function useFocusReturn(target: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active) return;
    const opener = document.activeElement as HTMLElement | null;
    target.current?.focus({ preventScroll: true });
    return () => {
      if (opener && opener.isConnected && typeof opener.focus === "function") opener.focus({ preventScroll: true });
    };
  }, [active, target]);
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Tab y ⇧Tab dan la vuelta dentro de `root` (solo para contenedores modales). */
export function trapTab(e: ReactKeyboardEvent, root: HTMLElement | null) {
  if (e.key !== "Tab" || !root) return;
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement);
  if (!items.length) { e.preventDefault(); return; }
  const first = items[0], last = items[items.length - 1];
  const at = document.activeElement;
  if (e.shiftKey && (at === first || at === root)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
}
