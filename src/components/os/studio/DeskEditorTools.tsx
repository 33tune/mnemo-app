"use client";
/**
 * MyLand OS — Etapa 3b: la derecha de la barra de menú del editor de la compu. Card · Muro · Sala, deshacer, rehacer,
 * vista previa y Publicar (punto ámbar = cambios sin publicar, verde = en vivo). Reemplaza a las cápsulas de Topbar.
 */
import React from "react";
import type { PublishState } from "@/types";
import { MlSegmented } from "@/ui/os";
import { STUDIO_SCOPES, type StudioScope } from "./studioLogic";

const I = ({ d }: { d: string }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

export function DeskEditorTools({ scope, onScope, canUndo, canRedo, onUndo, onRedo, undoKeys, redoKeys, publishState, onPublish, previewHref, onShare }: {
  scope: StudioScope;
  onScope: (s: StudioScope) => void;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  undoKeys: string; redoKeys: string;
  publishState?: PublishState;
  onPublish?: () => void;
  previewHref?: string;
  onShare?: () => void;
}) {
  const dirty = publishState === "pending";
  const busy = publishState === "publishing";
  return (
    <div className="ml-etools">
      <MlSegmented<StudioScope> aria-label="Qué editar" value={scope} onChange={onScope} className="ml-etools__seg"
        options={STUDIO_SCOPES.map(s => ({ value: s.id, label: s.label }))} />
      <span className="ml-etools__sep" aria-hidden />
      <button type="button" className="ml-menubar__icon" aria-label="Deshacer" title={`Deshacer (${undoKeys})`}
        aria-disabled={!canUndo || undefined} onClick={() => { if (canUndo) onUndo(); }}>
        <I d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
      </button>
      <button type="button" className="ml-menubar__icon" aria-label="Rehacer" title={`Rehacer (${redoKeys})`}
        aria-disabled={!canRedo || undefined} onClick={() => { if (canRedo) onRedo(); }}>
        <I d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
      </button>
      {previewHref && (
        <a className="ml-menubar__icon" href={previewHref} target="_blank" rel="noopener noreferrer" aria-label="Vista previa: ver mi perfil público" title="Vista previa">
          <I d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
        </a>
      )}
      {onShare && (
        <button type="button" className="ml-menubar__icon" aria-label="Compartir como historia" title="Compartir como historia" onClick={onShare}>
          <I d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
        </button>
      )}
      {publishState && (
        <button type="button" className="ml-etools__pub" data-tour="publish" data-state={dirty ? "dirty" : busy ? "busy" : "live"}
          onClick={dirty ? onPublish : undefined} aria-disabled={!dirty || undefined} aria-live="polite">
          <span className="ml-etools__dot" aria-hidden />
          {dirty ? "Publicar" : busy ? "Guardando…" : "En vivo"}
        </button>
      )}
    </div>
  );
}
