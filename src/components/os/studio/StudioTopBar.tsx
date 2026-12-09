"use client";
/**
 * MyLand OS — Etapa 3a: barra superior del Estudio (56 px, vidrio). ‹ salir · deshacer · rehacer · Card/Muro/Sala ·
 * vista previa · Publicar (punto ámbar = cambios sin publicar, verde = en vivo).
 * Reemplaza a PhoneEditorBar: «Fondo de la sala» de esa barra es ahora el espacio Sala (Dock › Fondo).
 */
import React from "react";
import type { PublishState } from "@/types";
import { MlSegmented } from "@/ui/os";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import { STUDIO_SCOPES, type StudioScope } from "./studioLogic";

export const STUDIO_BAR_H = 56;

const I = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export function StudioTopBar({ scope, onScope, canUndo, canRedo, onUndo, onRedo, publishState, onPublish, onPreview, onBack }: {
  scope: StudioScope;
  onScope: (s: StudioScope) => void;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  publishState: PublishState;
  onPublish: () => void;
  onPreview: () => void;
  onBack: () => void;
}) {
  const dirty = publishState === "pending";
  const busy = publishState === "publishing";
  return (
    <header {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip="" className="ml ml-sbar">
      <button type="button" className="ml-sbar__btn" aria-label="Volver a Inicio" onClick={onBack}><I d="m15 18-6-6 6-6" size={22} /></button>
      <button type="button" className="ml-sbar__btn" aria-label="Deshacer" aria-disabled={!canUndo || undefined} onClick={() => { if (canUndo) onUndo(); }}>
        <I d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
      </button>
      <button type="button" className="ml-sbar__btn" aria-label="Rehacer" aria-disabled={!canRedo || undefined} onClick={() => { if (canRedo) onRedo(); }}>
        <I d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
      </button>
      <MlSegmented<StudioScope> aria-label="Qué editar" value={scope} onChange={onScope} className="ml-sbar__seg"
        options={STUDIO_SCOPES.map(s => ({ value: s.id, label: s.label }))} />
      <button type="button" className="ml-sbar__btn" aria-label="Vista previa: ver mi sala" onClick={onPreview}>
        <I d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
      </button>
      <button type="button" className="ml-sbar__pub" data-tour="publish" data-state={dirty ? "dirty" : busy ? "busy" : "live"}
        onClick={dirty ? onPublish : undefined} aria-disabled={!dirty || undefined} aria-live="polite">
        <span className="ml-sbar__dot" aria-hidden />
        <span className="ml-sbar__pubtext">{dirty ? "Publicar" : busy ? "Guardando…" : "En vivo"}</span>
      </button>
    </header>
  );
}
