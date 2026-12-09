"use client";
/**
 * MyLand OS — Etapa 3a: la ventana de una app del Estudio. Sale de abajo (vidrio), con pestañas en forma de carpeta,
 * dos alturas (baja / alta), «Ajustes finos» (todos los controles de la parte), «⤢» (la hoja completa de antes, con
 * el buscador de ajustes) y «Listo». El contenido lo pone quien la monta.
 */
import React, { useEffect, useRef } from "react";
import { useEscLayer } from "@/ui/os/osLayers";
import { STUDIO_ICON, type StudioIcon, type StudioTab } from "./studioLogic";

export function StudioWindow({ title, icon, tabs, tab, onTab, height, tall, onTall, fine, onFine, onAll, onClose, children }: {
  title: string;
  /** El ícono de la app en la barra de la ventana (como en el Dock). */
  icon?: StudioIcon;
  tabs: readonly StudioTab[];
  tab: string;
  onTab: (id: string) => void;
  height: number;
  tall: boolean;
  onTall: () => void;
  /** null = la pestaña no tiene herramientas rápidas (solo Ajustes finos). */
  fine: boolean | null;
  onFine: () => void;
  /** La hoja completa (todas las partes y el buscador). */
  onAll?: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEscLayer(true, () => { onClose(); return true; });
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab]);
  return (
    <section data-mnemo-editor="" data-export-skip="" className="ml ml-swin" aria-label={title} data-tall={tall || undefined}
      style={{ height: `calc(${height}px + env(safe-area-inset-bottom, 0px))` }}
      onMouseDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <div className="ml-swin__head">
        <button type="button" className="ml-swin__grab" aria-label={tall ? "Ventana más baja" : "Ventana más alta"} onClick={onTall}>
          <span aria-hidden />
        </button>
        {icon && (
          <span className="ml-swin__appicon" data-studio={icon} aria-hidden>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={STUDIO_ICON[icon]} /></svg>
          </span>
        )}
        <h2 className="ml-swin__title">{title}</h2>
        <div className="ml-swin__acts">
          {fine !== null && (
            <button type="button" className="ml-swin__act" aria-pressed={fine} onClick={onFine}>{fine ? "Rápido" : "Ajustes finos"}</button>
          )}
          {onAll && (
            <button type="button" className="ml-swin__icon" aria-label="Todos los ajustes" title="Todos los ajustes" onClick={onAll}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
            </button>
          )}
          <button type="button" className="ml-swin__done" onClick={onClose}>Listo</button>
        </div>
      </div>
      {tabs.length > 1 && (
        <div ref={tabsRef} className="ml-swin__tabs" role="tablist" aria-label={title}>
          {tabs.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} className="ml-swin__tab" onClick={() => onTab(t.id)}>{t.label}</button>
          ))}
        </div>
      )}
      <div className="ml-swin__body" role={tabs.length > 1 ? "tabpanel" : undefined}>{children}</div>
    </section>
  );
}
