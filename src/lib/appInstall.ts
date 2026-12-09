"use client";
/**
 * App instalable (2026-12-09). myLand se instala como app desde el navegador: en Android y en la compu (Chrome, Edge,
 * Samsung) con el aviso del navegador («beforeinstallprompt»); en el iPhone / iPad con Compartir › Agregar a inicio.
 * Abre en pantalla completa (manifest.ts, display standalone).
 */

export type Platform = "ios" | "ios-other" | "android" | "desktop";

interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

let deferred: InstallPrompt | null = null;
const subs = new Set<() => void>();
const ping = () => subs.forEach(f => f());

/** Llamar una vez por página (AppInstallBoot): registra el service worker y guarda el aviso de instalación. */
export function bootAppInstall() {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e as InstallPrompt; ping(); });
  window.addEventListener("appinstalled", () => { deferred = null; try { localStorage.setItem("ml_app_installed", "1"); } catch { /* */ } ping(); });
  if ("serviceWorker" in navigator && window.location.protocol === "https:") {
    const go = () => navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
  }
}

export function onInstallChange(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
export const canPromptInstall = () => !!deferred;

/** Abre el aviso del navegador. true si la persona aceptó. */
export async function promptInstall(): Promise<boolean> {
  const d = deferred;
  if (!d) return false;
  deferred = null; ping();
  await d.prompt();
  const r = await d.userChoice.catch(() => ({ outcome: "dismissed" as const }));
  return r.outcome === "accepted";
}

/** Ya abierta como app (desde el ícono). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || window.matchMedia?.("(display-mode: fullscreen)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function platformOf(ua = typeof navigator === "undefined" ? "" : navigator.userAgent, touchMac = false): Platform {
  const ios = /iPhone|iPad|iPod/i.test(ua) || (touchMac && /Macintosh/i.test(ua));
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|TikTok|Line\//i.test(ua) ? "ios-other" : "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}
export function currentPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  return platformOf(navigator.userAgent, navigator.maxTouchPoints > 1);
}

/** Dentro de Instagram / TikTok / Facebook: no se puede instalar ahí, hay que abrir el navegador. */
export const inAppBrowser = (ua = typeof navigator === "undefined" ? "" : navigator.userAgent) => /Instagram|FBAN|FBAV|TikTok|musical_ly|Line\//i.test(ua);

/** Versión de Safari (Version/18.2 → 18). iOS 26 deja fija la versión del sistema en el UA, pero Safari dice 26. */
export function safariMajor(ua = typeof navigator === "undefined" ? "" : navigator.userAgent): number | null {
  const m = ua.match(/Version\/(\d+)/);
  return m ? Number(m[1]) : null;
}
export const isMacUA = (ua = typeof navigator === "undefined" ? "" : navigator.userAgent) => /Macintosh/i.test(ua);
/** Navegador de la compu, para dar los pasos justos. */
export function desktopBrowser(ua = typeof navigator === "undefined" ? "" : navigator.userAgent): "safari" | "edge" | "chrome" | "firefox" | "other" {
  if (/Edg\//.test(ua)) return "edge";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrome\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return "safari";
  return "other";
}
