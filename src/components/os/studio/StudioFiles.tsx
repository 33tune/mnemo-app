"use client";
/**
 * MyLand OS — Etapa 3a: «Mi card», el explorador. Cada parte de la card es un archivo con su miniatura, en carpetas
 * (Tarjeta, Perfil, Contenido), con buscador. Tocar una fila abre esa parte aunque esté tapada u oculta.
 * El ojo (ocultar) aparece solo donde la card ya tiene ese campo: Visitas (`showViews`), el Muro
 * (`commentsBox.hidden`) y cada sticker (`hidden`). Ocultar cualquier otra parte necesitaría un campo nuevo.
 */
import React, { useMemo, useState } from "react";
import type { CardSticker, ProfileCardData } from "@/types";
import { Icon } from "@/ui";
import { INSPECTOR_OBJECTS, PART_GROUPS, chipLabel, type ChipContext, type ObjectId, type PartGroupId } from "@/lib/inspectorObjects";
import { partIcon } from "@/components/canvas/ObjectList";

/** Las partes que ya se pueden ocultar, y cómo. */
export function hidePartPatch(id: ObjectId, card: ProfileCardData): { hidden: boolean; patch: Partial<ProfileCardData> } | null {
  if (id === "views") return { hidden: !card.showViews, patch: { showViews: !card.showViews } };
  // The wall's button row hides the whole wall (commentsBox.hidden), as the Muro row did (2026-12-14).
  if (id === "wallButton") {
    const hidden = !!card.commentsBox?.hidden;
    return { hidden, patch: { commentsBox: { ...(card.commentsBox ?? {}), hidden: !hidden } as ProfileCardData["commentsBox"] } };
  }
  return null;
}

function Eye({ hidden, label, onToggle }: { hidden: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" className="ml-sfiles__eye" aria-pressed={hidden} aria-label={hidden ? `Mostrar ${label}` : `Ocultar ${label}`}
      onClick={e => { e.stopPropagation(); onToggle(); }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
        {hidden && <path d="M3 3l18 18" />}
      </svg>
    </button>
  );
}

export function StudioFiles({ card, ctx, onOpen, onSticker, onChange, only, active, searchRef }: {
  card: ProfileCardData;
  /** Etapa 3b (compu): solo estas carpetas (Card = Tarjeta, Perfil, Contenido; Muro = Muro). */
  only?: readonly PartGroupId[];
  /** La parte abierta (se marca). */
  active?: ObjectId | null;
  /** ⌘K / Ctrl+K enfoca el buscador. */
  searchRef?: React.Ref<HTMLInputElement>;
  ctx: ChipContext;
  onOpen: (id: ObjectId) => void;
  onSticker: (id: string) => void;
  onChange: (patch: Partial<ProfileCardData>) => void;
}) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const groups = useMemo(() => PART_GROUPS.filter(g => !only || only.includes(g.id)).map(g => ({
    ...g,
    rows: g.parts.map(id => {
      const o = INSPECTOR_OBJECTS.find(x => x.id === id)!;
      const chip = o.chip(ctx);
      return { id, name: o.caption, short: chipLabel(o), chip };
    }).filter(r => !query || r.name.toLowerCase().includes(query) || (!r.chip.placeholder && r.chip.text.toLowerCase().includes(query))),
  })).filter(g => g.rows.length), [ctx, query, only]);
  const stickers: CardSticker[] = [...(card.stickers ?? [])].reverse();
  const setSticker = (id: string, p: Partial<CardSticker>) => onChange({ stickers: (card.stickers ?? []).map(s => (s.id === id ? { ...s, ...p } : s)) });

  return (
    <div className="ml-sfiles">
      <label className="ml-sfiles__search">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input ref={searchRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar una parte" aria-label="Buscar una parte" />
      </label>
      {groups.map(g => (
        <div key={g.id} className="ml-sfiles__group" role="group" aria-label={g.label}>
          <div className="ml-sfiles__folder">{g.label}<span data-no-i18n=""> · {g.rows.length}</span></div>
          {g.rows.map(r => {
            const hide = hidePartPatch(r.id, card);
            const sub = r.chip.placeholder ? "Vacío" : r.chip.spoken || r.chip.text;
            return (
              <React.Fragment key={r.id}>
                <div className="ml-sfiles__row" data-hidden={hide?.hidden || undefined} data-active={active === r.id || undefined}>
                  <button type="button" className="ml-sfiles__open" aria-current={active === r.id ? "true" : undefined} onClick={() => onOpen(r.id)}>
                    <span className="ml-sfiles__thumb" aria-hidden
                      style={r.chip.thumb ? { backgroundImage: `url("${r.chip.thumb}")` } : r.chip.swatch ? { background: [r.chip.swatch.gradient, r.chip.swatch.image && `url("${r.chip.swatch.image}") center / cover`, r.chip.swatch.color].filter(Boolean).join(", ") } : undefined}>
                      {!r.chip.thumb && !r.chip.swatch && <Icon name={partIcon(r.id)} size={18} />}
                    </span>
                    <span className="ml-sfiles__text">
                      <span className="ml-sfiles__name">{r.name}</span>
                      <span className="ml-sfiles__sub" data-no-i18n={r.chip.placeholder ? undefined : ""}>{sub}</span>
                    </span>
                  </button>
                  {hide && <Eye hidden={hide.hidden} label={r.name} onToggle={() => onChange(hide.patch)} />}
                </div>
                {r.id === "stickers" && stickers.map((s, i) => (
                  <div key={s.id} className="ml-sfiles__row" data-sub="" data-hidden={s.hidden || undefined}>
                    <button type="button" className="ml-sfiles__open" onClick={() => onSticker(s.id)}>
                      <span className="ml-sfiles__thumb" data-sticker="" aria-hidden style={{ backgroundImage: `url("${s.src}")` }} />
                      <span className="ml-sfiles__text">
                        <span className="ml-sfiles__name">Sticker {stickers.length - i}</span>
                        <span className="ml-sfiles__sub">{s.front ? (s.over ? "Encima de todo" : "Delante") : "Detrás"}</span>
                      </span>
                    </button>
                    <Eye hidden={!!s.hidden} label={`sticker ${stickers.length - i}`} onToggle={() => setSticker(s.id, { hidden: !s.hidden })} />
                  </div>
                ))}
              </React.Fragment>
            );
          })}
        </div>
      ))}
      {!groups.length && <p className="ml-sfiles__empty">No hay ninguna parte con ese nombre.</p>}
    </div>
  );
}
