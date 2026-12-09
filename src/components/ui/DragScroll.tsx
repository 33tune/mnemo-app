"use client";
import { useEffect } from "react";

/** Filas con scroll de costado en la compu (2026-12-09): cualquier lista que se desliza horizontal con el dedo
 * también se arrastra con el mouse, y la rueda vertical la mueve de costado mientras puede moverse.
 * Una sola escucha para toda la app (HRow mueve la rueda por su cuenta: data-wheel-own). Un elemento puede
 * excluirse con data-no-dragscroll. Los links y las imágenes se arrastran solos en el navegador (fantasma del
 * link): adentro de una fila eso se cancela, si no la fila nunca se mueve. Nunca toca campos, sliders, cosas arrastrables ni el lienzo de la card. */
const SKIP = 'input, textarea, select, [contenteditable="true"], [draggable="true"], [role="slider"], [data-no-dragscroll], [data-mnemo-canvas], [data-profile-card]';

function scrollerOf(start: EventTarget | null): HTMLElement | null {
  let el = start instanceof Element ? start : null;
  if (!el || el.closest(SKIP)) return null;
  while (el && el !== document.body) {
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 2) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === "auto" || ox === "scroll") return el;
    }
    el = el.parentElement;
  }
  return null;
}

export default function DragScroll() {
  useEffect(() => {
    let drag: { el: HTMLElement; x: number; left: number; id: number; moved: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const el = scrollerOf(e.target);
      drag = el ? { el, x: e.clientX, left: el.scrollLeft, id: e.pointerId, moved: false } : null;
    };
    const move = (e: PointerEvent) => {
      const d = drag; if (!d || e.pointerId !== d.id) return;
      if (!(e.buttons & 1)) { drag = null; return; }
      const dx = e.clientX - d.x;
      if (!d.moved) {
        if (Math.abs(dx) < 6) return;
        d.moved = true;
        d.el.style.cursor = "grabbing";
        document.documentElement.style.userSelect = "none";
        window.getSelection()?.removeAllRanges();
      }
      d.el.scrollLeft = d.left - dx;
    };
    const up = () => {
      const d = drag; drag = null;
      if (!d?.moved) return;
      d.el.style.cursor = "";
      document.documentElement.style.userSelect = "";
      // El clic que cierra un arrastre no abre lo que quedó debajo.
      const stop = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); };
      window.addEventListener("click", stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const el = scrollerOf(e.target);
      if (!el || el.clientHeight > 220 || el.closest("[data-wheel-own]")) return;
      const oy = getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 2) return;
      const before = el.scrollLeft;
      el.scrollLeft += e.deltaY;
      if (el.scrollLeft !== before) e.preventDefault();
    };
    const nativeDrag = (e: DragEvent) => { if (drag) e.preventDefault(); };
    window.addEventListener("dragstart", nativeDrag, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    window.addEventListener("wheel", wheel, { capture: true, passive: false });
    return () => {
      window.removeEventListener("dragstart", nativeDrag, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      window.removeEventListener("wheel", wheel, { capture: true });
    };
  }, []);
  return null;
}
