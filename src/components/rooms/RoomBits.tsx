"use client";
/** Salas de chat (2026-12-01): small shared pieces — icons, avatars, the room card (Explorar, Feed, a profile). */
import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { wallAuthors } from "@/lib/wallAuthors";
import type { PostAuthor } from "@/lib/wall";
import { fmtLeft, minutesLeft, openChatRoom, type LiveRoom } from "@/lib/chatRooms";

export const RI = {
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.8 2.7 2.5 3 5.2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  send: <path d="M4 12l16-8-6 16-2.5-6.5z" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};
export const RIco = ({ d, s = 15 }: { d: React.ReactNode; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);

// Who is who (photo + colors from the published card), cached for the whole visit.
const faceCache = new Map<string, PostAuthor>();
const pending = new Set<string>();
const listeners = new Set<() => void>();
async function fetchFaces(ids: string[]) {
  const want = ids.filter(id => id && !faceCache.has(id) && !pending.has(id));
  if (!want.length) return;
  want.forEach(id => pending.add(id));
  try {
    const got = await wallAuthors(createClient(), want);
    got.forEach((v, k) => faceCache.set(k, v));
  } catch { /* initials then */ }
  want.forEach(id => pending.delete(id));
  listeners.forEach(l => l());
}
export function useFaces(ids: string[]): Map<string, PostAuthor> {
  const [, bump] = useState(0);
  const key = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    const l = () => bump(n => n + 1);
    listeners.add(l);
    void fetchFaces(key ? key.split(",") : []);
    return () => { listeners.delete(l); };
  }, [key]);
  return faceCache;
}

const HUES = ["#ff7ac0,#8a7bff", "#5fe1ff,#2a6bff", "#9be15d,#1fa2a0", "#ffb36b,#ff4f94", "#b48cff,#4b2a8a", "#ffe14d,#ff7a2e"];
const hueOf = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return HUES[Math.abs(h) % HUES.length]; };
export function nameColor(id: string): string {
  const c = ["#c2186b", "#1565c0", "#2e7d32", "#6a1b9a", "#c2410c", "#00796b", "#ad1457", "#283593"];
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return c[Math.abs(h) % c.length];
}

export function RAv({ id, handle, size = 22, face }: { id: string; handle?: string; size?: number; face?: PostAuthor }) {
  const f = face;
  return (
    <span className="cr-av" style={{ width: size, height: size, background: f?.photo ? f.bg : `linear-gradient(135deg,${hueOf(id)})`, fontSize: Math.round(size * .45) }} aria-hidden>
      {f?.photo ? <img src={f.photo} alt="" draggable={false} /> : (handle || f?.handle || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const iv = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(iv); }, [ms]);
  return now;
}

export function TimeBar({ startsAt, endsAt, now }: { startsAt: string; endsAt: string; now: number }) {
  const s = Date.parse(startsAt), e = Date.parse(endsAt);
  const frac = Math.max(0, Math.min(1, (e - now) / Math.max(1, e - s)));
  const warn = e - now < 5 * 60_000;
  return <span className={`cr-tb ${warn ? "cr-tb--warn" : ""}`} aria-hidden><i style={{ width: `${frac * 100}%` }} /></span>;
}

const ProTag = ({ tier }: { tier: LiveRoom["tier"] }) => tier ? (
  <span style={{ font: "800 9.5px var(--gf-font)", letterSpacing: ".04em", padding: "1px 5px", borderRadius: 5, background: "var(--gf-gel-lima)", color: "var(--gf-lima-ink)", boxShadow: "var(--gf-gel-lima-edge)" }}>{tier === "founder" ? "FUNDADOR" : "PRO"}</span>
) : null;

/** A live room as a small messenger window. */
export function SalaCard({ room, style }: { room: LiveRoom; style?: React.CSSProperties }) {
  const now = useNow(15_000);
  const faces = useFaces([room.owner, ...room.faces]);
  const left = minutesLeft(room.ends_at, now);
  const full = room.seated >= room.max_members;
  const few = !full && room.max_members - room.seated <= 3;
  const ending = left <= 5;
  const inside = room.my_state === "in";
  const label = inside ? "Volver" : room.my_state === "requested" ? "Pedido enviado" : full ? "Llena" : room.private ? "Pedir entrar" : "Unirme";
  return (
    <div className="cr-card" style={style} data-no-i18n-skip="">
      <div className="cr-bar">
        <span className="cr-ico"><RIco d={RI.chat} s={11} /></span>
        <b>Sala de chat</b>
        <span className={`cr-pill ${ending ? "cr-pill--warn" : ""}`}>{room.private && <RIco d={RI.lock} s={10} />}{ending ? `Termina en ${left} min` : `Quedan ${fmtLeft(left)}`}</span>
      </div>
      <div className="cr-body">
        <h3 className="cr-topic" data-no-i18n="">{room.topic}</h3>
        <div className="cr-host"><RAv id={room.owner} handle={room.handle} size={18} face={faces.get(room.owner)} /><a href={`/${room.handle}`} data-no-i18n="">@{room.handle}</a><ProTag tier={room.tier} /></div>
        <TimeBar startsAt={room.created_at} endsAt={room.ends_at} now={now} />
        <div className="cr-foot">
          <div className="cr-people">
            <span className="cr-faces">{room.faces.map(id => <RAv key={id} id={id} size={20} face={faces.get(id)} />)}</span>
            <span className={full ? "cr-full" : few ? "cr-few" : ""}>{room.seated} / {room.max_members}{full ? " · llena" : few ? ` · quedan ${room.max_members - room.seated}` : ""}</span>
          </div>
          <button type="button" className={`cr-btn ${full && !inside ? "cr-btn--ghost" : ""}`} disabled={room.my_state === "requested"}
            onClick={() => openChatRoom(room.id)}>{label}</button>
        </div>
      </div>
    </div>
  );
}
