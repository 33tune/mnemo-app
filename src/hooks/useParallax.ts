"use client";
import { useRef, useEffect } from "react";
import type { CSSProperties } from "react";

const LAYER_PARALLAX = [0.008, 0.018, 0.032];

/**
 * El corrimiento con el mouse va en dos variables CSS de cada elemento (--plx / --ply; no se heredan, `@property` en
 * myland-os.css, así no se recalcula lo que tienen adentro), nunca en el estado de React
 * (2026-12-31): con estado, cada movimiento del mouse volvía a dibujar todo CanvasBoard (el Feed incluido) en cada
 * cuadro, y seguía ~3 s después de soltarlo.
 */
export function useParallax() {
  const parallaxTarget  = useRef({ x: 0, y: 0 });
  const parallaxCurrent = useRef({ x: 0, y: 0 });
  const moving          = useRef<HTMLElement[]>([]);
  const rafRef          = useRef<number>(0);

  useEffect(() => () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }, []);

  function loop() {
    const now = parallaxCurrent.current, to = parallaxTarget.current;
    const dx = to.x - now.x, dy = to.y - now.y;
    // Lo más que se mueve algo es ×0,032: a menos de 3 px del destino ya no se nota (0,1 px).
    if (Math.abs(dx) <= 3 && Math.abs(dy) <= 3) { rafRef.current = 0; return; }
    now.x += dx * 0.06;
    now.y += dy * 0.06;
    for (const el of moving.current) {
      el.style.setProperty("--plx", `${now.x.toFixed(1)}px`);
      el.style.setProperty("--ply", `${now.y.toFixed(1)}px`);
    }
    rafRef.current = requestAnimationFrame(loop);
  }

  /** `room` = el lienzo. Qué se mueve se busca una vez por movimiento, no en cada cuadro. */
  function handleMouseMoveParallax(e: React.MouseEvent, room: HTMLElement | null) {
    if (!room) return;
    parallaxTarget.current = { x: e.clientX - window.innerWidth / 2, y: e.clientY - window.innerHeight / 2 };
    if (rafRef.current) return;
    moving.current = [...room.querySelectorAll<HTMLElement>('[style*="var(--plx"]')];
    rafRef.current = requestAnimationFrame(loop);
  }

  function getParallaxStyle(layer: 0 | 1 | 2, depth: number): CSSProperties {
    const m = +(LAYER_PARALLAX[layer] * (0.5 + depth * 0.5)).toFixed(5);
    return {
      transform: `translate(calc(var(--plx, 0px) * ${m}), calc(var(--ply, 0px) * ${m}))`,
      willChange: "transform",
      transition: "none",
    };
  }

  return { handleMouseMoveParallax, getParallaxStyle };
}
