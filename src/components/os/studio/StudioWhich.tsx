"use client";
/**
 * MyLand OS — Etapa 3a: «¿Cuál de estos?». Mantener apretado sobre partes superpuestas lista todas las que están bajo
 * el dedo (miniatura + nombre + capa), de la de arriba a la de abajo. Elegir una la selecciona aunque esté tapada.
 */
import React, { useEffect, useRef } from "react";
import { Icon } from "@/ui";
import type { IconName } from "@/ui";
import { useEscLayer } from "@/ui/os/osLayers";

export interface WhichItem { key: string; label: string; sub: string; thumb?: string; icon?: IconName }

export function StudioWhich({ items, onPick, onClose }: { items: WhichItem[]; onPick: (it: WhichItem) => void; onClose: () => void }) {
  useEscLayer(true, () => { onClose(); return true; });
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  return (
    <>
      <div className="ml-quick-scrim" data-mnemo-ui="" onClick={onClose} aria-hidden />
      <div className="ml ml-swhich" data-mnemo-ui="" role="dialog" aria-modal="true" aria-label="¿Cuál de estos?">
        <div className="ml-swhich__title">¿Cuál de estos?</div>
        {items.map((it, i) => (
          <button key={it.key} ref={i === 0 ? first : undefined} type="button" className="ml-swhich__row" onClick={() => onPick(it)}>
            <span className="ml-sfiles__thumb" aria-hidden style={it.thumb ? { backgroundImage: `url("${it.thumb}")` } : undefined}>
              {!it.thumb && it.icon && <Icon name={it.icon} size={18} />}
            </span>
            <span className="ml-sfiles__text">
              <span className="ml-sfiles__name">{it.label}</span>
              <span className="ml-sfiles__sub">{it.sub}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
