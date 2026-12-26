"use client";
/** The letter of a post: one button that says which one is on, and opens the list — every name written in its own letter. */
import React, { useEffect, useId, useRef, useState } from "react";
import { GOTHIC_FONTS, ensureFont, isGothic } from "@/lib/gothicFonts";
import { postFontFace } from "@/lib/postFonts";
import { postFontFamily } from "@/lib/wall";

const LETTERS: [string, string][] = [
  ["DM Sans", "Simple"], ["Playfair Display", "Elegante"], ["Quicksand", "Suave"], ["Poppins", "Redonda"], ["Bebas Neue", "Cartel"], ["Impact", "Fuerte"], ["Dancing Script", "A mano"], ["Great Vibes", "Carta"],
  ["Pacifico", "Dulce"], ["Comic Sans MS", "Cómic"], ["Space Mono", "Código"], ["Courier New", "Máquina"], ["UnifrakturCook", "Gótica"], ["Georgia", "Georgia"], ["Times New Roman", "Times"], ["Arial", "Arial"], ["Verdana", "Verdana"], ["Trebuchet MS", "Trebuchet"],
];
/** The list for this account. The other gothic letters come with Pro; the one that is on is always there, even an old one. */
export function lettersFor(pro: boolean, value: string): [string, string][] {
  const list = [...LETTERS, ...(pro ? GOTHIC_FONTS.filter(f => f.key !== "UnifrakturCook").map(f => [f.key, f.label] as [string, string]) : [])];
  return list.some(([k]) => k === value) ? list : [[value, GOTHIC_FONTS.find(f => f.key === value)?.label ?? value], ...list];
}
const face = (k: string): React.CSSProperties => ({ fontFamily: postFontFamily(k), fontWeight: postFontFace(k).w, fontSize: 18 * Math.min(1.25, postFontFace(k).k) });

export function FontPicker({ value, pro, onPick, open, onOpen }: { value: string; pro: boolean; onPick: (font: string) => void; open: boolean; onOpen: (open: boolean) => void }) {
  const id = useId(), list = lettersFor(pro, value), at = Math.max(0, list.findIndex(([k]) => k === value));
  const [here, setHere] = useState(at);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  // The gothic ones come from outside: only when they are going to be seen.
  useEffect(() => { if (isGothic(value)) ensureFont(value); }, [value]);
  useEffect(() => {
    if (!open) return;
    list.forEach(([k]) => { if (isGothic(k)) ensureFont(k); });
    setHere(at);
    const el = box.current?.children[at] as HTMLElement | undefined;
    if (el && box.current) { box.current.scrollTop = el.offsetTop - 60; el.focus({ preventScroll: true }); }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = () => { onOpen(false); btn.current?.focus({ preventScroll: true }); };
  const go = (i: number) => { const n = Math.max(0, Math.min(list.length - 1, i)); setHere(n); (box.current?.children[n] as HTMLElement | undefined)?.focus(); };
  const keys = (e: React.KeyboardEvent) => {
    const to = ({ ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: list.length - 1 } as Record<string, number>)[e.key];
    if (to !== undefined) { e.preventDefault(); go(to); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); }
  };
  return (
    <div className="npw__font">
      <button ref={btn} type="button" className="npw__select" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={`Letra: ${list[at][1]}`} onClick={() => onOpen(!open)}>
        <span style={face(value)}>{list[at][1]}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div ref={box} id={id} role="listbox" aria-label="Letra" className="npw__fonts" onKeyDown={keys}>
          {list.map(([k, name], i) => (
            <button key={k} type="button" role="option" aria-selected={k === value} tabIndex={i === here ? 0 : -1} className="npw__opt" onClick={() => { onPick(k); shut(); }}>
              <span style={face(k)}>{name}</span>
              {k === value && <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.500 4.500L19 7.500" /></svg>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
