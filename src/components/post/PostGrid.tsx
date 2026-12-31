"use client";
/**
 * La grilla de piezas (2026-12-26) of the Feed and the Muro: sizes and places from lib/postGrid.ts. The pieces come in a
 * few at a time as you scroll (a picture's shape is known before it gets its place, so nothing jumps), and what is on
 * screen never moves: how hot a post was is read once, until `epoch` changes (a refresh).
 */
import React, { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { guessHeight, gapFor, sideFor, insetOf, columnsFor, planBands, type GridItem } from "@/lib/postGrid";
import { learnRatio, ratioOf } from "./PostTile";

export interface GridEntry extends GridItem { src?: string }
const wait = (ms: number) => new Promise<void>(r => { window.setTimeout(r, ms); });

type Draw = (key: string, o: { width: number; big: boolean }) => React.ReactNode;
/** A piece is drawn again only when something it shows changed: a new batch, a like or a window that opens leaves the rest alone. */
const Cell = React.memo(function Cell({ k, w, big, draw }: { k: string; w: number; big: boolean; draw: React.RefObject<Draw>; deps: unknown[] }) {
  return <>{draw.current!(k, { width: w, big })}</>;
}, (a, b) => a.k === b.k && a.big === b.big && Math.abs(a.w - b.w) < 0.5 && a.deps.length === b.deps.length && a.deps.every((x, i) => Object.is(x, b.deps[i])));

export function PostGrid({ items, render, deps, seen, epoch = 0, more = false, onEnd, onLaid }: {
  items: GridEntry[];
  render: Draw;
  /** What a piece shows (its post, the colors around it…): it is drawn again when one of these changes. Its handlers must not read anything else that changes. */
  deps: (key: string) => unknown[];
  /** The entry's data-seen-id (the Feed's views). */
  seen?: (key: string) => string | undefined;
  /** A new list (refresh): sizes are decided again. */
  epoch?: number;
  /** More pages are coming: the last few posts wait for company. */
  more?: boolean;
  /** The end is near and everything loaded is placed. */
  onEnd?: () => void;
  /** What is on screen changed. */
  onLaid?: (sig: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The sides come from the outer width and the rest from what they leave: one never moves the other.
  const [outer, setOuter] = useState(0);
  const side = sideFor(outer || 360), width = outer ? outer - side * 2 : 0;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setOuter(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // How many of the loaded ones have their place, and what each one was when it got it.
  const step = columnsFor(width || 360) * 3;
  const [count, setCount] = useState(0);
  const fixed = useRef(new Map<string, GridItem>());
  const last = useRef(epoch);
  if (last.current !== epoch) { last.current = epoch; fixed.current = new Map(); if (count) setCount(0); }
  const itemsRef = useRef(items); itemsRef.current = items;
  const busy = useRef(false);
  const grow = React.useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const from = fixed.current;
    const now = Math.min(itemsRef.current.length, from.size + step);
    const next = itemsRef.current.slice(0, now).filter(i => !from.has(i.key));
    await Promise.race([Promise.all(next.map(i => (i.src ? learnRatio(i.src) : undefined))), wait(from.size ? 1200 : 700)]);
    busy.current = false;
    if (from !== fixed.current) { setCount(c => (c ? 0 : -1)); return; }
    for (const i of next) from.set(i.key, { ...i, ratio: i.ratio ?? ratioOf(i.src) });
    // The first ones at once; the next ones a little at a time, so a new batch never holds the finger.
    if (from.size === next.length) setCount(from.size); else startTransition(() => setCount(from.size));
    // The shapes of the batch after this one, meanwhile: getting there never waits for a picture.
    for (const i of itemsRef.current.slice(now, now + step)) if (i.src) void learnRatio(i.src);
  }, [step]);
  useEffect(() => { if (width && count <= 0 && items.length) void grow(); }, [width, count, items.length, grow]);

  const placed = count > 0 ? items.filter(i => fixed.current.has(i.key)) : [];
  const all = placed.length === items.length;
  // Themes and long texts are hard to guess: before a new piece is seen its real height is read, once, and the bands are shared out again.
  const [pass, setPass] = useState(0);
  const tuned = useRef({ from: fixed.current, width: 0, keys: new Set<string>(), ready: "" });
  const shown = useRef(new Map<string, { w: number; big: boolean }>());
  const bands = useMemo(() => (width ? planBands(placed.map(i => ({ ...fixed.current.get(i.key)!, text: i.text, pin: i.pin })), width, all && !more).bands : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, count, all, more, epoch, pass, placed.map(i => (i.pin ? `^${i.key}` : i.key)).join()]);
  useLayoutEffect(() => {
    const t = tuned.current, box = ref.current;
    if (!width || !box) return;
    if (t.from !== fixed.current || t.width !== width) tuned.current = { from: fixed.current, width, keys: new Set(), ready: "" };
    const now = tuned.current, cells = [...box.querySelectorAll<HTMLElement>("[data-cell]")].filter(c => !now.keys.has(c.dataset.cell!));
    if (!cells.length) return;
    // One turn first: a piece cuts its text (or lets all of it in) in its own effect.
    if (now.ready !== `${count}`) { now.ready = `${count}`; setPass(p => p + 1); return; }
    for (const c of cells) {
      const k = c.dataset.cell!, it = fixed.current.get(k), at = shown.current.get(k), real = c.firstElementChild ? c.offsetHeight : 0;
      now.keys.add(k);
      if (it && at && real > 30) it.off = Math.round(real - guessHeight({ ...it, off: 0 }, at.w, at.big));
    }
    now.ready = "";
    setPass(p => p + 1);
  }, [bands, pass, width, count]);
  const sig = `${epoch}:${width}:${bands.length}:${count}`;
  useEffect(() => { onLaid?.(sig); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const end = useRef<HTMLDivElement>(null);
  const near = useRef(() => {});
  near.current = () => { if (!all) void grow(); else onEnd?.(); };
  useEffect(() => {
    const el = end.current;
    if (!el || (items.length > 0 && count <= 0)) return;
    // rootMargin only counts from the scroller itself: the panel, not the window.
    let root: HTMLElement | null = el.parentElement;
    while (root && !/(auto|scroll)/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) near.current(); }, { root, rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [sig, items.length, more, count]);

  const gap = gapFor(width || 360);
  const draw = useRef(render); draw.current = render;
  const cell = (k: string, w: number, big: boolean, share?: number) => {
    const air = fixed.current.get(k)?.room ?? 0;
    const o = share || w >= width ? { l: 0, r: 0 } : insetOf(k, w, width);
    shown.current.set(k, { w: w - o.l - o.r, big });
    return <div key={k} data-cell={k} className="pstg-cell" style={share || air || o.l || o.r ? { ...(share ? { flex: `${share} 1 0` } : null), padding: `${air}px ${air + o.r}px ${air}px ${air + o.l}px` } : undefined} data-seen-id={seen?.(k) || undefined}><Cell k={k} w={w - air * 2 - o.l - o.r} big={big} draw={draw} deps={deps(k)} /></div>;
  };
  return (
    <div ref={ref} className="pstg" style={{ "--pstg-gap": `${gap}px`, padding: `0 ${side}px` } as React.CSSProperties}>
      {bands.map(b => (
        <div key={b.key} className="pstg-band">
          {b.cols.map((c, i) => {
            const w = b.cols.length === 1 ? width : c.w * (width - gap * (b.cols.length - 1));
            return (
              <div key={i} className="pstg-col" style={{ flex: `${c.w} 1 0`, ...(c.y ? { paddingTop: c.y } : null), ...(c.top ? { justifyContent: "flex-start" } : null) }}>
                {c.rows.map(r => r.keys.length === 1 ? cell(r.keys[0], w, b.big === r.keys[0]) : (
                  <div key={r.keys[0]} className="pstg-pair">
                    {r.keys.map((k, j) => { const share = j ? 1 - r.split! : r.split!; return cell(k, share * (w - gap), false, share); })}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ))}
      <div ref={end} aria-hidden style={{ height: 1 }} />
    </div>
  );
}

/** While the first posts load: the same uneven grid, empty. */
export function SkelGrid({ rows = 3, tint }: { rows?: number; tint?: string }) {
  const W = [[0.56, 0.44], [0.44, 0.56], [0.5, 0.5]];
  return (
    <div className="pstg" aria-hidden style={tint ? ({ "--skel-ink": tint } as React.CSSProperties) : undefined}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="pstg-band">
          {W[i % 3].map((w, k) => (
            <div key={k} className="pstg-col" style={{ flex: `${w} 1 0` }}>
              {((i + k) % 2 ? [150] : [84, 62]).map((h, j) => <span key={j} className="ml-skel pstg-skel" style={{ height: h }} />)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
