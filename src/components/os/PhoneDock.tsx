"use client";
/**
 * MyLand OS — Dock del celular (Etapa 2): Inicio · Social · Editar · Vos. Áreas de 64×64 (etiqueta siempre visible),
 * punto de luz bajo el activo, estante en perspectiva. Mantener apretado Social o Vos abre su menú rápido.
 * Se oculta en el editor y dentro del chat de una sala (lo decide quien lo monta).
 */
import React, { useEffect, useRef, useState } from "react";
import { PHONE_DOCK, LONG_PRESS_MS, LONG_PRESS_SLOP, SHELL_ICON, badgeText, type PhoneDockId } from "./shellLogic";
import { useEscLayer, useFocusReturn } from "@/ui/os/osLayers";
import { originalSrc } from "@/lib/thumbImages";

export const PHONE_DOCK_H = 96;

export type QuickItem = { label: string; badge?: number; run: () => void };

export function PhoneDock({ active, onGo, unread = 0, avatarUrl, quick }: {
  active: PhoneDockId | null;
  onGo: (id: PhoneDockId) => void;
  /** Avisos sin leer: número rojo en Social. */
  unread?: number;
  /** Tu foto como ícono de Vos. */
  avatarUrl?: string | null;
  quick: Partial<Record<PhoneDockId, QuickItem[]>>;
}) {
  const [menu, setMenu] = useState<{ id: PhoneDockId; x: number } | null>(null);
  const press = useRef<{ id: PhoneDockId; x: number; y: number; t: number; fired: boolean } | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const cancel = () => { window.clearTimeout(timer.current); press.current = null; };
  const openQuick = (id: PhoneDockId, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setMenu({ id, x: Math.max(8, Math.min(window.innerWidth - 238, r.left + r.width / 2 - 115)) });
    try { navigator.vibrate?.(8); } catch { /* sin vibración */ }
  };
  return (
    <>
      <nav data-mnemo-ui="" data-export-skip="" aria-label="Secciones" className="ml ml-pdock">
        <div className="ml-pdock__shelf" aria-hidden />
        <div className="ml-pdock__row">
          {PHONE_DOCK.map(item => {
            const cur = active === item.id;
            const badge = item.id === "social" ? badgeText(unread) : "";
            const hasQuick = item.quick && !!quick[item.id]?.length;
            return (
              <button key={item.id} type="button" className="ml-pdock__item" data-app={item.id}
                aria-current={cur ? "page" : undefined}
                aria-label={item.label + (badge ? `, ${unread} avisos` : "")}
                aria-haspopup={hasQuick ? "menu" : undefined}
                onPointerDown={e => {
                  if (!hasQuick) return;
                  const el = e.currentTarget;
                  press.current = { id: item.id, x: e.clientX, y: e.clientY, t: Date.now(), fired: false };
                  window.clearTimeout(timer.current);
                  timer.current = window.setTimeout(() => { if (press.current) { press.current.fired = true; openQuick(item.id, el); } }, LONG_PRESS_MS);
                }}
                onPointerMove={e => {
                  const p = press.current;
                  if (p && !p.fired && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LONG_PRESS_SLOP) cancel();
                }}
                onPointerLeave={() => { if (press.current && !press.current.fired) cancel(); }}
                onPointerCancel={cancel}
                onContextMenu={e => { if (hasQuick) { e.preventDefault(); if (!menu) openQuick(item.id, e.currentTarget); } }}
                onClick={() => {
                  const fired = press.current?.fired;
                  cancel();
                  if (fired) return;
                  onGo(item.id);
                }}>
                <span className="ml-pdock__tile" data-size={item.id === "editar" ? "lg" : undefined}
                  data-photo={item.id === "vos" && avatarUrl ? "" : undefined}
                  style={item.id === "vos" && avatarUrl ? { backgroundImage: `url("${originalSrc(avatarUrl)}")` } : undefined}>
                  {!(item.id === "vos" && avatarUrl) && (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d={SHELL_ICON[item.icon]} />
                    </svg>
                  )}
                  {badge && <span className="ml-badge ml-pdock__badge" aria-hidden>{badge}</span>}
                </span>
                <span className="ml-pdock__label">{item.label}</span>
                <span className="ml-pdock__dot" aria-hidden />
              </button>
            );
          })}
        </div>
      </nav>
      {menu && <QuickMenu x={menu.x} items={quick[menu.id] ?? []} label={menu.id === "social" ? "Social" : "Vos"} onClose={() => setMenu(null)} />}
    </>
  );
}

function QuickMenu({ x, items, label, onClose }: { x: number; items: QuickItem[]; label: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusReturn(ref);
  useEscLayer(true, () => { onClose(); return true; });
  useEffect(() => { ref.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true }); }, []);
  const onKey = (e: React.KeyboardEvent) => {
    const list = Array.from(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Tab") { e.preventDefault(); onClose(); }
  };
  return (
    <>
      <div className="ml-quick-scrim" data-mnemo-ui="" data-export-skip="" onClick={onClose} aria-hidden />
      <div ref={ref} role="menu" aria-label={label} className="ml ml-quick" data-mnemo-ui="" data-export-skip="" style={{ left: x }} onKeyDown={onKey}>
        {items.map(it => (
          <button key={it.label} type="button" role="menuitem" className="ml-quick__item" onClick={() => { onClose(); it.run(); }}>
            <span>{it.label}</span>
            {!!it.badge && <span className="ml-badge" aria-label={`${it.badge} nuevos`}>{badgeText(it.badge)}</span>}
          </button>
        ))}
      </div>
    </>
  );
}
