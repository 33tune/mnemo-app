"use client";
import { useEffect, useRef } from "react";
import { isTypingTarget, matchShellShortcut, type ShellShortcut } from "./shellLogic";

/**
 * Atajos del shell en la compu (⌘E editor, ⇧⌘C copiar link, ⌥N escribir en el muro, ⌥1 Social, ⌥2 Avisos,
 * ⌥W cerrar los paneles). Mientras se escribe en un campo, solo valen los de ⌘ (⌘E / ⇧⌘C).
 */
export function useShellShortcuts(enabled: boolean, mac: boolean, run: (s: ShellShortcut) => void) {
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (!enabled) return;
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      const s = matchShellShortcut(e, mac);
      if (!s) return;
      if (isTypingTarget(document.activeElement) && s !== "editor" && s !== "copyLink") return;
      // ⇧⌘C con texto elegido en un campo = copiar ese texto: no lo pisamos.
      if (s === "copyLink" && isTypingTarget(document.activeElement)) return;
      e.preventDefault();
      runRef.current(s);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [enabled, mac]);
}
