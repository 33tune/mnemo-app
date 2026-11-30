"use client";
/**
 * Presets while writing a post (Pro v2, 2026-11-30): one tap = the next post comes out with that design. It saves the
 * choice as the active look (the database stamps it into the post when it is published), so it is ready before Send.
 */
import React, { useState } from "react";
import { useMyPro, saveMyProPrefs, lookIsEmpty, type PostLook, type ProPrefs } from "@/lib/pro";
import { THEME_INFO, boxBgCss } from "./Look";

const THEME_SWATCH: Record<string, string> = {
  gothic: "#0d0b10", scene: "linear-gradient(135deg,#ff2fa6,#00e5ff)", win98: "#c0c0c0", kawaii: "#fff0f8",
  matrix: "#000", aero: "linear-gradient(#fdfefe,#bcdcff)", emo: "repeating-conic-gradient(#000 0 25%,#ff2d7a 0 50%) 0 0/8px 8px", angel: "linear-gradient(#fff,#eef1ff)",
};
function swatch(l: PostLook): string {
  if (l.frame) return boxBgCss(l.frame.bg);
  if (l.theme) return THEME_SWATCH[l.theme];
  const bg = l.card?.bg ?? l.box?.bg;
  if (bg?.kind === "gradient" && bg.color) return `linear-gradient(135deg, ${bg.color}, ${bg.to ?? bg.color})`;
  return bg?.color ?? "#2a2733";
}
const same = (a?: PostLook, b?: PostLook) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

export default function PresetRow({ ink, onBusy }: { ink: string; onBusy?: (busy: boolean) => void }) {
  const pro = useMyPro();
  const [busy, setBusy] = useState(false);
  if (!pro) return null;
  const prefs = pro.prefs;
  const presets = prefs.presets ?? [];
  const look = prefs.look;
  if (!presets.length && lookIsEmpty(look)) return null;
  const current = prefs.plain ? "none" : presets.find(p => same(p.look, look))?.id ?? "current";
  const apply = async (next: ProPrefs) => {
    setBusy(true); onBusy?.(true);
    await saveMyProPrefs(next);
    setBusy(false); onBusy?.(false);
  };
  const chip = (id: string, label: string, bg: string | null, onClick: () => void) => (
    <button key={id} type="button" role="radio" aria-checked={current === id} disabled={busy} onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 6, height: 32, padding: "0 10px 0 5px", borderRadius: 10, flex: "none", cursor: "pointer",
        border: "none", color: ink, font: "600 12.5px system-ui, sans-serif",
        background: current === id ? `color-mix(in srgb, #c6f432 30%, transparent)` : "rgba(127,127,127,.12)",
        boxShadow: current === id ? "inset 0 0 0 2px #9ccc20" : undefined }}>
      <span aria-hidden style={{ width: 22, height: 22, borderRadius: 6, background: bg ?? "transparent", boxShadow: "inset 0 0 0 1px rgba(127,127,127,.4)",
        display: "grid", placeItems: "center", fontSize: 12 }}>{bg ? "" : "∅"}</span>
      {label}
    </button>
  );
  return (
    <div role="radiogroup" aria-label="Diseño del post" style={{ display: "flex", gap: 6, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 2 }}>
      {chip("none", "Sin diseño", null, () => apply({ ...prefs, plain: true }))}
      {current === "current" && !lookIsEmpty(look) && chip("current", look?.theme ? THEME_INFO[look.theme].label : "Actual", swatch(look!), () => {})}
      {presets.map(p => chip(p.id, p.name, swatch(p.look), () => apply({ ...prefs, plain: undefined, look: p.look })))}
    </div>
  );
}
