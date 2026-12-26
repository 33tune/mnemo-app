"use client";
/**
 * La grilla de piezas (2026-12-26) of the Feed and the Muro: sizes and places from lib/postGrid.ts. The pieces come in a
 * few at a time as you scroll (a picture's shape is known before it gets its place, so nothing jumps), and what is on
 * screen never moves: how hot a post was is read once, until `epoch` changes (a refresh).
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GAP, columnsFor, planBands, type GridItem } from "@/lib/postGrid";
import { learnRatio, ratioOf } from "./PostTile";

export interface GridEntry extends GridItem { src?: string }
const wait = (ms: number) => new Promise<void>(r => { window.setTimeout(r, ms); });

export function PostGrid({ items, render, seen, epoch = 0, more = false, onEnd, onLaid }: {
  items: GridEntry[];
  render: (key: string, o: { width: number; big: boolean }) => React.ReactNode;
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
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // How many of the loaded ones have their place, and what each one was when it got it.
  const step = columnsFor(width || 360) * 5;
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
    await Promise.race([Promise.all(next.map(i => (i.src ? learnRatio(i.src) : undefined))), wait(1200)]);
    busy.current = false;
    if (from !== fixed.current) { setCount(c => (c ? 0 : -1)); return; }
    for (const i of next) from.set(i.key, { ...i, ratio: i.ratio ?? ratioOf(i.src) });
    setCount(from.size);
  }, [step]);
  useEffect(() => { if (width && count <= 0 && items.length) void grow(); }, [width, count, items.length, grow]);

  const placed = count > 0 ? items.filter(i => fixed.current.has(i.key)) : [];
  const all = placed.length === items.length;
  const bands = useMemo(() => (width ? planBands(placed.map(i => ({ ...fixed.current.get(i.key)!, text: i.text })), width, all && !more).bands : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, count, all, more, epoch, placed.map(i => i.key).join()]);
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

  const cell = (k: string, w: number, big: boolean, share?: number) => (
    <div key={k} className="pstg-cell" style={share ? { flex: `${share} 1 0` } : undefined} data-seen-id={seen?.(k) || undefined}>{render(k, { width: w, big })}</div>
  );
  return (
    <div ref={ref} className="pstg">
      {bands.map(b => (
        <div key={b.key} className="pstg-band">
          {b.cols.map((c, i) => {
            const w = b.cols.length === 1 ? width : c.w * (width - GAP * (b.cols.length - 1));
            return (
              <div key={i} className="pstg-col" style={{ flex: `${c.w} 1 0` }}>
                {c.rows.map(r => r.keys.length === 1 ? cell(r.keys[0], w, b.big === r.keys[0]) : (
                  <div key={r.keys[0]} className="pstg-pair">
                    {r.keys.map((k, j) => { const share = j ? 1 - r.split! : r.split!; return cell(k, share * (w - GAP), false, share); })}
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
