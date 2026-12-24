"use client";
/**
 * The Inicio's dock (2026-12-24): the apps are hidden so the widgets get the whole phone; one button opens them. Every
 * theme opens its own way (`kind`: the look and the motion are .pd--<kind> in pocket-os.css): Dock's tray, Mosaico's
 * tiles, Kawaii's column, Grilla's cells, Fotoblog's menu, Aero's start menu. Same rules in all: the button closes it
 * too, so do a tap outside and Escape; going back to the card is always in sight; 44 px targets.
 */
import React, { useEffect, useRef, useState } from "react";

const P = {
  apps: "M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z", close: "M6 6l12 12M18 6L6 18", pencil: "M4 20l4-1 11-11-3-3L5 16z", plus: "M12 5v14M5 12h14",
  flip: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5", star: "M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z",
  theme: "M12 3a9 9 0 0 0 0 18c1.8 0 2-1.4 1.3-2.4-.9-1.4 0-2.6 1.5-2.6H17a4 4 0 0 0 4-4c0-5-4-9-9-9zM7.5 12h.01M10 7.7h.01M15 8h.01",
  note: "M5 4h14v10l-5 6H5zM14 20v-6h5", sticker: "M12 3a9 9 0 1 0 9 9c-5 0-9-4-9-9zM12 3l9 9",
};
const Ic = ({ d, s = 20, on }: { d: string; s?: number; on?: boolean }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export type DockKind = "dock" | "mosaico" | "kawaii" | "grilla" | "fotoblog" | "aero";
export interface DockApp { id: string; label: string; icon: React.ReactNode; n?: number; style?: React.CSSProperties }
export interface DockProps {
  kind: DockKind; vars: Record<string, string>; apps: DockApp[]; handle: string;
  open: (id: string) => void; onFlip: () => void; onEdit?: () => void; onTheme?: () => void; fav?: { liked: boolean; toggle: () => void };
  /** A visit may leave a note or a sticker here (the owner turned it on). */
  onLeave?: (what: "note" | "sticker") => void;
}
/** Where the button is: the widgets start under it (top) or end over it (bottom). */
export const DOCK_TOP: Record<DockKind, boolean> = { dock: false, mosaico: false, kawaii: true, grilla: true, fotoblog: true, aero: false };

export function PocketDock({ kind, vars, apps, handle, open, onFlip, onEdit, onTheme, fav, onLeave }: DockProps) {
  const [on, setOn] = useState<"apps" | "leave" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    root.current?.querySelector<HTMLElement>(".pd__panel button")?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOn(null); main.current?.focus({ preventScroll: true }); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [on]);
  const act = (f: () => void) => () => { setOn(null); f(); };
  const acts = [
    ...(onEdit ? [{ k: "edit", t: "Decorar", d: P.pencil, f: act(onEdit), on: false }] : []),
    ...(onTheme ? [{ k: "theme", t: "Tema", d: P.theme, f: act(onTheme), on: false }] : []),
    ...(fav ? [{ k: "fav", t: "Favorito", d: P.star, f: fav.toggle, on: fav.liked }] : []),
  ];
  return (
    <div ref={root} className={`pd pd--${kind} pd--${DOCK_TOP[kind] ? "top" : "bottom"}${on ? " pd--on" : ""}`} style={vars as React.CSSProperties} onPointerDown={e => e.stopPropagation()}>
      {on && <button type="button" className="pd__out" tabIndex={-1} aria-label="Cerrar" onClick={() => setOn(null)} />}
      {on === "apps" && (
        <div className="pd__panel" role="group" aria-label="Aplicaciones">
          {kind === "aero" && <span className="pd__who" data-no-i18n="">@{handle}</span>}
          <div className="pd__apps">
            {apps.map((a, k) => (
              <button key={a.id} type="button" className="pd__app" style={{ ...a.style, animationDelay: `${k * 28}ms` }} onClick={act(() => open(a.id))}>
                <span className="pd__icon">{a.icon}</span><span className="pd__label">{a.label}</span>
                {!!a.n && <span className="pd__n" data-no-i18n="">{a.n}</span>}
              </button>))}
          </div>
          {acts.length > 0 && <div className="pd__acts">
            {acts.map(a => <button key={a.k} type="button" className="pd__act" onClick={a.f} aria-pressed={a.k === "fav" ? a.on : undefined}><Ic d={a.d} s={17} on={a.on} /><span>{a.t}</span></button>)}
          </div>}
        </div>
      )}
      {on === "leave" && onLeave && (
        <div className="pd__panel pd__panel--leave" role="group" aria-label="Deja algo aquí">
          <span className="pd__q">Deja algo aquí</span>
          <div className="pd__acts">
            <button type="button" className="pd__act" onClick={act(() => onLeave("note"))}><Ic d={P.note} s={17} /><span>Notita</span></button>
            <button type="button" className="pd__act" onClick={act(() => onLeave("sticker"))}><Ic d={P.sticker} s={17} /><span>Sticker</span></button>
          </div>
        </div>
      )}
      <button ref={main} type="button" className="pd__btn pd__main" onClick={() => setOn(o => (o === "apps" ? null : "apps"))} aria-expanded={on === "apps"} aria-label={on === "apps" ? "Cerrar aplicaciones" : "Abrir aplicaciones"}>
        <Ic d={on === "apps" ? P.close : P.apps} />{kind === "fotoblog" && <span>Menú</span>}
      </button>
      <span className="pd__side">
        {onLeave && <button type="button" className="pd__btn" onClick={() => setOn(o => (o === "leave" ? null : "leave"))} aria-expanded={on === "leave"} aria-label="Dejar una notita o un sticker"><Ic d={on === "leave" ? P.close : P.plus} /></button>}
        <button type="button" className="pd__btn" onClick={onFlip} aria-label="Volver al frente de la card"><Ic d={P.flip} /></button>
      </span>
    </div>
  );
}
