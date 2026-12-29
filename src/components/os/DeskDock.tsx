"use client";
/**
 * MyLand OS — Dock de la compu (Etapa 2): Inicio · Social · Editar | accesos directos (Feed, Explorar, Salas, Mi muro,
 * Favoritos, Avisos, Widgets). Al pasar el mouse el ícono sube y crece (resorte 180 ms); globito con el atajo;
 * punto bajo lo que está abierto.
 */
import React from "react";
import { SHELL_ICON, badgeText, deskDockItems, type DeskDockId } from "./shellLogic";

export const DESK_DOCK_H = 86;

export function DeskDock({ open, onRun, unread = 0, widgets, mac, badges }: {
  /** Lo que está abierto (punto de luz debajo). */
  open: Partial<Record<DeskDockId, boolean>>;
  onRun: (id: DeskDockId) => void;
  unread?: number;
  widgets: boolean;
  mac: boolean;
  /** Insignias e Invitar (2026-12-28). */
  badges?: boolean;
}) {
  const items = deskDockItems({ widgets, mac, badges });
  const mainCount = items.filter(i => i.main).length;
  return (
    <nav data-mnemo-ui="" data-export-skip="" aria-label="Dock" className="ml ml-ddock">
      {items.map((it, i) => {
        const badge = it.id === "avisos" ? badgeText(unread) : "";
        return (
          <React.Fragment key={it.id}>
            {i === mainCount && <span className="ml-ddock__sep" aria-hidden />}
            <button type="button" className="ml-ddock__item" data-app={it.id} data-open={open[it.id] ? "" : undefined}
              aria-label={it.label + (badge ? `, ${unread} avisos` : "")} aria-pressed={it.main ? undefined : !!open[it.id]}
              onClick={() => onRun(it.id)}>
              <span className="ml-ddock__tile">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={SHELL_ICON[it.icon]} />
                </svg>
                {badge && <span className="ml-badge ml-ddock__badge" aria-hidden>{badge}</span>}
              </span>
              <span className="ml-ddock__label">{it.label}</span>
              <span className="ml-ddock__dot" aria-hidden />
              <span className="ml-ddock__tip" aria-hidden>{it.tip}</span>
            </button>
          </React.Fragment>
        );
      })}
    </nav>
  );
}
