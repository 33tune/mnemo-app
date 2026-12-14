"use client";
/**
 * MyLand OS — segmentado: una píldora blanca que se desliza sobre un riel de vidrio. De 2 a 4 opciones del mismo
 * ancho (con más, usar MlChips). Es el selector Feed · Explorar · Salas.
 *
 * Accesibilidad: role=tablist con tabs; foco itinerante (solo la elegida está en el Tab) y ← → / Inicio / Fin
 * cambian de opción. Si cada opción muestra un panel, `panelId(value)` conecta aria-controls.
 */
import React, { useId, useRef } from "react";
import { segmentedKeyTarget } from "./osLogic";

export type MlSegmentedOption<V extends string> = { value: V; label: React.ReactNode; "aria-label"?: string };

export type MlSegmentedProps<V extends string> = {
  options: readonly MlSegmentedOption<V>[];
  value: NoInfer<V>;
  onChange: (value: NoInfer<V>) => void;
  /** Nombre del grupo para lectores de pantalla (p. ej. "Vista de Social"). */
  "aria-label": string;
  panelId?: (value: V) => string;
  className?: string;
};

export function MlSegmented<V extends string>({ options, value, onChange, panelId, className, ...aria }: MlSegmentedProps<V>) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = options.length;
  // A value outside the options (Social › Avisos, opened from the bell) = no tab selected.
  const picked = options.findIndex(o => o.value === value);
  const current = Math.max(0, picked);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = segmentedKeyTarget(current, n, e.key);
    if (to === null) return;
    e.preventDefault();
    onChange(options[to].value);
    refs.current[to]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={aria["aria-label"]}
      className={["ml-seg", className].filter(Boolean).join(" ")}
      data-none={picked < 0 ? "" : undefined}
      style={{ "--ml-seg-i": current, "--ml-seg-n": n } as React.CSSProperties}
      onKeyDown={onKeyDown}
    >
      <span className="ml-seg__pill" aria-hidden="true" />
      {options.map((o, i) => {
        const on = i === picked;
        return (
          <button
            key={o.value}
            ref={el => { refs.current[i] = el; }}
            id={`${base}-${o.value}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={o["aria-label"]}
            aria-controls={panelId?.(o.value)}
            tabIndex={i === current ? 0 : -1}
            className="ml-seg__tab"
            onClick={() => { if (!on) onChange(o.value); }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
