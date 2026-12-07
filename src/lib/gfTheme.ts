"use client";
/**
 * Claro / oscuro of the app's panels (Grafito v2, 2026-11-28; v6 2026-12-07). Stored on this device
 * (`myland.gfTheme` = light | dark | auto), applied as `<html data-gf-theme="dark|light">` before paint
 * (layout.tsx). grafito.css and v6.css read it.
 *
 * v6 (2026-12-07): the theme lives in Tú › Tema (Claro / Oscuro / Auto) and is ONE for the app: choosing it also
 * sets the editor's theme (Lima claro / Lima oscuro). Dark when nothing was chosen.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { applyEditorTheme, writeEditorTheme, EDITOR_THEME_EVENT } from "./editorTheme";

export type GfTheme = "light" | "dark";
export type ThemePref = GfTheme | "auto";
import { GF_THEME_KEY as KEY, GF_THEME_ATTR as ATTR } from "./gfThemeBoot";
const EVENT = "myland:gftheme";

export function readThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "auto" ? v : "dark";
  } catch { return "dark"; }
}
const systemDark = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
const resolve = (p: ThemePref): GfTheme => (p === "auto" ? (systemDark() ? "dark" : "light") : p);

export function readGfTheme(): GfTheme { return resolve(readThemePref()); }
function apply(t: GfTheme) {
  if (typeof document !== "undefined") document.documentElement.setAttribute(ATTR, t);
}
function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { apply(readGfTheme()); cb(); } };
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onSystem = () => { if (readThemePref() === "auto") { apply(readGfTheme()); cb(); } };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, cb);
  mq?.addEventListener?.("change", onSystem);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(EVENT, cb); mq?.removeEventListener?.("change", onSystem); };
}
const snap = (): GfTheme => {
  const a = document.documentElement.getAttribute(ATTR);
  return a === "dark" || a === "light" ? a : readGfTheme();
};
const prefSnap = (): ThemePref => readThemePref();

function store(p: ThemePref) {
  try { localStorage.setItem(KEY, p); } catch { /* the attribute still applies */ }
  const t = resolve(p);
  apply(t);
  // One theme for the whole app: the editor follows (Lima claro / Lima oscuro).
  const ed = t === "dark" ? "limeDark" : "limeLight";
  writeEditorTheme(ed);
  applyEditorTheme(ed);
  window.dispatchEvent(new Event(EDITOR_THEME_EVENT));
  window.dispatchEvent(new Event(EVENT));
}

/** The resolved theme (light / dark) and a setter (an explicit choice). */
export function useGfTheme(): [GfTheme, (t: GfTheme) => void] {
  const theme = useSyncExternalStore(subscribe, snap, () => "dark" as GfTheme);
  useEffect(() => { apply(theme); }, [theme]);
  const set = useCallback((t: GfTheme) => store(t), []);
  return [theme, set];
}

/** Tú › Tema: the preference itself (Claro / Oscuro / Auto). */
export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const pref = useSyncExternalStore(subscribe, prefSnap, () => "dark" as ThemePref);
  const set = useCallback((p: ThemePref) => store(p), []);
  return [pref, set];
}

/** Ink / bubble-background pair for posts drawn on these panels. */
export const gfInk = (t: GfTheme) => (t === "dark" ? { ink: "#F3F4F5", bg: "#26282C" } : { ink: "#15171A", bg: "#ffffff" });
