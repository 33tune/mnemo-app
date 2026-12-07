/**
 * PURE module (layout.tsx, a server component, imports it): the inline <head> script that resolves the app's
 * claro / oscuro / auto (`myland.gfTheme`, lib/gfTheme.ts) into `<html data-gf-theme>` before paint. ES5.
 * Dark when nothing was chosen (v6, 2026-12-07).
 */
export const GF_THEME_KEY = "myland.gfTheme";
export const GF_THEME_ATTR = "data-gf-theme";
export const GF_THEME_BOOT = `try{var v=localStorage.getItem("${GF_THEME_KEY}");var d=v==="light"?false:v==="auto"?!!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches):true;document.documentElement.setAttribute("${GF_THEME_ATTR}",d?"dark":"light")}catch(e){document.documentElement.setAttribute("${GF_THEME_ATTR}","dark")}`;
