"use client";
/**
 * Muro v2 (2026-11-26): your profile photo, round, at the bottom-left of every
 * page — a tap takes you home (your card). The little "+" bubble on it writes
 * on YOUR wall from anywhere (like Instagram's notes), with the same style bar
 * as the wall. A dot when something new happened on your wall.
 */
import React, { useEffect, useState } from "react";
import { useMe, useUnreadActivity, useWall } from "@/hooks/useWall";
import { Avatar, Composer, CloseIcon, UI_FONT } from "./WallParts";
import { useDragWindow } from "@/lib/useDragWindow";

const ACCENT = "#ff4d6d";

export interface AvatarDockProps {
  left?: number;
  bottom?: number;
  /** In the editor (already home): the photo turns your card to its wall instead. */
  onHome?: (unread: boolean) => void;
}

export default function AvatarDock(p: AvatarDockProps) {
  const me = useMe();
  const unread = useUnreadActivity(!!me);
  const [compose, setCompose] = useState(false);
  const left = (p.left ?? 0) + 16;
  const bottom = p.bottom ?? 16;
  const pos: React.CSSProperties = { position: "fixed", left, bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`, zIndex: 2147481000 };

  if (me === undefined) return null;
  if (me === null) {
    return (
      <a href="/" aria-label="myLand" data-export-skip="" data-mnemo-ui=""
        style={{ ...pos, width: 46, height: 46, borderRadius: 99, display: "grid", placeItems: "center", background: "rgba(14,14,18,0.6)",
          border: "1px solid rgba(255,255,255,0.18)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}>
        <img src="/logo.webp" alt="" width={26} height={26} style={{ display: "block", objectFit: "contain" }} />
      </a>
    );
  }
  const homeHref = unread > 0 ? "/dashboard?muro=1&tab=news" : "/dashboard";
  return (
    <>
      <div data-export-skip="" data-mnemo-ui="" style={{ ...pos, width: 46, height: 46 }} onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
        {p.onHome ? (
          <button type="button" onClick={() => p.onHome?.(unread > 0)} aria-label={`Tu muro${unread ? `, ${unread} nuevos` : ""}`} title={`@${me.handle}`}
            style={{ width: 46, height: 46, padding: 0, border: "none", borderRadius: 99, cursor: "pointer", background: "transparent", boxShadow: "0 0 0 2px rgba(255,255,255,.85), 0 8px 24px rgba(0,0,0,.35)" }}>
            <Avatar a={me} size={46} round />
          </button>
        ) : (
          <a href={homeHref} aria-label={`Ir a mi card${unread ? `, ${unread} nuevos` : ""}`} title={`@${me.handle}`}
            style={{ display: "block", width: 46, height: 46, borderRadius: 99, textDecoration: "none", boxShadow: "0 0 0 2px rgba(255,255,255,.85), 0 8px 24px rgba(0,0,0,.35)" }}>
            <Avatar a={me} size={46} round />
          </a>
        )}
        {unread > 0 && (
          <span aria-hidden style={{ position: "absolute", left: -2, top: -2, minWidth: 16, height: 16, padding: "0 4px", borderRadius: 99, boxSizing: "border-box",
            background: ACCENT, color: "#fff", font: `700 10px/16px ${UI_FONT}`, textAlign: "center", boxShadow: "0 0 0 2px #0f0e13" }}>{unread > 9 ? "9+" : unread}</span>
        )}
        <button type="button" onClick={() => setCompose(c => !c)} aria-label="Publicar en tu muro" aria-expanded={compose} title="Publicar"
          style={{ position: "absolute", right: -8, top: -8, width: 24, height: 24, borderRadius: 99, padding: 0, border: "2px solid #0f0e13", cursor: "pointer",
            display: "grid", placeItems: "center", background: "#fff", color: "#111", boxShadow: "0 4px 12px rgba(0,0,0,.35)" }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </div>
      {compose && <ComposeSheet meId={me.id} left={left} bottom={bottom + 58} onClose={() => setCompose(false)} />}
    </>
  );
}

export function ComposeSheet({ meId, left, bottom, onClose, design }: { meId: string; left: number; bottom: number; onClose: () => void; design?: boolean }) {
  const w = useWall(meId, false);
  const [done, setDone] = useState(false);
  // MyLand OS (2026-12-09): una ventana como las demás (vidrio, título con brillo, interior opaco) que se arrastra
  // desde el título en la compu.
  const [wide, setWide] = useState(false);
  useEffect(() => { setWide(window.matchMedia("(min-width: 700px) and (hover: hover)").matches); }, []);
  const drag = useDragWindow(wide);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} role="dialog" aria-label="Publicar en tu muro" data-mnemo-ui="" data-export-skip=""
      className="gf-win ml-glasswin ml-composewin"
      onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      style={{ position: "fixed", left: wide ? "calc(50% - 190px)" : Math.max(8, left - 8), bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`, zIndex: 2147481600,
        width: "min(380px, calc(100vw - 16px))", borderRadius: 14, display: "flex", flexDirection: "column", color: "#f4f2f7", font: `500 14px ${UI_FONT}`, ...drag.style }}>
      <div className="gf-head" {...drag.headProps}>
        <h2 className="gf-title">Post</h2>
        <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar" title="Cerrar"><CloseIcon size={13} /></button>
      </div>
      <div style={{ padding: 12 }}>
        {done ? (
          <p role="status" style={{ margin: "8px 4px 6px", textAlign: "center", color: "#f4f2f7" }}>Publicado en tu muro</p>
        ) : (
          <Composer piece ink="#f4f2f7" accent={ACCENT} wallBg="#1A191E" placeholder="¿Qué cuentas?" autoFocus startDesign={design} attachFor={meId}
            onSend={async (body, style, attach) => {
              const e = await w.post(body, style, null, attach ?? null);
              if (!e) { setDone(true); window.setTimeout(onClose, 1100); }
              return e;
            }} />
        )}
      </div>
    </section>
  );
}
