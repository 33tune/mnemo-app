"use client";
/**
 * Novedades (2026-11-28, segunda tanda — pedido del usuario: "avisa bien y con
 * imágenes"): posts con imágenes (fragmentos), el Feed con más gente (Nuevo /
 * En subida) y Explorar › Stickers. Three steps, each with a real capture of the
 * app (public/news/fragmentos/). Shown once per browser (NEWS_KEY) to everyone
 * who opens the editor. (Before: 2026-11-28 "Comparte fragmentos de tu alma";
 * 2026-11-26 Explorar & favoritos; 2026-11-06 Favoritos / Notas.)
 */
import React, { useEffect, useRef, useState } from "react";
import { ASSET } from "@/lib/siteAsset";

export const NEWS_KEY = "mnemo_news_2026_11_28b";

const LIMA = "#C6F432";
const STEPS: { img: string; tag: string; title: string; text: string }[] = [
  {
    img: (ASSET + "/news/fragmentos/1.webp"), tag: "POSTS CON IMÁGENES",
    title: "Ahora tus posts llevan imágenes",
    text: "Toca el botón de imagen al escribir y elige un sticker de tu card, una imagen de tu sala o algo que reposteaste. Sale grande en tu muro y en el Feed.",
  },
  {
    img: (ASSET + "/news/fragmentos/2.webp"), tag: "FEED",
    title: "Tu Feed, más vivo",
    text: "Además de tus favoritos, vas a ver posts nuevos de gente que todavía no conoces y los que están en subida. Todo lo que publiques tiene su oportunidad de llegar a más personas.",
  },
  {
    img: (ASSET + "/news/fragmentos/3.webp"), tag: "EXPLORAR",
    title: "Stickers en Explorar",
    text: "Una pestaña nueva con los stickers de toda la comunidad: para ti, nuevos, más reposteados y más vistos. Toca uno para verlo y repostéalo en tu card (mantén apretado para hacerlo al instante).",
  },
];

export default function NewsDialog({ onClose }: { onClose: () => void; onOpenFragments?: () => void }) {
  const [i, setI] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const last = i === STEPS.length - 1;
  const s = STEPS[i];
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowRight") setI(n => Math.min(STEPS.length - 1, n + 1));
      else if (e.key === "ArrowLeft") setI(n => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  // Swipe between steps (phones).
  const sx = useRef<number | null>(null);
  return (
    <div data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 2147482000, background: "rgba(6,6,10,.6)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)",
        display: "grid", placeItems: "center", padding: 16, fontFamily: "'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif", color: "#f5f3f7" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mnemo-news-title"
        onTouchStart={e => { sx.current = e.touches[0].clientX; }}
        onTouchEnd={e => { if (sx.current == null) return; const dx = e.changedTouches[0].clientX - sx.current; sx.current = null; if (dx < -40) setI(n => Math.min(STEPS.length - 1, n + 1)); else if (dx > 40) setI(n => Math.max(0, n - 1)); }}
        style={{ width: "min(420px, 100%)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", boxSizing: "border-box", borderRadius: 28,
          background: "rgba(22,22,26,.97)", border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 30px 80px rgba(0,0,0,.55)" }}>
        <div style={{ position: "relative", height: "min(46dvh, 380px)", overflow: "hidden", borderRadius: "28px 28px 0 0",
          background: "radial-gradient(120% 90% at 30% 0%, #2c3a10 0%, #16190f 55%, #111214 100%)", display: "grid", placeItems: "end center" }}>
          {STEPS.map((st, k) => (
            <img key={st.img} src={st.img} alt="" aria-hidden={k !== i} draggable={false}
              style={{ position: "absolute", bottom: -2, left: "50%", width: "min(78%, 300px)", borderRadius: "22px 22px 0 0", boxShadow: "0 20px 50px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.12)",
                transform: `translateX(calc(-50% + ${(k - i) * 110}%))`, opacity: k === i ? 1 : 0, transition: "transform .45s cubic-bezier(.2,.8,.2,1), opacity .3s" }} />
          ))}
        </div>
        <div style={{ padding: "20px 24px 22px" }}>
          <span style={{ display: "inline-block", font: "800 10.5px/1 system-ui, sans-serif", letterSpacing: ".1em", padding: "6px 10px", borderRadius: 999, background: LIMA, color: "#1b2400" }}>NUEVO · {s.tag}</span>
          <h2 id="mnemo-news-title" style={{ margin: "12px 0 6px", fontSize: 24, lineHeight: 1.15, letterSpacing: "-.4px" }}>{s.title}</h2>
          <p aria-live="polite" style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: "rgba(245,243,247,.74)", minHeight: 88 }}>{s.text}</p>
          <div role="tablist" aria-label="Novedades" style={{ display: "flex", justifyContent: "center", gap: 7, margin: "16px 0 14px" }}>
            {STEPS.map((st, k) => (
              <button key={st.img} type="button" role="tab" aria-selected={k === i} aria-label={st.title} onClick={() => setI(k)}
                style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, border: 0, padding: 0, cursor: "pointer", background: k === i ? LIMA : "rgba(255,255,255,.25)", transition: "width .25s" }} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {i > 0 && (
              <button type="button" onClick={() => setI(n => n - 1)}
                style={{ flex: "0 0 auto", height: 46, padding: "0 18px", border: "1px solid rgba(255,255,255,.16)", borderRadius: 999, background: "transparent", color: "#f5f3f7", font: "700 14.5px system-ui, sans-serif", cursor: "pointer" }}>
                Atrás
              </button>
            )}
            <button ref={btn} type="button" onClick={() => (last ? onClose() : setI(n => n + 1))}
              style={{ flex: 1, height: 46, border: 0, borderRadius: 999, background: LIMA, color: "#1b2400", font: "800 15px system-ui, sans-serif", cursor: "pointer",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 6px 18px rgba(198,244,50,.25)" }}>
              {last ? "¡Probarlo!" : "Siguiente"}
            </button>
          </div>
          {!last && (
            <button type="button" onClick={onClose}
              style={{ marginTop: 8, width: "100%", height: 34, border: 0, background: "transparent", color: "rgba(245,243,247,.55)", font: "600 13px system-ui, sans-serif", cursor: "pointer" }}>
              Saltar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
