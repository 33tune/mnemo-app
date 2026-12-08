"use client";
/**
 * MyLand OS (Etapa 2, 2026-12-08): the per-panel claro / oscuro buttons (GfThemeButton) are gone — one switch for
 * the whole app in Vos › Ajustes › Apariencia (and Ver › Modo oscuro / claro on a computer); the panels follow it
 * (lib/gfTheme.ts). Only the shared close glyph stays here.
 */
export const CloseGlyph = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
);
