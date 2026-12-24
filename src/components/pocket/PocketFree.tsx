"use client";
/**
 * Pocket OS libre (2026-12-24): draws the Inicio's widgets where the owner put them (card.pocket.lay) and the stickers
 * and notes around them (card.pocket.deco), in every theme, and edits them in place. The rules (grid, pushing, sizes)
 * are src/lib/pocketFree.ts; the bar with the buttons is PocketFreeBar (loaded only while editing).
 *
 * Each theme gives the Stage its grid's place (`area`) and draws a widget at any size (`tile`). The Stage covers the
 * whole phone (380 × 600) without catching anything but its own things, so the theme's bars keep working under it.
 * While dragging, the held one moves by `transform` and the others slide to where they would end up; it is saved on
 * release only.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { COLS, DECO_W, DECO_Y, MAX_ROWS, MIN_CELL, PILE_A, PILE_S, ROWS, clampCell, isIconCell, placeCell, turn, type Cell, type Deco, type PocketLay } from "@/lib/pocketFree";
import type { PocketWidget } from "@/lib/pocketOs";
import { paperOf, type Note } from "@/lib/noteIt";
import { boardPic } from "@/lib/myBoard";
import { NotePile } from "./PocketNotes";

const PW = 380, PH = 600;
/** What is picked while editing: a widget (w:id) or a sticker / note (d:id). */
export type FreeSel = `w:${PocketWidget}` | `d:${string}` | null;
export interface FreeCtl {
  lay: PocketLay; deco: Deco[];
  /** What the Note it pile (a deco of kind "p") shows and opens. */
  pile?: { notes: Note[]; pending: number; open: () => void };
  edit?: { sel: FreeSel; select: (s: FreeSel) => void; setLay: (l: PocketLay) => void; setDeco: (d: Deco[]) => void };
}
export interface Tile { style?: React.CSSProperties; className?: string; body: React.ReactNode;
  /** The tile has its own buttons (the Dock's): no tap layer over it. */
  live?: boolean;
  /** Drawn over the frame's edge (Kawaii's star). */
  after?: React.ReactNode }
export interface Area { x: number; y: number; w: number; h: number }

/** Dragging against the top or bottom edge moves the page. */
function edgeScroll(el: HTMLElement, y: number) {
  const r = el.getBoundingClientRect();
  if (y > r.bottom - 46) el.scrollTop += 7; else if (y < r.top + 46) el.scrollTop -= 7;
}
type Corner = "nw" | "ne" | "sw" | "se";
const CORNERS: readonly Corner[] = ["nw", "ne", "sw", "se"];

