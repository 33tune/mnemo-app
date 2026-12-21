"use client";
/**
 * Novedades de Pocket OS 2 (2026-12-21, pedido del usuario): once per browser, to the owner in their own room, a short
 * window that explains what changed (themes of the back, MyBoard with Reposts, stickers/images from MyBoard, widgets in
 * the room on the computer). It takes the place of the Pro ad that visit (the Discord invitation still goes first).
 */
import React, { useEffect, useRef } from "react";

export const UPDATE_NEWS_KEY = "mnemo_news_2026_12_21_pocket2";
export function updateNewsDue(): boolean { try { return !localStorage.getItem(UPDATE_NEWS_KEY); } catch { return false; } }
const markSeen = () => { try { localStorage.setItem(UPDATE_NEWS_KEY, "1"); } catch { /* blocked */ } };

const LIME = "#c6ff3a";

type Item = { icon: React.ReactNode; title: string; text: string; tag?: string };
const I = (d: React.ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const ICONS = {
  themes: I(<><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M9 7h6M9 11h2.5M13 11h2" /></>),
  board: I(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.6" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.6" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.6" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.6" /></>),
  sticker: I(<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />),
  widgets: I(<><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /><rect x="6" y="7" width="5" height="4" rx="1" /><rect x="13" y="7" width="5" height="7" rx="1" /></>),
  phone: I(<><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10.5 18.5h3" /></>),
};

export function updateNewsItems(phone: boolean): Item[] {
  return [
    { icon: ICONS.themes, title: "Tu dorso, a tu estilo", tag: "Premium",
      text: "El dorso de tu card ahora tiene temas: Dock, Mosaico, Kawaii, Grilla, Fotoblog y Aero. Pruébalos en Personalizar › Tema." },
    { icon: ICONS.board, title: "Fragmentos ahora es MyBoard",
      text: "Lo que reposteas se guarda solo en el álbum Reposts. Suscríbete a los boards que te gusten; crear boards es de Pro." },
    { icon: ICONS.sticker, title: "Stickers e imágenes desde MyBoard",
      text: "Al agregar un sticker o una imagen, elígela de tus boards, de Reposts o de los boards que sigues. También para tus posts." },
    phone
      ? { icon: ICONS.phone, title: "En el celular, todo en el dorso",
        text: "El reproductor, Note it y tus apps viven en el dorso de la card. Ordénalas en Personalizar › Widgets." }
      : { icon: ICONS.widgets, title: "Widgets en tu sala", tag: "Pro",
        text: "Pon tu Muro, MyBoard, Amigos, el MP3 o Note it en la sala de la compu. Agrándalos, achícalos y ordénalos en Capas." },
  ];
}

export default function UpdateNews({ phone, onClose, onOpenBack }: { phone: boolean; onClose: () => void; onOpenBack?: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => { markSeen(); onClose(); };
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const items = updateNewsItems(phone);
  return (
    <div data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      style={{ position: "fixed", inset: 0, zIndex: 2147482100, background: "rgba(6,6,10,.6)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)",
        display: "grid", placeItems: "center", padding: 16, fontFamily: "var(--gf-font, system-ui, sans-serif)", color: "#f5f3f7" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mnemo-update-title"
        style={{ width: "min(420px, 100%)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", boxSizing: "border-box", borderRadius: 28,
          background: "rgba(22,22,26,.97)", border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 30px 80px rgba(0,0,0,.55)" }}>
        <div style={{ padding: "24px 24px 6px" }}>
          <span style={{ display: "inline-block", font: "800 10.5px/1 var(--gf-font, system-ui)", letterSpacing: ".1em", padding: "6px 10px", borderRadius: 999, background: LIME, color: "#1b2400" }}>NOVEDADES</span>
          <h2 id="mnemo-update-title" style={{ margin: "12px 0 4px", fontSize: 24, lineHeight: 1.15, letterSpacing: "-.4px" }}>Lo nuevo en myLand</h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: "rgba(245,243,247,.66)" }}>Tu dorso cambió. Esto es lo que puedes hacer ahora.</p>
        </div>
        <ul style={{ listStyle: "none", margin: 0, padding: "14px 16px 4px", display: "flex", flexDirection: "column", gap: 8 }}>
          {items.map(it => (
            <li key={it.title} style={{ display: "flex", gap: 12, padding: phone ? "10px 11px" : "12px 12px", borderRadius: 18, background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.07)" }}>
              <span style={{ flex: "none", display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 12, background: "rgba(198,255,58,.14)", color: LIME }}>{it.icon}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 7, font: "700 14.5px/1.25 var(--gf-font, system-ui)" }}>
                  {it.title}
                  {it.tag && <span style={{ font: "800 9.5px/1 var(--gf-font, system-ui)", letterSpacing: ".06em", padding: "4px 7px", borderRadius: 999, border: `1px solid ${LIME}`, color: LIME }}>{it.tag.toUpperCase()}</span>}
                </span>
                <span style={{ display: "block", marginTop: 3, fontSize: phone ? 12.5 : 13, lineHeight: phone ? 1.4 : 1.45, color: "rgba(245,243,247,.7)" }}>{it.text}</span>
              </span>
            </li>
          ))}
        </ul>
        {/* The button stays in view on a short phone screen (the list scrolls under it). */}
        <div style={{ position: "sticky", bottom: 0, padding: "12px 24px calc(16px + env(safe-area-inset-bottom, 0px))", background: "linear-gradient(rgba(22,22,26,0), rgba(22,22,26,.97) 14px)" }}>
          <button ref={btn} type="button" onClick={() => { close(); onOpenBack?.(); }}
            style={{ width: "100%", height: 48, border: 0, borderRadius: 999, cursor: "pointer", background: LIME, color: "#1b2400", font: "800 15.5px var(--gf-font, system-ui)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.45), 0 8px 22px rgba(198,255,58,.22)" }}>
            {onOpenBack ? "Ver mi dorso" : "Entendido"}
          </button>
          {onOpenBack && (
            <button type="button" onClick={close}
              style={{ marginTop: 8, width: "100%", height: 36, border: 0, background: "transparent", color: "rgba(245,243,247,.55)", font: "600 13px var(--gf-font, system-ui)", cursor: "pointer" }}>
              Ahora no
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
