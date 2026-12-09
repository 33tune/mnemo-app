"use client";
/**
 * MyLand OS — Etapa 3a: el Dock del Estudio. Las apps del espacio elegido (Card: Mi card, Textos, Foto, Links,
 * Stickers, Diseño, Efectos · Muro: General, Fondo, Efectos, Texto, Botón · Sala: Fondo, Música, Mascotas,
 * Versiones), con ícono y nombre, sin desplazar; un punto marca la app abierta. Se guarda mientras hay una ventana.
 */
import React from "react";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import { STUDIO_ICON, type StudioApp, type StudioAppId } from "./studioLogic";

export function StudioDock({ apps, open, onApp }: { apps: readonly StudioApp[]; open: StudioAppId | null; onApp: (a: StudioApp) => void }) {
  return (
    <nav {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip="" aria-label="Herramientas del Estudio" className="ml ml-sdock" data-n={apps.length}>
      <div className="ml-sdock__row">
        {apps.map(a => (
          <button key={a.id} type="button" className="ml-sdock__item" data-studio={a.icon} aria-current={open === a.id ? "true" : undefined}
            onClick={() => onApp(a)}>
            <span className="ml-sdock__tile">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={STUDIO_ICON[a.icon]} />
              </svg>
            </span>
            <span className="ml-sdock__label">{a.label}</span>
            <span className="ml-sdock__dot" aria-hidden />
          </button>
        ))}
      </div>
    </nav>
  );
}
