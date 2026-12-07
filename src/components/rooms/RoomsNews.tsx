"use client";
/**
 * Novedades: Salas de chat (2026-12-01, pedido del usuario). Once per browser, for everyone who opens their room (it
 * takes the place of the Pro ad that visit). Three steps drawn with the real room components (no screenshots).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { openCreateRoom, type LiveRoom } from "@/lib/chatRooms";
import { MsgBlinkies, RAv, RI, RIco, roomLook, ROOM_TEMPLATES, SalaCard } from "./RoomBits";
import type { Blinkie } from "@/lib/proCore";

export const ROOMS_NEWS_KEY = "mnemo_news_2026_12_01_salas";
export function roomsNewsDue(): boolean { try { return !localStorage.getItem(ROOMS_NEWS_KEY); } catch { return false; } }
const markSeen = () => { try { localStorage.setItem(ROOMS_NEWS_KEY, "1"); } catch { /* blocked */ } };

const tpl = (name: string) => { const { name: _n, ...st } = ROOM_TEMPLATES.find(t => t.name === name) ?? ROOM_TEMPLATES[0]; return st; };
const BLINK: Blinkie = { id: "n1", kind: "blinkie", text: "salas 4ever", font: "pixel", ink: "#ffffff", bg: { kind: "gradient", a: "#ff5fd2", b: "#8a7bff" }, border: { style: "solid", color: "#000000" }, anim: "sparkle" };

