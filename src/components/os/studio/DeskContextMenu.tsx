"use client";
/**
 * MyLand OS — Etapa 3b: el menú del clic derecho en el editor de la compu (una parte de la card, un sticker o un
 * objeto de la sala). Flechas / Inicio / Fin recorren, Enter elige, Esc o un clic afuera cierran.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import type { DeskMenuAction, DeskMenuEntry } from "./deskStudio";

export function DeskContextMenu({ x, y, title, items, onPick, onClose }: {
  x: number; y: number;
  title: string;
  items: DeskMenuEntry[];
  onPick: (a: DeskMenuAction) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
    el.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [x, y]);
  useEffect(() => {
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const blur = () => onClose();
    document.addEventListener("pointerdown", down, true);
    window.addEventListener("blur", blur);
    window.addEventListener("resize", blur);
    return () => { document.removeEventListener("pointerdown", down, true); window.removeEventListener("blur", blur); window.removeEventListener("resize", blur); };
  }, [onClose]);

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    const list = Array.from(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    const i = list.indexOf(document.activeElement as HTMLElement);
    let n = -1;
    if (e.key === "ArrowDown") n = (i + 1) % list.length;
    else if (e.key === "ArrowUp") n = (i - 1 + list.length) % list.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = list.length - 1;
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(); return; }
    if (n >= 0) { e.preventDefault(); list[n]?.focus(); }
  };

  return (
    <div ref={ref} {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip="" role="menu" aria-label={title} className="ml ml-menu ml-ctxmenu"
      style={{ left: pos.left, top: pos.top }} onKeyDown={onKey} onContextMenu={e => e.preventDefault()}>
      <div className="ml-ctxmenu__title" aria-hidden>{title}</div>
      {items.map((it, j) => it === "sep"
        ? <div key={`s${j}`} role="separator" className="ml-menu__sep" />
        : (
          <button key={it.action} type="button" role="menuitem" tabIndex={-1} className="ml-menu__item" data-danger={it.danger || undefined}
            onClick={() => { onClose(); onPick(it.action); }}>
            <span className="ml-menu__check" aria-hidden />
            <span className="ml-menu__label">{it.label}</span>
            {it.keys && <span className="ml-menu__keys" aria-hidden data-no-i18n="">{it.keys}</span>}
          </button>
        ))}
    </div>
  );
}
