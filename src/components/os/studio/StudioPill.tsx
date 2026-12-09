"use client";
/**
 * MyLand OS — Etapa 3a: lo que aparece al tocar una parte de la card. Un recuadro blanco con la etiqueta de la parte
 * y, debajo (o arriba si no entra), una pastilla con sus acciones más usadas + «⋯» (su ventana entera).
 * Un segundo toque sobre la misma parte también abre su ventana. Arrastrar sigue igual que antes (el motor de la
 * card no cambia): esto es solo una capa encima, que no recibe toques salvo en sus botones.
 */
import React from "react";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import type { PillAction } from "./studioLogic";

export interface PillRect { left: number; top: number; width: number; height: number }

export function StudioPill({ rect, label, actions, onAction, onMore, top, bottom }: {
  rect: PillRect;
  label: string;
  actions: PillAction[];
  onAction: (a: PillAction) => void;
  onMore: () => void;
  /** Límites de la zona visible (bajo la barra / sobre el Dock). */
  top: number; bottom: number;
}) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 390;
  const below = rect.top + rect.height + 8;
  const placeBelow = below + 48 < bottom;
  const pillY = placeBelow ? below : Math.max(top + 4, rect.top - 56);
  const labelY = Math.max(top + 2, rect.top - 24);
  return (
    <div {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip="" className="ml ml-spill-layer">
      <div className="ml-spill__box" aria-hidden style={{ left: rect.left - 3, top: rect.top - 3, width: rect.width + 6, height: rect.height + 6 }} />
      <div className="ml-spill__label" aria-hidden style={{ left: Math.max(6, rect.left - 3), top: labelY }}>{label}</div>
      <div className="ml-spill" role="toolbar" aria-label={`Acciones: ${label}`}
        style={{ top: pillY, left: Math.min(Math.max(8, rect.left + rect.width / 2), vw - 8) }}>
        {actions.map((a, i) => (
          <button key={a.label} type="button" className="ml-spill__btn" data-primary={i === 0 || undefined} onClick={() => onAction(a)}>{a.label}</button>
        ))}
        <button type="button" className="ml-spill__btn" data-more="" aria-label={`Más de ${label}`} onClick={onMore}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
        </button>
      </div>
    </div>
  );
}
