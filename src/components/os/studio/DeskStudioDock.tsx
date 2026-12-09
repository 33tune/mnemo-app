"use client";
/**
 * MyLand OS — Etapa 3b: el Dock del editor de la compu. «Agregar» (texto o imagen) y las apps del espacio elegido
 * (las mismas del celular). Al pasar el mouse el ícono sube y crece; el globito dice el atajo (su número, con el
 * foco en el lienzo). Usa el aspecto del Dock de Inicio (.ml-ddock).
 */
import React from "react";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import { STUDIO_ICON, type StudioApp, type StudioAppId } from "./studioLogic";
import { SHELL_ICON } from "../shellLogic";

/** id del botón Agregar (la guía lo señala; antes era el «+» del rail). */
export const DESK_ADD_BUTTON_ID = "mnemo-rail-add";

const Tile = ({ d }: { d: string }) => (
  <span className="ml-ddock__tile">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
  </span>
);

export function DeskStudioDock({ apps, open, onApp, keyOf, addOpen, onAdd, left, onHome, homeKeys }: {
  apps: readonly StudioApp[];
  /** Apps con su panel abierto (punto de luz). */
  open: Partial<Record<StudioAppId, boolean>>;
  onApp: (a: StudioApp) => void;
  keyOf: (id: StudioAppId) => string | undefined;
  addOpen: boolean;
  onAdd: () => void;
  /** Centro del lienzo visible (px desde la izquierda). */
  left: number;
  /** Salir del editor y volver a Inicio (tu sala tal cual la ven los demás). */
  onHome?: () => void;
  homeKeys?: string;
}) {
  return (
    <nav {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip="" aria-label="Herramientas del editor" className="ml ml-ddock ml-ddock--studio" style={{ left }}>
      {onHome && <>
        <button type="button" className="ml-ddock__item" data-app="inicio" aria-label="Volver a Inicio" onClick={onHome}>
          <span className="ml-ddock__tile">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={SHELL_ICON.home} /></svg>
          </span>
          <span className="ml-ddock__label">Inicio</span>
          <span className="ml-ddock__dot" aria-hidden />
          <span className="ml-ddock__tip" aria-hidden>{`Volver a Inicio${homeKeys ? ` · ${homeKeys}` : ""}`}</span>
        </button>
        <span className="ml-ddock__sep" aria-hidden />
      </>}
      <button id={DESK_ADD_BUTTON_ID} type="button" className="ml-ddock__item" data-studio="add" aria-expanded={addOpen}
        aria-controls="mnemo-add-menu" aria-label="Agregar texto o imagen" data-open={addOpen ? "" : undefined} onClick={onAdd}>
        <Tile d="M12 5v14M5 12h14" />
        <span className="ml-ddock__label">Agregar</span>
        <span className="ml-ddock__dot" aria-hidden />
        <span className="ml-ddock__tip" aria-hidden>Agregar · A</span>
      </button>
      <span className="ml-ddock__sep" aria-hidden />
      {apps.map(a => {
        const k = keyOf(a.id);
        return (
          <button key={a.id} type="button" className="ml-ddock__item" data-studio={a.icon} data-open={open[a.id] ? "" : undefined}
            aria-pressed={!!open[a.id]} aria-keyshortcuts={k} onClick={() => onApp(a)}>
            <Tile d={STUDIO_ICON[a.icon]} />
            <span className="ml-ddock__label">{a.label}</span>
            <span className="ml-ddock__dot" aria-hidden />
            <span className="ml-ddock__tip" aria-hidden>{a.title}{k ? ` · ${k}` : ""}</span>
          </button>
        );
      })}
    </nav>
  );
}
