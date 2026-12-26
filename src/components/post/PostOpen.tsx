"use client";
/**
 * Un post abierto (2026-12-26): over the grid, inside its panel (Feed, Muro) — the grid behind keeps its place. The piece
 * whole, its conversation under it. Also the sheet where a wall's post is written. Escape closes only this.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

export function PostOpen({ label, onClose, piece, face, blocked, children }: {
  label: string;
  onClose: () => void;
  piece?: (width: number) => React.ReactNode;
  /** Its own colors (a wall); without them, the panel's. */
  face?: { bg: string; ink: string };
  /** Something is open over it (a picture): Escape is for that. */
  blocked?: boolean;
  children: React.ReactNode;
}) {
  const win = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // Computer: the post at the left, its conversation at the right.
  const two = !!piece && width >= 720;
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The keyboard goes on from here, and back to where it was.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!win.current?.contains(before)) win.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  const close = useRef(onClose); close.current = onClose;
  const off = useRef(blocked); off.current = blocked;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || off.current) return;
      // A window over it (a picture, «Diseñar post», MyBoard, the letters) closes first.
      if (win.current?.querySelector('[aria-expanded="true"]')) return;
      if ([...document.querySelectorAll("[role=dialog]")].some(d => !d.contains(win.current) && d.getClientRects().length && !(d.compareDocumentPosition(win.current!) & Node.DOCUMENT_POSITION_FOLLOWING))) return;
      e.preventDefault(); e.stopImmediatePropagation();
      close.current();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);
  return (
    <div className="psto" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={win} className={`psto__win${piece ? "" : " psto__win--write"}`} tabIndex={-1} style={face ? { background: face.bg, color: face.ink, ["--pstt-bg" as string]: face.bg } : undefined}>
        <div className="psto__bar">
          <button type="button" className="psto__back" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
            {label}
          </button>
        </div>
        <div ref={body} className={`psto__scroll${two ? " psto__scroll--two" : ""}`}>
          {width > 0 && piece && <div className="psto__piece">{piece(two ? Math.floor(width * 0.44) : width)}</div>}
          {children}
        </div>
      </div>
    </div>
  );
}
