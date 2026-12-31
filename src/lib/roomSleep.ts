"use client";
/**
 * La sala descansa cuando nadie la mira (2026-12-31, «me laguea la Mac entera»): sus efectos (vidrios, luces, brillos)
 * se redibujan en cada cuadro, para siempre. En el celular ya dormía detrás de Explorar y del Feed; en la compu no, y con
 * Social a pantalla completa la GPU seguía dibujando la sala entera por detrás.
 *
 *  - `data-room-covered` en <html>: algo opaco la tapa entera → escondida y en pausa.
 *  - `data-room-rest` en <html>: la ventana no tiene el foco (estás en otra app) → se ve igual, pero quieta.
 *
 * El CSS está en myland-os.css; los bucles de JS preguntan con `roomAsleep()`.
 */
const root = () => document.documentElement;

export const roomAsleep = (): boolean =>
  typeof document !== "undefined" && !root().hasAttribute("data-room-needed") && (root().hasAttribute("data-room-covered") || root().hasAttribute("data-room-rest"));

/** Social tarda 340 ms en terminar de abrirse: hasta entonces la sala todavía se ve por los bordes. */
const OPEN_MS = 400;

/** Tapa la sala; devuelve cómo destaparla. */
export function coverRoom(): () => void {
  const t = window.setTimeout(() => root().setAttribute("data-room-covered", ""), OPEN_MS);
  return () => { window.clearTimeout(t); root().removeAttribute("data-room-covered"); };
}

/** Despierta aunque esté tapada: Compartir le saca fotos a la card. Devuelve cómo soltarla. */
export function needRoom(): () => void {
  root().setAttribute("data-room-needed", "");
  return () => root().removeAttribute("data-room-needed");
}

/** Quieta mientras la ventana no tiene el foco. Un clic en un iframe de la página también dispara `blur`: ahí sigue. */
export function startRoomRest(): () => void {
  const check = () => root().toggleAttribute("data-room-rest", !document.hasFocus());
  const later = () => window.setTimeout(check, 0);
  const wake = () => root().removeAttribute("data-room-rest");
  window.addEventListener("blur", later);
  window.addEventListener("focus", wake);
  window.addEventListener("pointerdown", wake, true);
  return () => {
    window.removeEventListener("blur", later); window.removeEventListener("focus", wake);
    window.removeEventListener("pointerdown", wake, true); wake();
  };
}
