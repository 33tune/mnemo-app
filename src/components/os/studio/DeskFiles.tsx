"use client";
/**
 * MyLand OS — Etapa 3b: el panel «Mi card» de la compu (izquierda, 272 px). En Card y Muro es el explorador de
 * partes del celular (StudioFiles), con buscador (⌘K / Ctrl+K cuando no hay inspector abierto). En Sala lista los
 * objetos de la sala, del frente al fondo, con su candado; «Capas y orden» abre el panel de Capas completo
 * (arrastrar, subir, bajar, Fondo / Medio / Frente) y «Ajustes de la sala», el fondo y la música.
 */
import React from "react";
import type { ProfileCardData } from "@/types";
import type { ChipContext, ObjectId } from "@/lib/inspectorObjects";
import { EDITOR_UI_ATTR } from "@/lib/editorGuards";
import { StudioFiles } from "./StudioFiles";
import { DESK_FILES_W, DESK_FILES_GAP } from "./deskStudio";
import type { StudioScope } from "./studioLogic";

export interface DeskRoomRow { id: string; name: string; detail?: string; thumb?: string; locked?: boolean; layer: number }
const LAYER_NAME = ["Fondo", "Medio", "Frente"];

export function DeskFiles({ scope, card, ctx, active, onOpen, onSticker, onChange, room, top, bottom, floating, onClose, searchRef }: {
  scope: StudioScope;
  card?: ProfileCardData;
  ctx?: ChipContext;
  active: ObjectId | null;
  onOpen: (id: ObjectId) => void;
  onSticker: (id: string) => void;
  onChange: (patch: Partial<ProfileCardData>) => void;
  room: {
    rows: DeskRoomRow[];
    selected: ReadonlySet<string>;
    onSelect: (id: string, additive: boolean) => void;
    onToggleLock: (id: string) => void;
    onLayers: () => void;
    onSettings: () => void;
  };
  top: number;
  bottom: number;
  /** Pantalla angosta: el panel se abre encima del lienzo (desde el Dock) y tiene cerrar. */
  floating?: boolean;
  onClose?: () => void;
  searchRef?: React.Ref<HTMLInputElement>;
}) {
  const title = scope === "sala" ? "Mi sala" : scope === "muro" ? "Mi muro" : "Mi card";
  return (
    <aside {...{ [EDITOR_UI_ATTR]: "" }} data-export-skip="" className="ml ml-dfiles" aria-label={title} data-floating={floating || undefined}
      style={{ top, bottom, left: DESK_FILES_GAP, width: DESK_FILES_W }}>
      <header className="ml-dfiles__head">
        <h2 className="ml-dfiles__title">{title}</h2>
        {floating && onClose && (
          <button type="button" className="ml-dfiles__close" aria-label="Cerrar" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        )}
      </header>
      <div className="ml-dfiles__body">
        {scope !== "sala" && card && ctx ? (
          <StudioFiles card={card} ctx={ctx} onOpen={onOpen} onSticker={onSticker} onChange={onChange} active={active}
            only={scope === "muro" ? ["wall"] : ["card", "profile", "content"]} searchRef={searchRef} />
        ) : (
          <div className="ml-sfiles">
            <div className="ml-dfiles__actions">
              <button type="button" className="ml-dfiles__btn" onClick={room.onSettings}>Ajustes de la sala</button>
              <button type="button" className="ml-dfiles__btn" onClick={room.onLayers}>Capas y orden</button>
            </div>
            {room.rows.map((r, i) => {
              const sel = room.selected.has(r.id);
              const heading = i === 0 || room.rows[i - 1].layer !== r.layer;
              return (
                <React.Fragment key={r.id}>
                  {heading && <div className="ml-sfiles__folder">{LAYER_NAME[r.layer] ?? ""}</div>}
                  <div className="ml-sfiles__row" data-active={sel || undefined}>
                    <button type="button" className="ml-sfiles__open" aria-pressed={sel} onClick={e => room.onSelect(r.id, e.shiftKey || e.metaKey || e.ctrlKey)}>
                      <span className="ml-sfiles__thumb" aria-hidden style={r.thumb ? { backgroundImage: `url("${r.thumb}")` } : undefined} />
                      <span className="ml-sfiles__text">
                        <span className="ml-sfiles__name" data-no-i18n="">{r.name}</span>
                        {r.detail && <span className="ml-sfiles__sub" data-no-i18n="">{r.detail}</span>}
                      </span>
                    </button>
                    {r.locked !== undefined && (
                      <button type="button" className="ml-sfiles__eye" aria-pressed={r.locked} aria-label={r.locked ? `Desbloquear ${r.name}` : `Bloquear ${r.name}`}
                        onClick={() => room.onToggleLock(r.id)}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <rect x="5" y="11" width="14" height="10" rx="2" />
                          <path d={r.locked ? "M8 11V7a4 4 0 0 1 8 0v4" : "M8 11V7a4 4 0 0 1 7.5-2"} />
                        </svg>
                      </button>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
            {!room.rows.length && <p className="ml-sfiles__empty">Tu sala está vacía. Agrega un texto o una imagen desde el Dock.</p>}
          </div>
        )}
      </div>
    </aside>
  );
}
