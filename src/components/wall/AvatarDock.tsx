"use client";
/**
 * Muro v2 (2026-11-26): your profile photo, round, at the bottom-left of every
 * page — a tap takes you home (your card). The little "+" bubble on it writes
 * on YOUR wall from anywhere (like Instagram's notes), with the same style bar
 * as the wall. A dot when something new happened on your wall.
 */
import React, { useState } from "react";
import { useMe, useUnreadActivity, useWall } from "@/hooks/useWall";
import NewPost from "@/components/post/NewPost";
import QuickPost from "@/components/post/QuickPost";
import type { WriterTo } from "@/components/post/usePostWriter";
import { Avatar, UI_FONT } from "./WallParts";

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
      {compose && <ComposeSheet meId={me.id} onClose={() => setCompose(false)} />}
    </>
  );
}

/** «Post» del Dock: the quick writer, on my wall. «Diseñar post» de Estudio Pro (`design`): every choice, open on the themes. */
export function ComposeSheet({ meId, onClose, design }: { meId: string; onClose: () => void; design?: boolean }) {
  const w = useWall(meId, false);
  const to = { attachFor: meId, onSent: "Publicado en tu muro", onClose, onSend: ((body, style, attach, title) => w.post(body, style, null, attach, title)) as WriterTo["onSend"] };
  return design ? <NewPost {...to} start={{ tab: "art" }} /> : <QuickPost {...to} sheet />;
}
