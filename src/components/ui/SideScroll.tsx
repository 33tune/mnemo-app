"use client";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** Fila que se desliza de costado y lo avisa (2026-12-27, pedido del usuario: nadie notaba que había más).
 * Si entra todo, es una fila común. Si no entra: el borde se desvanece, una flecha corre la fila y una barrita
 * muestra dónde estás (también se arrastra). El dedo, la rueda y arrastrar con el mouse siguen igual (DragScroll).
 * Toda fila nueva con scroll de costado va adentro de esto. Estilos: `.hsc` en myland-os.css. */
const ON = '[aria-selected="true"], [aria-checked="true"], [aria-current]:not([aria-current="false"])';

export type SideScrollProps = React.HTMLAttributes<HTMLDivElement> & {
  as?: "div" | "nav";
  /** Cambia cuando cambia lo elegido: la fila se corre hasta que se vea. */
  active?: string | number;
  rowRef?: React.RefObject<HTMLDivElement | null>;
  /** Clase y estilo de la caja de afuera (la fila de adentro lleva `className` y `style`). */
  wrapClass?: string;
  wrapStyle?: React.CSSProperties;
  /** Alto que la fila deja libre arriba (globitos): las flechas se centran en el resto. */
  topPad?: number;
};

export default function SideScroll({ as = "div", active, rowRef, wrapClass, wrapStyle, topPad, className, children, ...rest }: SideScrollProps) {
  const own = useRef<HTMLDivElement>(null);
  const ref = rowRef ?? own;
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const more = edge.l || edge.r;

  const update = useCallback(() => {
    const el = ref.current; if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const ox = max > 2 ? getComputedStyle(el).overflowX : "";
    const can = ox === "auto" || ox === "scroll";
    const l = can && el.scrollLeft > 2, r = can && el.scrollLeft < max - 2;
    setEdge(p => (p.l === l && p.r === r ? p : { l, r }));
    // La barrita se mueve directo en el DOM: deslizar no vuelve a dibujar la fila.
    if (can && thumb.current) {
      const w = Math.max(0.14, el.clientWidth / el.scrollWidth);
      const at = Math.min(1, Math.max(0, el.scrollLeft / max));
      thumb.current.style.width = `${w * 100}%`;
      thumb.current.style.left = `${at * (1 - w) * 100}%`;
    }
  }, [ref]);

  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    const watch = () => { ro.disconnect(); ro.observe(el); for (const c of Array.from(el.children)) ro.observe(c); };
    watch();
    const mo = new MutationObserver(() => { watch(); update(); });
    mo.observe(el, { childList: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [ref, update]);
  // La barrita recién dibujada toma su lugar.
  useLayoutEffect(() => { if (more) update(); }, [more, update]);

  useEffect(() => {
    const el = ref.current; const on = active === undefined ? null : el?.querySelector<HTMLElement>(ON);
    if (!el || !on) return;
    const a = on.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (a.left < b.left + 30 || a.right > b.right - 30) el.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }, [active, ref]);

  const by = (dir: 1 | -1) => {
    const el = ref.current; if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: still ? "auto" : "smooth" });
  };
  const drag = (e: React.PointerEvent) => {
    const el = ref.current, t = track.current; if (!el || !t) return;
    if (e.type === "pointerdown") { e.preventDefault(); t.setPointerCapture(e.pointerId); }
    else if (!t.hasPointerCapture(e.pointerId)) return;
    const b = t.getBoundingClientRect(); const w = Math.max(0.14, el.clientWidth / el.scrollWidth);
    const at = ((e.clientX - b.left) / b.width - w / 2) / (1 - w);
    el.scrollLeft = Math.min(1, Math.max(0, at)) * (el.scrollWidth - el.clientWidth);
  };
  // Tocar la flecha o la barrita no deselecciona nada en la sala ni cierra el teclado.
  const quiet = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); };
  const arrow = (dir: 1 | -1) => (
    <button type="button" className={`hsc__go hsc__go--${dir < 0 ? "l" : "r"}`} tabIndex={-1} aria-hidden="true"
      onMouseDown={quiet} onClick={e => { e.stopPropagation(); by(dir); }}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d={dir < 0 ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} /></svg>
    </button>
  );
  const Row = as as "div";
  return (
    <div className={wrapClass ? `hsc ${wrapClass}` : "hsc"} data-l={edge.l || undefined} data-r={edge.r || undefined}
      style={topPad ? { ...wrapStyle, ["--hsc-top" as string]: `${topPad}px` } : wrapStyle}>
      <div className="hsc__box">
        <Row {...rest} ref={ref} className={className ? `hsc__row ${className}` : "hsc__row"} onScroll={update}>{children}</Row>
        {edge.l && arrow(-1)}
        {edge.r && arrow(1)}
      </div>
      {more && (
        <div ref={track} className="hsc__bar" aria-hidden="true" data-no-dragscroll="" onMouseDown={quiet} onClick={quiet} onPointerDown={drag} onPointerMove={drag}>
          <span><i ref={thumb} /></span>
        </div>
      )}
    </div>
  );
}
