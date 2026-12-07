"use client";
/**
 * Posts con fragmento (2026-11-28, aprobado por el usuario con la maqueta).
 * Nothing is uploaded: a post names a resource that already exists — a sticker
 * of my card, a public image of my room, or something I reposted.
 *   - AttachPicker: the sheet with the three tabs (Mi card · Mi sala · Reposteados);
 *   - AttachView: the fragment shown big inside a post (transparent background,
 *     no frame — decided by the user), tap = the resource viewer.
 */
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { resourcesOf } from "@/lib/resources";
import { animThumbUrl } from "@/lib/thumbImages";
import type { PostAttach } from "@/lib/wall";
import type { CanvasImage, CardSticker } from "@/types";

export interface AttachChoice { ownerId: string; key: string; src: string; kind: "sticker" | "image"; ownerHandle?: string }
export type Tab = "card" | "room" | "reposts";

/** A picture of ours at about the size it is shown (keeps GIF / WebP animation). */
export const fragSrc = (src: string, px: number) => (/\/storage\/v1\/object\/public\//.test(src) ? animThumbUrl(src, px) : src);

async function loadMine(viewer: string): Promise<{ card: AttachChoice[]; room: AttachChoice[]; reposts: AttachChoice[] }> {
  const sb = createClient();
  const [{ data: row }, { data: rp }] = await Promise.all([
    sb.from("canvases").select("data").eq("user_id", viewer).eq("type", "space").maybeSingle(),
    sb.rpc("reposts_of", { p_user: viewer, p_before: null, p_limit: 60 }),
  ]);
  const d = (row?.data ?? {}) as { published?: Record<string, unknown> } & Record<string, unknown>;
  const st = (d.published ?? d) as { profiles?: { stickers?: CardSticker[] }[]; images?: CanvasImage[] };
  const all = resourcesOf(st.profiles?.[0]?.stickers, st.images);
  const mine = (r: (typeof all)[number]): AttachChoice => ({ ownerId: viewer, key: r.key, src: r.src, kind: r.kind });
  const reposts = ((rp ?? []) as { owner_id: string; rkey: string; src: string }[])
    .filter(r => r.owner_id !== viewer && /^(st|im):/.test(r.rkey))
    .map(r => ({ ownerId: r.owner_id, key: r.rkey, src: r.src, kind: r.rkey.startsWith("st:") ? "sticker" as const : "image" as const }));
  return { card: all.filter(r => r.kind === "sticker").map(mine), room: all.filter(r => r.kind === "image").map(mine), reposts };
}

export function AttachPicker({ viewer, onPick, onClose, initial = "card" }: { viewer: string; onPick: (a: AttachChoice) => void; onClose: () => void; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  const [data, setData] = useState<Awaited<ReturnType<typeof loadMine>> | null>(null);
  useEffect(() => { let on = true; loadMine(viewer).then(d => { if (on) setData(d); }).catch(() => on && setData({ card: [], room: [], reposts: [] })); return () => { on = false; }; }, [viewer]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  const list = data ? data[tab] : null;
  const empty = { card: "Todavía no tienes stickers en tu card.", room: "Todavía no tienes imágenes en tu sala.", reposts: "Todavía no reposteaste nada." }[tab];
  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-mnemo-ui="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 2147483100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(10,12,16,.38)" }}
      onClick={onClose}>
      <section role="dialog" aria-label="Adjuntar un fragmento" className="gf-win" onClick={e => e.stopPropagation()}
        style={{ width: "min(560px, 100vw)", maxHeight: "min(78vh, 620px)", display: "flex", flexDirection: "column", borderRadius: "26px 26px 0 0", padding: "10px 14px calc(14px + env(safe-area-inset-bottom, 0px))", boxSizing: "border-box" }}>
        <div aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: "var(--gf-hair)", margin: "0 auto 10px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <h2 className="gf-title gf-title--sm" style={{ flex: 1, margin: 0 }}>Adjuntar un fragmento</h2>
          <button type="button" className="gf-btn gf-btn--round" aria-label="Cerrar" onClick={onClose}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div role="tablist" aria-label="De dónde" className="gf-seg" style={{ marginBottom: 12 }}>
          {([["card", "Mi card"], ["room", "Mi sala"], ["reposts", "Reposteados"]] as [Tab, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={{ flex: 1, height: 32, font: "600 13px var(--gf-font)" }}>{l}</button>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", minHeight: 180 }}>
          {!list && <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>{[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="gf-skel" style={{ aspectRatio: "1", borderRadius: 12 }} />)}</div>}
          {list && !list.length && <p style={{ color: "var(--gf-ink2)", textAlign: "center", padding: "40px 12px", margin: 0 }}>{empty}</p>}
          {list && !!list.length && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {list.map(a => (
                <button key={`${a.ownerId}:${a.key}`} type="button" onClick={() => onPick(a)} aria-label={a.kind === "sticker" ? "Sticker" : "Imagen"}
                  className="gf-group" style={{ aspectRatio: "1", borderRadius: 12, border: "none", padding: a.kind === "sticker" ? 10 : 0, cursor: "pointer", overflow: "hidden", display: "grid", placeItems: "center" }}>
                  <img src={fragSrc(a.src, 240)} alt="" loading="lazy" draggable={false}
                    style={a.kind === "sticker" ? { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" } : { width: "100%", height: "100%", objectFit: "cover" }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <p style={{ color: "var(--gf-ink3)", fontSize: 12, textAlign: "center", margin: "10px 0 0" }}>Solo lo que ya está en tu card o reposteaste</p>
      </section>
    </div>, document.body);
}

/** The chosen fragment above the text box, with ✕. */
export function AttachChip({ a, onRemove, ink }: { a: AttachChoice; onRemove: () => void; ink: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 6, borderRadius: 12, background: "rgba(127,127,127,.12)" }}>
      <img src={fragSrc(a.src, 120)} alt="" style={{ width: 46, height: 46, borderRadius: 9, objectFit: a.kind === "sticker" ? "contain" : "cover", flex: "none" }} />
      <span style={{ flex: 1, minWidth: 0, color: ink, fontSize: 13, fontWeight: 650 }}>{a.kind === "sticker" ? "Sticker" : "Imagen"}{a.ownerHandle ? ` de @${a.ownerHandle}` : ""}</span>
      <button type="button" onClick={onRemove} aria-label="Sacar el fragmento" style={{ width: 28, height: 28, borderRadius: 14, border: "none", cursor: "pointer", background: "rgba(127,127,127,.18)", color: ink, display: "grid", placeItems: "center", flex: "none" }}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </div>
  );
}

/** The fragment inside a post: big, transparent background, no frame. */
export function AttachView({ a, authorId, onOpen, ink }: { a: PostAttach; authorId: string; onOpen?: () => void; ink: string }) {
  const sticker = a.kind === "sticker";
  if (a.gone) return <Gone ink={ink} />;
  const from = a.ownerId !== authorId && a.ownerHandle ? `de @${a.ownerHandle}` : null;
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={onOpen} disabled={!onOpen} aria-label={`Abrir ${sticker ? "sticker" : "imagen"}${from ? ` ${from}` : ""}`}
        style={{ display: "block", width: "100%", padding: 0, border: "none", background: "transparent", cursor: onOpen ? "pointer" : "default", textAlign: sticker ? "center" : "left" }}>
        <img src={fragSrc(a.src, sticker ? 520 : 720)} alt="" loading="lazy" draggable={false}
          style={sticker
            ? { display: "inline-block", maxWidth: "100%", maxHeight: 260, objectFit: "contain" }
            : { display: "block", width: "100%", maxHeight: 420, objectFit: "cover", borderRadius: 14 }} />
      </button>
      {from && <div data-no-i18n="" style={{ marginTop: 4, fontSize: 11.5, fontWeight: 650, color: ink, opacity: 0.6 }}>{from}</div>}
    </div>
  );
}

/** A fragment whose owner deleted it (2026-11-28, pedido del usuario). */
export function Gone({ ink, height = 120, style }: { ink: string; height?: number; style?: React.CSSProperties }) {
  return (
    <div role="img" aria-label="Imagen borrada" style={{ marginTop: 8, height, borderRadius: 14, display: "grid", placeItems: "center", gap: 6,
      background: "rgba(127,127,127,.14)", color: ink, opacity: 0.7, font: "600 13px var(--gf-font, system-ui)", ...style }}>
      <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M3 15l5-5 4 4 3-3 6 6" /><path d="M4 4l16 16" /></svg>
        Imagen borrada
      </span>
    </div>
  );
}