function Chat({ name, rules, lines }: { name: string; rules?: string; lines: [string, string, boolean?][] }) {
  const lk = roomLook(tpl(name));
  return (
    <div className={`cr-card ${lk.cls}`} style={{ ...lk.vars, width: "min(300px, 86%)", pointerEvents: "none", display: "flex", flexDirection: "column" }} aria-hidden>
      <div className="cr-bar"><span className="cr-ico"><RIco d={RI.chat} s={11} /></span><b>¿Qué canción te devuelve a 2009?</b></div>
      {rules && <div className="cr-pinned" style={{ padding: "6px 10px", fontSize: 12 }}><span className="cr-pinned__i" /><div style={{ minWidth: 0 }}><b>Fijado</b><p>{rules}</p></div></div>}
      <div className="cr-msgs" style={{ padding: "8px 10px", gap: 6 }}>
        {lines.map(([h, t, blink], i) => (
          <div key={i} className="cr-m" style={{ padding: 0 }}><RAv id={h} handle={h} size={20} />
            <div className="cr-m__t"><b style={{ color: i % 2 ? "var(--cr-ac)" : "#c2186b", fontSize: 12 }}>{h}</b><p style={{ fontSize: 12.5 }}>{t}</p>{blink && <MsgBlinkies items={[BLINK]} />}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function RoomsNews({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => { markSeen(); onClose(); };
  const room: LiveRoom = useMemo(() => ({
    id: "news", owner: "news-owner", handle: "luna", topic: "¿Qué canción te devuelve a 2009?", private: false, max_members: 20, seated: 12,
    created_at: new Date(Date.now() - 18 * 60_000).toISOString(), ends_at: new Date(Date.now() + 42 * 60_000).toISOString(), my_state: null, faces: [], tier: "pro", style: tpl("Messenger 2005"),
  }), []);
  const STEPS: { tag: string; title: string; text: string; art: React.ReactNode }[] = [
    {
      tag: "SALAS DE CHAT", title: "Llegaron las salas de chat",
      text: "Abre una sala con un tema y la gente se une a hablar en vivo. Duran 30 min, 1 h o 3 h, y cuando terminan todos los mensajes se borran.",
      art: <SalaCard room={room} style={{ width: "min(300px, 86%)", pointerEvents: "none" }} />,
    },
    {
      tag: "TU ESTILO", title: "Hazla tuya",
      text: "Elige un estilo listo o crea el tuyo: colores, fondo, letra, burbujas. Fija las reglas arriba del chat, y si eres Pro pon tus blinkies en los mensajes.",
      art: <Chat name="Bubblegum" rules="Una canción por mensaje. Buena onda." lines={[["luna", "boulevard of broken dreams"], ["rawr", "misery business!!", true]]} />,
    },
    {
      tag: "ÁBRELA", title: "Abre la tuya",
      text: "Tienes 3 salas gratis para probar. Con Pro abres todas las que quieras, de hasta 3 horas. Las encuentras en Explorar › Salas y en el Feed.",
      art: <Chat name="Noche estrellada" lines={[["vale", "quién se suma??"], ["ziggy", "yo!! ya entré"], ["kiwi", "holaa"]]} />,
    },
  ];
  const last = i === STEPS.length - 1;
  const s = STEPS[i];
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "ArrowRight") setI(n => Math.min(STEPS.length - 1, n + 1));
      else if (e.key === "ArrowLeft") setI(n => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const sx = useRef<number | null>(null);
  return (
    <div data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      style={{ position: "fixed", inset: 0, zIndex: 2147482000, background: "rgba(6,6,10,.6)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)",
        display: "grid", placeItems: "center", padding: 16, fontFamily: "var(--gf-font)", color: "#f5f3f7" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="mnemo-rooms-news-title"
        onTouchStart={e => { sx.current = e.touches[0].clientX; }}
        onTouchEnd={e => { if (sx.current == null) return; const dx = e.changedTouches[0].clientX - sx.current; sx.current = null; if (dx < -40) setI(n => Math.min(STEPS.length - 1, n + 1)); else if (dx > 40) setI(n => Math.max(0, n - 1)); }}
        style={{ width: "min(420px, 100%)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", boxSizing: "border-box", borderRadius: 28,
          background: "rgba(22,22,26,.97)", border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 30px 80px rgba(0,0,0,.55)" }}>
        <div style={{ position: "relative", height: "min(40dvh, 300px)", overflow: "hidden", borderRadius: "28px 28px 0 0",
          background: "radial-gradient(120% 90% at 30% 0%, #1d3a5c 0%, #121a2a 55%, #0e1016 100%)" }}>
          {STEPS.map((st, k) => (
            <div key={st.tag} aria-hidden={k !== i} style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center",
              transform: `translateX(${(k - i) * 105}%)`, opacity: k === i ? 1 : 0, transition: "transform .45s cubic-bezier(.2,.8,.2,1), opacity .3s" }}>{st.art}</div>
          ))}
        </div>
        <div style={{ padding: "20px 24px 22px" }}>
          <span style={{ display: "inline-block", font: "800 10.5px/1 var(--gf-font)", letterSpacing: ".1em", padding: "6px 10px", borderRadius: 999, background: "linear-gradient(180deg,#FF8FC4,#E2367F)", color: "#fff", boxShadow: "0 0 0 1.5px #fff" }}>NUEVO · {s.tag}</span>
          <h2 id="mnemo-rooms-news-title" style={{ margin: "12px 0 6px", fontSize: 24, lineHeight: 1.15, letterSpacing: "-.4px" }}>{s.title}</h2>
          <p aria-live="polite" style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: "rgba(245,243,247,.74)", minHeight: 88 }}>{s.text}</p>
          <div role="tablist" aria-label="Novedades" style={{ display: "flex", justifyContent: "center", gap: 7, margin: "16px 0 14px" }}>
            {STEPS.map((st, k) => (
              <button key={st.tag} type="button" role="tab" aria-selected={k === i} aria-label={st.title} onClick={() => setI(k)}
                style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, border: 0, padding: 0, cursor: "pointer", background: k === i ? "#4AA8F5" : "rgba(255,255,255,.25)", transition: "width .25s" }} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {i > 0 && (
              <button type="button" onClick={() => setI(n => n - 1)}
                style={{ flex: "0 0 auto", height: 46, padding: "0 18px", border: "1px solid rgba(255,255,255,.16)", borderRadius: 999, background: "transparent", color: "#f5f3f7", font: "700 14.5px var(--gf-font)", cursor: "pointer" }}>
                Atrás
              </button>
            )}
            <button ref={btn} type="button" onClick={() => { if (!last) { setI(n => n + 1); return; } close(); window.setTimeout(openCreateRoom, 60); }}
              style={{ flex: 1, height: 50, border: 0, borderRadius: 12, background: "var(--v6-gel)", color: "#fff", textShadow: "var(--v6-gel-text)", font: "700 15px var(--v6-font)", cursor: "pointer",
                boxShadow: "var(--v6-gel-edge)" }}>
              {last ? "Abrir una sala" : "Siguiente"}
            </button>
          </div>
          <button type="button" onClick={close}
            style={{ marginTop: 8, width: "100%", height: 34, border: 0, background: "transparent", color: "rgba(245,243,247,.55)", font: "600 13px var(--gf-font)", cursor: "pointer" }}>
            {last ? "Ahora no" : "Saltar"}
          </button>
        </div>
      </div>
    </div>
  );
}
