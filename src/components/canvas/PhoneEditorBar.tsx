"use client";
import type { PublishState } from "@/types";
import { T, Icon } from "@/ui";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";

const PUBLISH_LABEL: Record<PublishState, string> = {
  idle: "En vivo", pending: "Guardando…", publishing: "Guardando…", success: "En vivo",
};

/**
 * Editor de celular (2026-11-23): the top bar — one glass strip with
 * ‹ Inicio, Deshacer, Rehacer, Ver mi sala, Fondo de la sala and Publicar. 44px targets; respects the notch.
 * MyLand OS (Etapa 2): the old "Más" menu's other items live in the Dock's places (see the button's comment);
 * their props stay optional so callers don't break.
 */
export default function PhoneEditorBar({
  handle, canUndo, canRedo, onUndo, onRedo, publishState, onPublish, onRoom, roomOpen, onPreview, onBack,
}: {
  /** Back to Inicio (2026-11-26): the editor always has a way out. */
  onBack?: () => void;
  handle: string;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  publishState: PublishState;
  onPublish: () => void;
  onShare?: () => void;
  onRoom: () => void;
  roomOpen: boolean;
  onLogout?: () => Promise<void>;
  /** Muro: opens "tu celular" (Feed, Mi muro, Avisos); a dot when there are new notices. */
  onComments?: () => void;
  unreadComments?: boolean;
  /** Inicio (2026-11-26): the room as visitors see it — the phone's Inicio tab. */
  onPreview: () => void;
  /** Explorar (2026-11-26): the Explorar tab (search + favorites + community). */
  onSearch?: () => void;
  /** Kept for callers; Explorar now holds the favorites. */
  onFavorites?: () => void;
}) {
  const dirty = publishState === "pending";

  return (
    <header {...{ [EDITOR_UI_ATTR]: "" }} className="mn-phonebar" style={{ fontFamily: T.uiFont.sans }}>
      <div className="mn-phonebar__brand">
        {onBack && (
          <button type="button" className="mn-gbtn" aria-label="Volver a Inicio" onClick={onBack} style={{ width: 40, height: 44, marginRight: -6 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
          </button>
        )}
        <img src="/logo.webp" alt="" width={28} height={28} draggable={false} />
        <span className="mn-phonebar__handle">@{handle}</span>
        <span className="mn-capsule__status" data-dirty={dirty || undefined} aria-hidden="true" />
      </div>
      <div className="mn-phonebar__actions">
        <button type="button" className="mn-gbtn" aria-label="Deshacer" aria-disabled={!canUndo || undefined}
          onClick={() => { if (canUndo) onUndo(); }}>
          <Icon name="undo" size={18} />
        </button>
        <button type="button" className="mn-gbtn" aria-label="Rehacer" aria-disabled={!canRedo || undefined}
          onClick={() => { if (canRedo) onRedo(); }}>
          <Icon name="redo" size={18} />
        </button>
        <button type="button" className="mn-gbtn" aria-label="Listo: ver mi sala" title="Ver mi sala" onClick={onPreview}>
          <Icon name="eye" size={18} />
        </button>
        {/* MyLand OS (Etapa 2): "Más" kept only Fondo de la sala — Explorar moved to Social, Ver mi perfil / Compartir
            to Inicio and Vos, Tu celular to Social's bell and Vos › Avisos, claro/oscuro, idioma and Salir to Vos. */}
        <button type="button" className="mn-gbtn" aria-label="Fondo de la sala" title="Fondo de la sala" aria-pressed={roomOpen} onClick={onRoom}>
          <Icon name="room" size={18} />
        </button>
        <button type="button" className="mn-pill mn-pill--live" data-state={publishState} data-tour="publish"
          onClick={dirty ? onPublish : undefined} aria-disabled={!dirty || undefined} aria-live="polite">
          {publishState === "success" && <Icon name="check" size={15} />}
          {PUBLISH_LABEL[publishState]}
        </button>
      </div>
    </header>
  );
}
