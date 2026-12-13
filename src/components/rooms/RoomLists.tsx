"use client";
/** Salas de chat (2026-12-01): where rooms are found — Explorar › Salas, the strip at the top of the Feed, and the
 * owner's live room floating in their profile. */
import { SkelRoom } from "@/components/ui/Skeleton";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { chatRules, minutesLeft, openCreateRoom, useLiveRooms, useUiFlags, type ChatRules, type LiveRoom } from "@/lib/chatRooms";
import { timeAgo } from "@/lib/comments";
import { openRoomLook } from "./RoomLook";
import { usePhone } from "./ChatRoom";
import { useViewerId } from "@/lib/viewer";
import { RI, RIco, SalaCard } from "./RoomBits";

function useRules(): ChatRules | null {
  const viewer = useViewerId();
  const [r, setR] = useState<ChatRules | null>(null);
  useEffect(() => { if (viewer) void chatRules().then(setR); }, [viewer]);
  return r;
}

type Filter = "all" | "room" | "ending";
const FILTERS: [Filter, string][] = [["all", "Todas"], ["room", "Con lugar"], ["ending", "Por terminar"]];

export function SalasTab() {
  const rooms = useLiveRooms();
  const phone = usePhone();
  const rules = useRules();
  const [f, setF] = useState<Filter>("all");
  const list = useMemo(() => {
    const all = rooms ?? [];
    const out = f === "room" ? all.filter(r => r.seated < r.max_members) : f === "ending" ? all.filter(r => minutesLeft(r.ends_at) <= 15) : all;
    // Mine first, then where people are talking, then the newest.
    return [...out].sort((a, b) => Number(b.my_state === "in") - Number(a.my_state === "in") || b.seated - a.seated || Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [rooms, f]);
  const canCreate = !!rules && !rules.beta_closed;
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, margin: "0 2px 10px" }}>
        <div style={{ minWidth: 0 }}>
          <b style={{ display: "block", font: "700 16px var(--gf-font)", color: "var(--gf-ink)" }}>{rooms === null ? "Salas de chat" : rooms.length === 1 ? "1 sala abierta" : `${rooms.length} salas abiertas`}</b>
          <small style={{ font: "500 12.5px var(--gf-font)", color: "var(--gf-ink3)" }}>Hablan de un tema y se borran solas al terminar</small>
        </div>
      </div>
      {canCreate && (
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <button type="button" className="gf-btn gf-btn--lima" onClick={openCreateRoom} style={{ flex: 1, justifyContent: "center", display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", height: 38 }}><RIco d={RI.plus} s={14} />Abrir una sala</button>
          <button type="button" className="gf-btn" onClick={() => openRoomLook(null)} style={{ flex: 1, justifyContent: "center", display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", height: 38 }}><RIco d={RI.brush} s={14} />Personalizar mis salas</button>
        </div>
      )}
      {/* MyLand OS (Etapa 4a): the filters always show (before: only with 3+ rooms). */}
      {rooms && (
        <div role="group" aria-label="Filtrar salas" style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto" }}>
          {FILTERS.map(([k, l]) => <button key={k} type="button" className="gf-chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
        </div>
      )}
      {rooms === null ? (
        <div role="status" aria-label="Cargando" className={`cr-grid ${phone ? "cr-grid--two" : ""}`}>{[0, 1, 2, 3].map(i => <SkelRoom key={i} />)}</div>
      ) : list.length === 0 ? (
        <div className="gf-group" style={{ padding: "26px 16px", textAlign: "center", color: "var(--gf-ink2)" }}>
          <RIco d={RI.chat} s={26} />
          <p style={{ margin: "8px 0 0", font: "600 15px var(--gf-font)", color: "var(--gf-ink)" }}>{rooms.length ? "Ninguna sala con ese filtro." : "No hay salas abiertas ahora."}</p>
          <p style={{ margin: "4px 0 0", font: "500 13px var(--gf-font)" }}>{canCreate ? "Abre una y propone un tema." : "Vuelve en un rato."}</p>
        </div>
      ) : (
        <div className={`cr-grid ${phone ? "cr-grid--two" : ""}`}>{list.map(r => <SalaCard key={r.id} room={r} compact={phone} />)}</div>
      )}
    </div>
  );
}

/** Feed (2026-12-01): a room behaves like a post — the owner's favorites see it, everyone else only while it is active
 * (3+ people; chat_live_feed). Seen once (on screen for a moment), it does not come back on the next load. */
const SEEN_KEY = "ml_feed_rooms_seen";
function readSeen(): Record<string, number> { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") as Record<string, number>; } catch { return {}; } }
export function markRoomSeen(id: string) {
  try {
    const now = Date.now();
    const all = Object.fromEntries(Object.entries(readSeen()).filter(([, t]) => now - t < 2 * 86_400_000));
    if (all[id]) return;
    all[id] = now;
    localStorage.setItem(SEEN_KEY, JSON.stringify(all));
  } catch { /* storage blocked */ }
}
export function useFeedRooms(): LiveRoom[] {
  const flags = useUiFlags();
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [seenAtLoad] = useState(() => new Set(Object.keys(readSeen())));
  useEffect(() => {
    if (!flags?.salas) return;
    let alive = true;
    const read = () => Promise.resolve(createClient().rpc("chat_live_feed")).then(({ data }) => { if (alive && Array.isArray(data)) setRooms(data as LiveRoom[]); }, () => undefined);
    void read();
    const iv = window.setInterval(() => { if (document.visibilityState === "visible") void read(); }, 120_000);
    return () => { alive = false; window.clearInterval(iv); };
  }, [flags?.salas]);
  return flags?.salas ? rooms.filter(r => !seenAtLoad.has(r.id)) : [];
}
export function FeedRoomPost({ room }: { room: LiveRoom }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let t = 0;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) t = window.setTimeout(() => { markRoomSeen(room.id); io.disconnect(); }, 1200);
      else if (t) { window.clearTimeout(t); t = 0; }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); if (t) window.clearTimeout(t); };
  }, [room.id]);
  return (
    <div ref={ref} className="gf-group" style={{ padding: "10px 14px 14px", marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "0 0 10px", font: "500 12.5px var(--gf-font)", color: "var(--gf-ink2)" }}>
        <RIco d={RI.chat} s={13} />
        <span data-no-i18n="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{room.handle} abrió una sala de chat</span>
        <span style={{ marginLeft: "auto", flex: "none", color: "var(--gf-ink3)" }}>{timeAgo(room.created_at)}</span>
      </div>
      <SalaCard room={room} />
    </div>
  );
}

/** The owner's open room, floating in their profile (computer: bottom left; phone: under the top bar). */
export function ProfileRoom({ ownerId, phone }: { ownerId: string | null | undefined; phone: boolean }) {
  const rooms = useLiveRooms({ owner: ownerId ?? null, enabled: !!ownerId });
  const [hidden, setHidden] = useState<string | null>(null);
  const room: LiveRoom | undefined = rooms?.find(r => r.id !== hidden);
  if (!room) return null;
  const pos: React.CSSProperties = phone
    ? { top: "calc(env(safe-area-inset-top, 0px) + 52px)", left: 12, right: 12, width: "auto" }
    : { left: 16, bottom: 84 };
  return (
    <div className="cr-float" style={pos} data-mnemo-ui="" data-export-skip="" onMouseDown={e => e.stopPropagation()}>
      <button type="button" aria-label="Ocultar la sala" onClick={() => setHidden(room.id)}
        style={{ position: "absolute", top: -8, right: -8, zIndex: 1, width: 24, height: 24, borderRadius: 12, border: 0, display: "grid", placeItems: "center", cursor: "pointer",
          background: "#fff", color: "#0b3354", boxShadow: "0 1px 4px rgba(0,0,0,.35)" }}><RIco d={RI.close} s={11} /></button>
      <SalaCard room={room} />
    </div>
  );
}
