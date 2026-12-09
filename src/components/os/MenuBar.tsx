"use client";
/**
 * MyLand OS — barra de menú de la compu (Etapa 2): 28 px de vidrio grafito. myLand · Archivo · Editar · Ver ·
 * Ventana · Ayuda; a la derecha «En vivo», la campana con número y tu foto (abre Vos).
 * Teclado: ←/→ entre menús, ↑/↓ (Inicio/Fin) entre ítems, Enter/Espacio elige, Esc cierra y devuelve el foco.
 * Con un menú abierto, pasar el mouse por otro lo abre (como en Mac).
 */
import React, { useEffect, useRef, useState } from "react";
import { SHELL_ICON, badgeText, menuItemKey, menuStep } from "./shellLogic";

export const MENU_BAR_H = 28;

export type MenuEntry = { label: string; keys?: string; run: () => void; checked?: boolean; disabled?: boolean } | "sep";
export type MenuDef = { label: string; logo?: boolean; items: MenuEntry[] };

export function MenuBar({ menus, status, unread = 0, onBell, avatarUrl, onAvatar, avatarOpen, right, label = "Barra de menú" }: {
  menus: MenuDef[];
  /** Etapa 3b: el editor pone a la derecha sus controles (Card/Muro/Sala, deshacer, Publicar) en lugar de la campana y Vos. */
  right?: React.ReactNode;
  label?: string;
  /** «En vivo» / «Guardando…» / «Sin publicar». */
  status?: { label: string; tone: "live" | "busy" | "dirty" };
  unread?: number;
  onBell?: () => void;
  avatarUrl?: string | null;
  onAvatar?: () => void;
  avatarOpen?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const [focusItem, setFocusItem] = useState(-1);
  const barRef = useRef<HTMLDivElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const items = useRef<(HTMLElement | null)[]>([]);

  // Clic afuera cierra.
  useEffect(() => {
    if (open === null) return;
    const down = (e: PointerEvent) => { if (!barRef.current?.contains(e.target as Node)) { setOpen(null); setFocusItem(-1); } };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open]);
  useEffect(() => { if (open !== null && focusItem >= 0) items.current[focusItem]?.focus({ preventScroll: true }); }, [open, focusItem]);

  const enabledOf = (i: number) => menus[i].items.map(it => it !== "sep" && !it.disabled);
  const openMenu = (i: number, first: boolean) => { setOpen(i); setFocusItem(first ? menuItemKey(-1, "Home", enabledOf(i)) : -1); };
  const close = (refocus: boolean) => {
    const i = open;
    setOpen(null); setFocusItem(-1);
    if (refocus && i !== null) triggers.current[i]?.focus({ preventScroll: true });
  };
  const choose = (it: MenuEntry) => {
    if (it === "sep" || it.disabled) return;
    const i = open;
    setOpen(null); setFocusItem(-1);
    if (i !== null) triggers.current[i]?.focus({ preventScroll: true });
    it.run();
  };

  const onTriggerKey = (i: number) => (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = menuStep(i, e.key === "ArrowRight" ? 1 : -1, menus.length);
      triggers.current[n]?.focus();
      if (open !== null) openMenu(n, true);
    } else if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault(); openMenu(i, true);
    } else if (e.key === "Escape" && open !== null) {
      e.preventDefault(); e.stopPropagation(); close(true);
    }
  };
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (open === null) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === "Tab") { e.preventDefault(); close(true); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = menuStep(open, e.key === "ArrowRight" ? 1 : -1, menus.length);
      triggers.current[n]?.focus({ preventScroll: true });
      openMenu(n, true);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      setFocusItem(menuItemKey(focusItem, e.key, enabledOf(open)));
    }
  };

  return (
    <div ref={barRef} data-mnemo-ui="" data-export-skip="" className="ml ml-menubar" role="menubar" aria-label={label}
      onKeyDown={e => e.stopPropagation()}>
      {menus.map((m, i) => (
        <div key={m.label} className="ml-menubar__slot">
          <button ref={el => { triggers.current[i] = el; }} type="button" role="menuitem" aria-haspopup="menu" aria-expanded={open === i}
            className="ml-menubar__trigger" data-logo={m.logo ? "" : undefined} data-open={open === i ? "" : undefined}
            onClick={() => (open === i ? close(false) : openMenu(i, false))}
            onPointerEnter={() => { if (open !== null && open !== i) openMenu(i, false); }}
            onKeyDown={onTriggerKey(i)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.logo && <img src="/logo.webp" alt="" width={15} height={15} />}
            {m.label}
          </button>
          {open === i && (
            <div role="menu" aria-label={m.label} className="ml-menu" onKeyDown={onMenuKey}>
              {m.items.map((it, j) => it === "sep"
                ? <div key={`s${j}`} role="separator" className="ml-menu__sep" ref={() => { items.current[j] = null; }} />
                : (
                  <button key={it.label} ref={el => { items.current[j] = el; }} type="button"
                    role={it.checked === undefined ? "menuitem" : "menuitemradio"} aria-checked={it.checked === undefined ? undefined : it.checked}
                    aria-disabled={it.disabled || undefined} tabIndex={-1} className="ml-menu__item"
                    onPointerEnter={() => setFocusItem(j)} onClick={() => choose(it)}>
                    <span className="ml-menu__check" aria-hidden>{it.checked ? "✓" : ""}</span>
                    <span className="ml-menu__label">{it.label}</span>
                    {it.keys && <span className="ml-menu__keys" aria-hidden data-no-i18n="">{it.keys}</span>}
                  </button>
                ))}
            </div>
          )}
        </div>
      ))}
      <span className="ml-menubar__fill" />
      {status && (
        <span className="ml-menubar__status" data-tone={status.tone} role="status">
          <span className="ml-menubar__led" aria-hidden />{status.label}
        </span>
      )}
      {right && <div className="ml-menubar__right" onPointerDown={() => { if (open !== null) close(false); }}>{right}</div>}
      {!right && <>
      <button type="button" className="ml-menubar__icon" onClick={onBell} aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.bell} /></svg>
        {unread > 0 && <span className="ml-badge ml-menubar__badge" aria-hidden>{badgeText(unread)}</span>}
      </button>
      <button type="button" className="ml-menubar__avatar" onClick={onAvatar} aria-label="Vos: cuenta y ajustes" aria-expanded={avatarOpen}
        style={avatarUrl ? { backgroundImage: `url("${avatarUrl}")` } : undefined}>
        {!avatarUrl && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d={SHELL_ICON.user} /></svg>}
      </button>
      </>}
    </div>
  );
}
