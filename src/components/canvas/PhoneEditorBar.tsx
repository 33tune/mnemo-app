"use client";
import type { PublishState } from "@/types";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import { V6Icon } from "@/components/v6/icons";

const STATUS: Record<PublishState, string> = {
  idle: "Guardado · en vivo", pending: "Guardando…", publishing: "Guardando…", success: "Guardado · en vivo",
};

/**
 * Editor de celular — barra de arriba, myLand v6 (2026-12-07, handoff 3a):
 * «Inicio» (back to Inicio) · @usuario with the save state · Deshacer / Rehacer · «Ver» (blue gel: your room).
 * No «Más»: Explorar is the Dock's Descubrir, Fondo de la sala is Card › Sala, tema / idioma / salir / compartir live in Tú.
 * 44px targets; respects the notch (safe-area).
 */
export default function PhoneEditorBar({
  handle, canUndo, canRedo, onUndo, onRedo, publishState, onPublish, onPreview, onBack,
}: {
  handle: string;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  publishState: PublishState;
  /** Saves now (a tap on the state while there are changes waiting). */
  onPublish: () => void;
  /** «Ver»: the room as visitors see it (Inicio). */
  onPreview: () => void;
  /** «Salir»: back to Inicio. */
  onBack: () => void;
}) {
  const dirty = publishState === "pending";
  const busy = publishState === "pending" || publishState === "publishing";
  return (
    <header {...{ [EDITOR_UI_ATTR]: "" }} className="mn-phonebar v6 v6-phonebar">
      <button type="button" className="v6-back v6-press" onClick={onBack} aria-label="Volver a Inicio">
        <span>Inicio</span>
      </button>
      <button type="button" className="v6-phonebar__mid" data-tour="publish" onClick={dirty ? onPublish : undefined}
        aria-disabled={!dirty || undefined} aria-live="polite">
        <span className="v6-phonebar__handle" data-no-i18n="">@{handle}</span>
        <span className="v6-phonebar__state" data-busy={busy || undefined}>
          <span className="v6-gem" aria-hidden />{STATUS[publishState]}
        </span>
      </button>
      <div className="v6-phonebar__right">
        <span className="v6-pair">
          <button type="button" className="v6-press" aria-label="Deshacer" aria-disabled={!canUndo || undefined} onClick={() => { if (canUndo) onUndo(); }}>
            <V6Icon name="undo" size={18} />
          </button>
          <button type="button" className="v6-press" aria-label="Rehacer" aria-disabled={!canRedo || undefined} onClick={() => { if (canRedo) onRedo(); }}>
            <V6Icon name="redo" size={18} />
          </button>
        </span>
        <button type="button" className="v6-btn v6-gel v6-press" onClick={onPreview} aria-label="Ver mi sala">
          <V6Icon name="eye" size={16} />Ver
        </button>
      </div>
    </header>
  );
}
