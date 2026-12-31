"use client";
/**
 * El paso de la sala (2026-12-31): 30 dibujos por segundo, y todos juntos.
 *
 * Las animaciones que nunca terminan (la card que flota, luces, mascotas, brillos) corrían cada una por su lado a lo que
 * diera la pantalla: 120 por segundo en un MacBook Pro. Cada paso vuelve a mezclar los vidrios y las luces de la sala
 * entera. Son lentas: a 30 se ven igual y la GPU trabaja una fracción. Van alineadas: si cada una cambiara en otro
 * momento, seguiría habiendo un dibujo en casi todos los cuadros.
 */
import { exportActive } from "@/lib/export/exportClock";
import { roomAsleep } from "@/lib/roomSleep";

export const SLOT_MS = 1000 / 30;
/** El turno de un momento: los bucles de JS de la sala trabajan una vez por turno, en el mismo que el CSS. */
export const slotOf = (now: number): number => Math.floor(now / SLOT_MS + 0.01);

/** Pasos de una vuelta de `ms`. Null = no se toca (muy corta). */
export function paceSteps(ms: number): number | null {
  return Number.isFinite(ms) && ms >= 600 ? Math.round(ms / SLOT_MS) : null;
}

/** Cuánto correr una animación (ms, medio turno como mucho) para que cambie justo cuando cambian las demás. */
export function paceShift(start: number, ms: number, steps: number, now: number): number {
  const step = ms / steps;
  const edge = start + Math.floor((now - start) / step) * step;
  return Math.round(edge / SLOT_MS) * SLOT_MS - edge;
}

/** Los brillos de nombres e insignias también están en las barras, fuera del lienzo. */
const SHINE = /^(gold-shine|bfx-)/;
const EVERY_MS = 3000;

function pace() {
  if (document.hidden || roomAsleep() || exportActive()) return;
  const now = Number(document.timeline?.currentTime ?? 0);
  for (const a of document.getAnimations()) {
    const name = (a as CSSAnimation).animationName;
    const eff = a.effect as KeyframeEffect | null;
    if (!name || !eff?.target || a.startTime == null || a.playState !== "running") continue;
    const t = eff.getTiming();
    if (t.iterations !== Infinity) continue;
    const steps = paceSteps(Number(t.duration));
    if (!steps || !(SHINE.test(name) || eff.target.closest("[data-room-view]"))) continue;
    // Los dibujitos cuadro a cuadro ya van por pasos.
    if (eff.getKeyframes().some(k => String(k.easing).startsWith("steps"))) continue;
    const easing = `steps(${steps})`;
    const shift = paceShift(Number(a.startTime) + (t.delay ?? 0), Number(t.duration), steps, now);
    if (t.easing === easing && Math.abs(shift) < 2) continue;
    eff.updateTiming({ easing, delay: (t.delay ?? 0) + shift });
  }
}

/** Corre mientras la sala está en la página: cada 3 s, por lo que se agregó o se volvió a poner en marcha. */
export function startRoomPace(): () => void {
  if (typeof document.getAnimations !== "function") return () => {};
  const safe = () => { try { pace(); } catch { /* la animación sigue como estaba */ } };
  const first = window.setTimeout(safe, 800);
  const id = window.setInterval(safe, EVERY_MS);
  return () => { window.clearTimeout(first); window.clearInterval(id); };
}
