"use client";
/**
 * Claro / oscuro of the social panels (Feed, Explorar, the resource viewer, the floating buttons) — "Grafito" v2
 * (2026-11-28), applied as `<html data-gf-theme="dark"|"light">`; grafito.css reads it.
 *
 * MyLand OS (Etapa 2, 2026-12-08): ONE switch for the whole app (Vos › Ajustes › Apariencia). The panels follow
 * the editor theme (`myland.editorTheme`, useEditorTheme): light / limeLight / og = claro, the rest = oscuro.
 * The old per-panel key (`myland.gfTheme`) and its buttons are gone; setting the panels' theme sets the app's.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  EDITOR_THEME_ATTR, EDITOR_THEME_EVENT, EDITOR_THEME_KEY, applyEditorTheme, readEditorTheme, writeEditorTheme, type EditorTheme,
} from "./editorTheme";

export type GfTheme = "light" | "dark";
const ATTR = "data-gf-theme";

/** The panels' theme for an editor theme. */
export function gfFromEditor(t: EditorTheme | string | null | undefined): GfTheme {
  return t === "light" || t === "limeLight" || t === "og" ? "light" : "dark";
}
/** The editor theme a panels' choice sets (the Lima pair, the app's default family). */
export function editorFromGf(t: GfTheme): EditorTheme {
  return t === "light" ? "limeLight" : "limeDark";
}

export function readGfTheme(): GfTheme {
  if (typeof document !== "undefined") {
    const a = document.documentElement.getAttribute(EDITOR_THEME_ATTR);
    if (a) return gfFromEditor(a);
  }
  return gfFromEditor(readEditorTheme());
}
function apply(t: GfTheme) {
  if (typeof document !== "undefined") document.documentElement.setAttribute(ATTR, t);
}
function subscribe(cb: () => void) {
  const sync = () => { apply(readGfTheme()); cb(); };
  const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === EDITOR_THEME_KEY) sync(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EDITOR_THEME_EVENT, sync);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(EDITOR_THEME_EVENT, sync); };
}
const snap = (): GfTheme => readGfTheme();

export function useGfTheme(): [GfTheme, (t: GfTheme) => void] {
  const theme = useSyncExternalStore(subscribe, snap, () => "dark" as GfTheme);
  useEffect(() => { apply(theme); }, [theme]);
  const set = useCallback((t: GfTheme) => {
    const e = editorFromGf(t);
    writeEditorTheme(e);
    applyEditorTheme(e);
    apply(t);
    window.dispatchEvent(new Event(EDITOR_THEME_EVENT));
  }, []);
  return [theme, set];
}

/** Ink / bubble-background pair for posts drawn on these panels. */
export const gfInk = (t: GfTheme) => (t === "dark" ? { ink: "#F3F4F5", bg: "#26282C" } : { ink: "#15171A", bg: "#ffffff" });
