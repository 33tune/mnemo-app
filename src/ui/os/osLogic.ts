/**
 * MyLand OS — Etapa 1: la lógica pura de los componentes base (sin React ni DOM), para testearla con node:test
 * (os.test.ts). Los componentes de esta carpeta solo la llaman.
 */

// ── Segmentado: flechas ← →, Inicio y Fin (patrón tablist del WAI-ARIA) ──────
/** Índice al que lleva una tecla, o null si la tecla no mueve. Las flechas dan la vuelta. */
export function segmentedKeyTarget(index: number, count: number, key: string): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowRight": return (index + 1) % count;
    case "ArrowLeft": return (index - 1 + count) % count;
    case "Home": return 0;
    case "End": return count - 1;
    default: return null;
  }
}

// ── Aviso temporal (toast) ──────────────────────────────────────────────────
/** README del handoff: 2,4 s; 6 s si tiene una acción (Deshacer, Reintentar…). */
export const TOAST_MS = 2400;
export const TOAST_ACTION_MS = 6000;
export function toastDuration(hasAction: boolean): number {
  return hasAction ? TOAST_ACTION_MS : TOAST_MS;
}

// ── Hoja inferior: alturas ──────────────────────────────────────────────────
/** Etapa 2 del diseño: mínima 30 % (la card se sigue viendo), media 55 % (por defecto), alta 88 % (listas). */
export const SHEET_DETENTS = [0.3, 0.55, 0.88] as const;
export const SHEET_DEFAULT_DETENT = 1;

/** Alturas válidas, ordenadas, entre 10 % y 100 %; si no queda ninguna, las de siempre. */
export function normalizeDetents(detents: readonly number[] | undefined): number[] {
  const ok = [...new Set((detents ?? []).filter(d => Number.isFinite(d) && d >= 0.1 && d <= 1))].sort((a, b) => a - b);
  return ok.length ? ok : [...SHEET_DETENTS];
}

/** Tocar el asa: pasa a la altura siguiente y, desde la más alta, vuelve a la primera. */
export function nextDetent(index: number, count: number): number {
  return count <= 0 ? 0 : (index + 1) % count;
}

/** Velocidad (fracción de pantalla por ms) desde la que un gesto cuenta como "tirar" y salta una altura. */
export const SHEET_FLICK = 0.0008;

/**
 * Altura donde se queda la hoja al soltar el dedo.
 * @param fraction altura actual (0–1 del alto de la pantalla)
 * @param velocity positiva = hacia arriba (fracción/ms)
 * @param startIndex altura desde la que empezó el gesto
 * @returns índice de la altura, o -1 = cerrar (solo bajando desde la mínima, como pide el diseño)
 */
export function settleDetent(fraction: number, velocity: number, detents: readonly number[], startIndex: number): number {
  const n = detents.length;
  if (n === 0) return -1;
  if (velocity > SHEET_FLICK) return Math.min(n - 1, startIndex + 1);
  if (velocity < -SHEET_FLICK) return startIndex === 0 ? -1 : startIndex - 1;
  // Sin envión: la más cercana; por debajo de la mitad de la mínima se cierra.
  if (fraction < detents[0] / 2) return -1;
  let best = 0;
  for (let i = 1; i < n; i++) if (Math.abs(detents[i] - fraction) < Math.abs(detents[best] - fraction)) best = i;
  return best;
}

// ── Ventanas (desktop): orden de apilado ────────────────────────────────────
/** La pila va de abajo hacia arriba: el último es la ventana de adelante. */
export type WindowStack = readonly string[];

/** Abre (o trae al frente si ya estaba). `max` limita cuántas quedan abiertas: se cierra la de más atrás. */
export function openWindow(stack: WindowStack, id: string, max = Infinity): string[] {
  const next = [...stack.filter(w => w !== id), id];
  return next.length > max ? next.slice(next.length - max) : next;
}
export const focusWindow = (stack: WindowStack, id: string): string[] =>
  stack.includes(id) ? [...stack.filter(w => w !== id), id] : [...stack];
export const closeWindow = (stack: WindowStack, id: string): string[] => stack.filter(w => w !== id);
export const topWindow = (stack: WindowStack): string | null => stack.length ? stack[stack.length - 1] : null;
/** z-index de cada ventana: base + su lugar en la pila. */
export const windowZ = (stack: WindowStack, id: string, base = 800): number => base + Math.max(0, stack.indexOf(id));

/** Mantiene una ventana arrastrada dentro de la pantalla (al menos 48 px de la barra a la vista). */
export function clampWindowPos(x: number, y: number, w: number, vw: number, vh: number, keep = 48): { x: number; y: number } {
  return {
    x: Math.min(Math.max(x, keep - w), vw - keep),
    y: Math.min(Math.max(y, 0), vh - keep),
  };
}