export function Stage({ free, area, gap, tile, name, open }: {
  free: FreeCtl; area: Area; gap: number; tile: (id: PocketWidget, w: number, h: number, icon: boolean) => Tile;
  name: (id: PocketWidget) => string; open: (id: PocketWidget) => void;
}) {
  const { edit } = free;
  const scroll = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const cw = (area.w + gap) / COLS, ch = (area.h + gap) / ROWS;
  const [pre, setPre] = useState<{ id: PocketWidget; lay: PocketLay; held: boolean; full: boolean } | null>(null);
  const px = (c: Cell) => ({ left: area.x + c[0] * cw, top: area.y + c[1] * ch, width: c[2] * cw - gap, height: c[3] * ch - gap });
  /** Screen px → phone px (the back is scaled to fit, and again while editing). */
  const scale = useCallback(() => (root.current ? root.current.getBoundingClientRect().width / PW || 1 : 1), []);

  const startMove = (id: PocketWidget, corner: Corner | null) => (e: React.PointerEvent<HTMLElement>) => {
    if (!edit || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    edit.select(`w:${id}`);
    const box = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-free]")!;
    const c = free.lay[id]!, k = scale(), x0 = e.clientX, y0 = e.clientY, sc = scroll.current!, s0 = sc.scrollTop;
    let last = "", next: PocketLay | null = null, moving = false;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (moving) edgeScroll(sc, ev.clientY);
      const dx = (ev.clientX - x0) / k, dy = (ev.clientY - y0) / k + sc.scrollTop - s0;
      if (!moving && Math.hypot(dx, dy) < 5) return;
      moving = true;
      if (!corner) box.style.transform = `translate(${dx}px,${dy}px) scale(1.03)`;
      const X = dx / cw, Y = dy / ch;
      let to: Cell;
      if (!corner) to = clampCell([c[0] + X, c[1] + Y, c[2], c[3]]);
      else {
        // The opposite corner stays where it is.
        const r = c[0] + c[2], b = c[1] + c[3];
        const x1 = corner.includes("w") ? Math.max(0, Math.min(r - MIN_CELL, Math.round(c[0] + X))) : c[0];
        const y1 = corner.includes("n") ? Math.max(0, Math.min(b - MIN_CELL, Math.round(c[1] + Y))) : c[1];
        const x2 = corner.includes("e") ? Math.min(COLS, Math.max(c[0] + MIN_CELL, Math.round(r + X))) : r;
        const y2 = corner.includes("s") ? Math.min(MAX_ROWS, Math.max(c[1] + MIN_CELL, Math.round(b + Y))) : b;
        to = [x1, y1, x2 - x1, y2 - y1];
      }
      if (String(to) === last) return;
      last = String(to);
      const got = placeCell(free.lay, id, to);
      // No room there: the last place that worked stays.
      if (got) next = got;
      setPre({ id, lay: got ?? next ?? free.lay, held: !corner, full: !got });
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
      box.style.transform = "";
      setPre(null);
      if (ev.type === "pointerup" && next && JSON.stringify(next) !== JSON.stringify(free.lay)) edit.setLay(next);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  };
  const keys = (id: PocketWidget) => (e: React.KeyboardEvent) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!d || !edit) return;
    e.preventDefault(); e.stopPropagation();
    const c = free.lay[id]!;
    const to = e.shiftKey ? [c[0], c[1], c[2] + d[0], c[3] + d[1]] : [c[0] + d[0], c[1] + d[1], c[2], c[3]];
    const got = placeCell(free.lay, id, to as Cell);
    if (got) edit.setLay(got);
  };

  const lay = pre?.lay ?? free.lay;
  // As long as what is on it (all of it while editing); the space at the end keeps the last one clear of the dock.
  const foot = Math.max(12, PH - area.y - area.h);
  const rows = edit ? MAX_ROWS : Math.max(ROWS, ...Object.values(free.lay).map(c => c[1] + c[3]));
  const low = edit ? 0 : Math.max(0, ...free.deco.map(d => (d.y / 1000) * PH + ((d.w / 1000) * PW * hOf(d)) / 2));
  const height = Math.max(PH, area.y + rows * ch - gap + foot, low + foot);
  const ids = Object.keys(free.lay) as PocketWidget[];
  return (
    <div ref={scroll} className="pf-scroll">
    <div ref={root} className={`pf-stage${edit ? " pf-stage--edit" : ""}`} data-pocket-stage="" style={{ height }}>
      {edit && <div className="pf-catch" onPointerDown={() => edit.select(null)} />}
      {edit && pre && <span className="pf-grid" aria-hidden="true" style={{ left: area.x - gap / 2, top: area.y - gap / 2, width: cw * COLS, height: ch * MAX_ROWS, backgroundSize: `${cw}px ${ch}px` }} />}
      <DecoLayer free={free} back scale={scale} />
      {pre?.held && <span className={`pf-ghost${pre.full ? " pf-ghost--no" : ""}`} aria-hidden="true" style={px(lay[pre.id]!)} />}
      {ids.map(id => {
        const held = pre?.held && pre.id === id;
        const c = held ? free.lay[id]! : lay[id] ?? free.lay[id]!, p = px(c), t = tile(id, p.width, p.height, isIconCell(c));
        const on = edit?.sel === `w:${id}`;
        return (
          <div key={id} data-free={id} className={`pf-box${on ? " pf-box--sel" : ""}${held ? " pf-box--held" : ""}`} style={p}>
            <div className={`pf-tile${t.className ? ` ${t.className}` : ""}`} style={t.style}>{t.body}</div>
            {t.after}
            {edit ? (
              <>
                <button type="button" className="pf-hit" onPointerDown={startMove(id, null)} onKeyDown={keys(id)} onFocus={() => edit.select(`w:${id}`)} aria-pressed={on}
                  aria-label={`${name(id)}: arrastra para mover`} />
                {on && !held && CORNERS.map(k => <span key={k} className={`pf-h pf-h--${k}`} onPointerDown={startMove(id, k)} aria-hidden="true" />)}
              </>
            ) : !t.live && <button type="button" className="os-cover" onClick={() => open(id)} aria-label={`Abrir ${name(id)}`} data-no-i18n="" />}
          </div>
        );
      })}
      <DecoLayer free={free} scale={scale} />
    </div>
    </div>
  );
}

