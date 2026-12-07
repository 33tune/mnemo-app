"use client";
/**
 * myLand v6 (2026-12-07): Inicio on the phone — your room as visitors see it, with the notices bubble (top right,
 * opens Avisos) and, above the Dock, «Copiar link» and «Compartir».
 */
import React, { useState } from "react";
import { V6Icon } from "@/components/v6/icons";
import { DOCK_H } from "./Dock";

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* ignore */ }
    t.remove();
    return ok;
  }
}

export function PhoneHome({ handle, onShare, onNotices, unread }: { handle: string; onShare?: () => void; onNotices: () => void; unread: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await copyText(`https://www.myland.lol/${handle}`);
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <>
      <button type="button" data-mnemo-ui="" data-export-skip="" className="v6 v6-gel2 v6-press" onClick={onNotices}
        aria-label={unread ? `Avisos (${unread} nuevos)` : "Avisos"}
        style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 14px)", right: 14, zIndex: 2147481100, width: 44, height: 44, borderRadius: 22,
          display: "grid", placeItems: "center" }}>
        <V6Icon name="bell" size={20} />
        {unread > 0 && <span aria-hidden className="v6-badge" style={{ position: "absolute", top: -4, right: -4 }}>{unread > 9 ? "9+" : unread}</span>}
      </button>
      <div data-mnemo-ui="" data-export-skip="" className="v6" style={{ position: "fixed", left: 14, right: 14, zIndex: 2147481090,
        bottom: `calc(${DOCK_H + 10}px + env(safe-area-inset-bottom, 0px))`, display: "flex", gap: 8 }}>
        <button type="button" className="v6-btn v6-btn--lg v6-gel2 v6-press" onClick={copy} aria-live="polite" style={{ flex: 1 }}>
          <V6Icon name={copied ? "check" : "copy"} size={17} /> {copied ? "¡Copiado!" : "Copiar link"}
        </button>
        {onShare && (
          <button type="button" className="v6-btn v6-btn--lg v6-gel v6-press" onClick={onShare} style={{ flex: 1 }}>
            <V6Icon name="share" size={17} /> Compartir
          </button>
        )}
      </div>
    </>
  );
}