/** Height / width. */
const hOf = (d: Deco) => (d.k === "s" ? d.a : d.k === "p" ? PILE_A : 1);
/** The stickers and notes of one side (under / over the widgets). A visit's taps go through them. */
function DecoLayer({ free, back, scale }: { free: FreeCtl; back?: boolean; scale: () => number }) {
  return <>{free.deco.filter(d => !!d.b === !!back).map(d => <DecoItem key={d.id} d={d} free={free} scale={scale} />)}</>;
}
/** Letters by the text's length, and small enough for its longest word (a link breaks instead of shrinking). */
const noteSize = (t: string) => {
  const word = Math.max(1, ...t.split(/\s+/).map(x => x.length));
  return Math.min(t.length <= 18 ? 0.15 : t.length <= 50 ? 0.112 : 0.085, word <= 18 ? 0.82 / (word * 0.62) : 0.085);
};
function DecoItem({ d: saved, free, scale }: { d: Deco; free: FreeCtl; scale: () => number }) {
  const { edit } = free;
  const [live, setLive] = useState<Deco | null>(null);
  const [broken, setBroken] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, [number, number]>());
  const d = live ?? saved, on = edit?.sel === `d:${saved.id}`;
  const w = (d.w / 1000) * PW, h = w * hOf(d);
  const latest = useRef<Deco | null>(null);
  const show = (n: Deco) => { latest.current = n; setLive(n); };
  const commit = () => {
    const n = latest.current;
    latest.current = null; setLive(null);
    if (n && edit) edit.setDeco(free.deco.map(x => (x.id === n.id ? n : x)));
  };
  // A gesture cut short (the window lost it) never leaves the item half way.
  useEffect(() => () => { latest.current = null; }, []);
  const lim = (v: number, a: number, b: number) => Math.round(Math.max(a, Math.min(b, v)));

  /** One finger moves it; two turn it and change its size. */
  const down = (e: React.PointerEvent) => {
    if (!edit || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    edit.select(`d:${saved.id}`);
    el.current?.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    from.current = { d: latest.current ?? saved, p: new Map(pts.current) };
  };
  const from = useRef<{ d: Deco; p: Map<number, [number, number]> } | null>(null);
  const move = (e: React.PointerEvent) => {
    const f = from.current;
    if (!f || !pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    const k = scale(), a = [...f.p.values()], b = [...pts.current.values()];
    const mid = (v: [number, number][]) => [v.reduce((s, x) => s + x[0], 0) / v.length, v.reduce((s, x) => s + x[1], 0) / v.length];
    const [ax, ay] = mid(a), [bx, by] = mid(b);
    const dx = (bx - ax) / k, dy = (by - ay) / k;
    if (!latest.current && a.length < 2 && Math.hypot(dx, dy) < 4) return;
    const n: Deco = { ...f.d, x: lim(f.d.x + (dx / PW) * 1000, 0, 1000), y: lim(f.d.y + (dy / PH) * 1000, 0, DECO_Y) };
    if (a.length >= 2 && b.length >= 2) {
      const v = (p: [number, number][]) => [p[1][0] - p[0][0], p[1][1] - p[0][1]];
      const [ux, uy] = v(a), [vx, vy] = v(b);
      n.w = lim(f.d.w * (Math.hypot(vx, vy) / Math.max(1, Math.hypot(ux, uy))), ...DECO_W);
      n.r = turn((f.d.r ?? 0) + ((Math.atan2(vy, vx) - Math.atan2(uy, ux)) * 180) / Math.PI) || undefined;
    }
    show(n);
  };
  const up = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return;
    if (pts.current.size) { from.current = { d: latest.current ?? saved, p: new Map(pts.current) }; return; }
    from.current = null;
    if (latest.current) commit();
  };
  /** The corner changes the size, the top one turns it: both from the center. */
  const handle = (kind: "size" | "turn") => (e: React.PointerEvent) => {
    if (!edit) return;
    e.preventDefault(); e.stopPropagation();
    const id = e.pointerId, r = el.current!.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const d0 = Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)), a0 = Math.atan2(e.clientY - cy, e.clientX - cx);
    const mv = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      show(kind === "size" ? { ...saved, w: lim(saved.w * (Math.hypot(ev.clientX - cx, ev.clientY - cy) / d0), ...DECO_W) }
        : { ...saved, r: turn((saved.r ?? 0) + ((Math.atan2(ev.clientY - cy, ev.clientX - cx) - a0) * 180) / Math.PI) || undefined });
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
      if (latest.current) commit();
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  };
  const keys = (e: React.KeyboardEvent) => {
    const v = ({ ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] } as Record<string, [number, number]>)[e.key];
    if (!edit) return;
    if ((e.key === "Delete" || e.key === "Backspace") && saved.k !== "p") { e.preventDefault(); e.stopPropagation(); edit.select(null); edit.setDeco(free.deco.filter(x => x.id !== saved.id)); return; }
    if (!v) return;
    e.preventDefault(); e.stopPropagation();
    edit.setDeco(free.deco.map(x => (x.id === saved.id ? { ...x, x: lim(x.x + v[0], 0, 1000), y: lim(x.y + v[1], 0, DECO_Y) } : x)));
  };

  // A picture that is gone (its file was deleted) leaves nothing on the visit's side; the owner can still pick and delete it.
  if (broken && !edit) return null;
  const paper = d.k === "n" ? paperOf(d.c) : null;
  const ps = w * PILE_S, pile = free.pile;
  return (
    <div ref={el} className={`pf-deco${d.k === "p" ? " pf-deco--pile" : ""}${on ? " pf-deco--sel" : ""}${d.b ? " pf-deco--back" : ""}`} data-deco={saved.id}
      style={{ left: (d.x / 1000) * PW - w / 2, top: (d.y / 1000) * PH - h / 2, width: w, height: h, transform: d.r ? `rotate(${d.r}deg)` : undefined }}
      onPointerDown={edit ? down : undefined} onPointerMove={edit ? move : undefined} onPointerUp={edit ? up : undefined} onPointerCancel={edit ? up : undefined}
      {...(edit ? { tabIndex: 0, role: "button", "aria-label": d.k === "p" ? "Note it: arrastra para mover" : d.k === "n" ? "Notita: arrastra para mover" : "Sticker: arrastra para mover", onKeyDown: keys, onFocus: () => edit.select(`d:${saved.id}`) } : {})}>
      {d.k === "p" ? pile && <>
          <NotePile notes={pile.notes} x={(w - ps) / 2} y={(h - ps) / 2 + ps * 0.02} s={Math.round(ps)} />
          {pile.pending > 0 && <span className="os-dot" style={{ right: "8%", top: "4%" }} aria-label="Notitas para aprobar" />}
          {!edit && <button type="button" className="os-cover" onClick={pile.open} aria-label="Abrir Note it" />}
        </>
        : d.k === "s"
        ? <img src={/\.gif($|\?)/i.test(d.src) ? d.src : boardPic(d.src, w > 200 ? 960 : 400)} alt="" draggable={false} loading="lazy"
            onError={e => { const i = e.currentTarget; if (i.src !== d.src && !i.dataset.o) { i.dataset.o = "1"; i.src = d.src; } else setBroken(true); }} />
        : <span className="pf-note" data-no-i18n="" style={{ background: paper!.bg, color: paper!.ink, fontSize: Math.max(8, w * noteSize(d.t)) }}>{d.t}</span>}
      {on && (
        <span className="pf-frame">
          <i className="pf-h pf-h--se" onPointerDown={handle("size")} />
          <i className="pf-h pf-h--turn" onPointerDown={handle("turn")} />
        </span>
      )}
    </div>
  );
}
