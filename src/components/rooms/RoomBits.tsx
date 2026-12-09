"use client";
/** Salas de chat (2026-12-01): small shared pieces — icons, avatars, the room card (Explorar, Feed, a profile). */
import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { wallAuthors } from "@/lib/wallAuthors";
import type { PostAuthor } from "@/lib/wall";
import { fmtLeft, minutesLeft, openChatRoom, type LiveRoom, type RoomBg, type RoomFont, type RoomStyle, type RoomTheme } from "@/lib/chatRooms";
import Blinkie from "@/components/pro/Blinkie";
import { peekClick } from "@/lib/profilePeek";
import { cleanBlinkie, BLINKIE_SIZE, type Blinkie as BlinkieT } from "@/lib/proCore";

/** Personalizar (2026-12-01): themes, backgrounds and frames of a room. */
export const ROOM_THEMES: Record<RoomTheme, { name: string; bar: string; body: string; ink: string; ink2: string; ac: string; dark?: boolean }> = {
  aero: { name: "Aero", bar: "linear-gradient(180deg,#e8f6ff 0%,#9fd6ff 48%,#5ab4f0 52%,#8fd0ff 100%)", body: "radial-gradient(120% 80% at 20% 0%,#ffffff 0%,#e3f3ff 40%,#bfe3fb 100%)", ink: "#0b3354", ink2: "#4b6a8a", ac: "#1f8be0" },
  aqua: { name: "Aqua", bar: "linear-gradient(180deg,#eaffef 0%,#a6efbf 48%,#45c98a 52%,#8fe6b0 100%)", body: "radial-gradient(120% 80% at 20% 0%,#ffffff 0%,#e6fbef 40%,#c4f0d6 100%)", ink: "#0d3d26", ink2: "#3d6b55", ac: "#1fa86a" },
  rosa: { name: "Rosa", bar: "linear-gradient(180deg,#fff0f8 0%,#ffc2e2 48%,#ff7fbf 52%,#ffb3d9 100%)", body: "radial-gradient(120% 80% at 20% 0%,#ffffff 0%,#fff0f7 40%,#ffd6ea 100%)", ink: "#5a1238", ink2: "#8a4a6a", ac: "#e8459a" },
  lima: { name: "Lima", bar: "linear-gradient(180deg,#f6ffd9 0%,#dcff7a 48%,#b4e61e 52%,#d4f76a 100%)", body: "radial-gradient(120% 80% at 20% 0%,#ffffff 0%,#f6ffe0 40%,#e4f7b8 100%)", ink: "#263300", ink2: "#5a6b2a", ac: "#7fb800" },
  grafito: { name: "Grafito", bar: "repeating-linear-gradient(180deg,#f7f7f7 0 2px,#ececec 2px 4px)", body: "linear-gradient(180deg,#fafafa,#ececee)", ink: "#1d1d1f", ink2: "#6e6e73", ac: "#3a3a3c" },
  noche: { name: "Noche", bar: "linear-gradient(180deg,#5d6b85 0%,#2d3a55 48%,#1a2440 52%,#2c3a5c 100%)", body: "radial-gradient(120% 80% at 20% 0%,#2e3b5c 0%,#1a2338 60%,#121828 100%)", ink: "#e6efff", ink2: "#9fb0cc", ac: "#7fb6ff", dark: true },
};
export const ROOM_FONTS: { id: RoomFont; name: string; css: string }[] = [
  { id: "sistema", name: "myLand", css: "var(--gf-font)" },
  { id: "tahoma", name: "Messenger", css: "Tahoma, Verdana, Segoe UI, sans-serif" },
  { id: "redonda", name: "Redonda", css: "ui-rounded, 'Arial Rounded MT Bold', 'Nunito', system-ui, sans-serif" },
  { id: "mono", name: "Terminal", css: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
  { id: "serif", name: "Clásica", css: "Georgia, 'Times New Roman', serif" },
];
/** Ready-made room styles (like the box templates): tap to use, pencil to make it yours. */
export const ROOM_TEMPLATES: (RoomStyle & { name: string })[] = [
  { name: "Messenger 2005", theme: "aero", frame: "vidrio", font: "tahoma", round: "suaves" },
  { name: "Burbujas Aqua", theme: "aqua", bg: "cielo", bubbles: true, round: "redondas", font: "redonda", frame: "gel" },
  { name: "Bubblegum", theme: "rosa", bg: "puntos", accent: "#e8459a", frame: "gel", bubbles: true, round: "redondas", font: "redonda" },
  { name: "Noche estrellada", theme: "noche", bg: "noche", accent: "#7fb6ff", frame: "fino" },
  { name: "Lima myLand", theme: "lima", bg: "rayas", accent: "#7fb800", frame: "gel", bubbles: true },
  { name: "Grafito Mac", theme: "grafito", bg: "rayas", frame: "fino", round: "suaves" },
  { name: "Terminal", bar: "#0f3d12", bg: "color", body: "#04140a", accent: "#39d353", font: "mono", frame: "fino", round: "rectas" },
  { name: "Vampiro", bar: "#5a0a1e", bg: "color", body: "#160609", accent: "#e5484d", font: "serif", frame: "gel" },
  { name: "Cielo", theme: "aero", bg: "nubes", bubbles: true, font: "redonda", round: "redondas" },
  { name: "Cuaderno", theme: "grafito", bg: "cuadros", accent: "#e5484d", font: "serif", round: "rectas", frame: "fino" },
];
export const ROOM_BGS: { id: RoomBg; name: string }[] = [
  { id: "tema", name: "Del tema" }, { id: "cielo", name: "Cielo" }, { id: "nubes", name: "Nubes" }, { id: "blanco", name: "Blanco" },
  { id: "cuadros", name: "Cuadros" }, { id: "puntos", name: "Puntos" }, { id: "rayas", name: "Rayas" }, { id: "noche", name: "Noche" },
];
export const ROOM_ACCENTS = ["#1f8be0", "#1fa86a", "#e8459a", "#8a5cf0", "#f08a1f", "#e5484d", "#7fb800", "#3a3a3c"];
export const ROOM_FRAMES: { id: NonNullable<RoomStyle["frame"]>; name: string }[] = [{ id: "vidrio", name: "Vidrio" }, { id: "gel", name: "Gel" }, { id: "fino", name: "Fino" }, { id: "none", name: "Sin marco" }];

function bgOf(bg: RoomBg | undefined, themeBody: string): { bg: string; dark?: boolean } {
  switch (bg) {
    case "cielo": return { bg: "linear-gradient(180deg,#bfe3fb 0%,#e6f5ff 55%,#ffffff 100%)" };
    case "nubes": return { bg: "radial-gradient(closed-side,rgba(255,255,255,.95) 55%,transparent 100%) 0 0/90px 38px,radial-gradient(closed-side,rgba(255,255,255,.85) 55%,transparent 100%) 45px 22px/70px 28px,linear-gradient(180deg,#9fd6ff,#dff2ff)" };
    case "blanco": return { bg: "#ffffff" };
    case "cuadros": return { bg: "conic-gradient(#eef4fb 25%,#ffffff 0 50%,#eef4fb 0 75%,#ffffff 0) 0 0/28px 28px" };
    case "puntos": return { bg: "radial-gradient(circle,rgba(31,139,224,.18) 1.6px,transparent 1.8px) 0 0/16px 16px,#f7fbff" };
    case "rayas": return { bg: "repeating-linear-gradient(180deg,#ffffff 0 3px,#f1f4f8 3px 6px)" };
    case "noche": return { bg: "radial-gradient(1px 1px at 20% 30%,#fff,transparent),radial-gradient(1px 1px at 70% 60%,#fff,transparent),radial-gradient(1.5px 1.5px at 40% 80%,#cfe0ff,transparent),linear-gradient(180deg,#141b30,#0b1020)", dark: true };
    default: return { bg: themeBody };
  }
}

const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { const x = v / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

/** CSS variables + classes for a room look (cards and the window). */
export function roomLook(style: RoomStyle | null | undefined): { vars: React.CSSProperties; cls: string } {
  const st = style ?? {};
  const t = ROOM_THEMES[st.theme ?? "aero"] ?? ROOM_THEMES.aero;
  // Bar: the theme's, or any color as a glossy gel.
  const bar = isHex(st.bar)
    ? `linear-gradient(180deg,color-mix(in srgb,#fff 78%,${st.bar}) 0%,color-mix(in srgb,#fff 35%,${st.bar}) 48%,${st.bar} 52%,color-mix(in srgb,#fff 22%,${st.bar}) 100%)` : t.bar;
  const barDark = isHex(st.bar) ? lum(st.bar) < .22 : !!t.dark;
  const ink = isHex(st.bar) ? (barDark ? "#f2f6ff" : "#14202e") : t.ink;
  const ink2 = isHex(st.bar) ? (barDark ? "rgba(242,246,255,.72)" : "rgba(20,32,46,.62)") : t.ink2;
  // Background: preset, or any color.
  const b = st.bg === "color" && isHex(st.body)
    ? { bg: `linear-gradient(180deg,color-mix(in srgb,#fff 10%,${st.body}),${st.body})`, dark: lum(st.body) < .25 }
    : bgOf(st.bg, t.body);
  const dark = st.bg && st.bg !== "tema" ? !!b.dark : !!t.dark;
  const panelDark = barDark || dark;
  const font = ROOM_FONTS.find(f => f.id === st.font)?.css ?? "var(--gf-font)";
  const radius = st.round === "rectas" ? "4px" : st.round === "redondas" ? "18px" : "10px";
  const vars = {
    "--cr-bar": bar, "--cr-body": b.bg, "--cr-ink": ink, "--cr-ink2": ink2, "--cr-ac": isHex(st.accent) ? st.accent : t.ac, "--cr-font": font, "--cr-radius": radius,
    "--cr-text": dark ? "#eef3ff" : "#15233a", "--cr-sub": dark ? "#a9b6cf" : "#6b8299",
    "--cr-chip": dark ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.75)", "--cr-hover": dark ? "rgba(255,255,255,.08)" : "rgba(255,255,255,.55)",
    "--cr-panel": panelDark ? "linear-gradient(180deg,#26314d,#1c253d)" : "linear-gradient(180deg,#f7fbff,#e6f0fa)",
    "--cr-side": panelDark ? "#1a2238" : "linear-gradient(180deg,#fbfdff,#eef5fc)", "--cr-sideink": panelDark ? "#e6efff" : "#15233a",
  } as React.CSSProperties;
  return { vars, cls: `cr-frame--${st.frame ?? "vidrio"}${st.bubbles ? " cr-bubbles" : ""}` };
}

/** Blinkies under a chat message (made in Estudio Pro). */
export function MsgBlinkies({ items }: { items: unknown[] | null | undefined }) {
  const list = (items ?? []).map(cleanBlinkie).filter(Boolean) as BlinkieT[];
  if (!list.length) return null;
  return (
    <div className="cr-blinkies">
      {list.map((b, i) => { const [w] = BLINKIE_SIZE[b.kind]; return <Blinkie key={`${b.id}${i}`} b={b} live scale={w > 200 ? .62 : 1} />; })}
    </div>
  );
}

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
  pin: <><path d="M9 4h6l-1 6 3 3H7l3-3z" /><path d="M12 13v7" /></>,
  brush: <><path d="M14 4l6 6-8 8H6v-6z" /><path d="M12 6l6 6" /></>,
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
export function SalaCard({ room, style, compact }: { room: LiveRoom; style?: React.CSSProperties; compact?: boolean }) {
  const now = useNow(15_000);
  const faces = useFaces([room.owner, ...room.faces]);
  const left = minutesLeft(room.ends_at, now);
  const full = room.seated >= room.max_members;
  const few = !full && room.max_members - room.seated <= 3;
  const ending = left <= 5;
  const inside = room.my_state === "in";
  const label = inside ? "Volver" : room.my_state === "requested" ? "Pedido enviado" : full ? "Llena" : room.private ? "Pedir entrar" : "Unirme";
  const look = roomLook(room.style);
  return (
    <div className={`cr-card ${look.cls} ${compact ? "cr-card--compact" : ""}`} style={{ ...look.vars, ...style }}>
      <div className="cr-bar">
        <span className="cr-ico"><RIco d={RI.chat} s={11} /></span>
        <b>Sala de chat</b>
        <span className={`cr-pill ${ending ? "cr-pill--warn" : ""}`}>{room.private && <RIco d={RI.lock} s={10} />}{ending ? (compact ? `${left} min` : `Termina en ${left} min`) : compact ? fmtLeft(left) : `Quedan ${fmtLeft(left)}`}</span>
      </div>
      <div className="cr-body">
        <h3 className="cr-topic" data-no-i18n="">{room.topic}</h3>
        <div className="cr-host"><RAv id={room.owner} handle={room.handle} size={18} face={faces.get(room.owner)} /><a href={`/${room.handle}`} data-no-i18n="" onClick={e => { peekClick(e, { handle: room.handle, userId: room.owner }); }}>@{room.handle}</a><ProTag tier={room.tier} /></div>
        <TimeBar startsAt={room.created_at} endsAt={room.ends_at} now={now} />
        <div className="cr-foot">
          <div className="cr-people">
            {!compact && <span className="cr-faces">{room.faces.map(id => <RAv key={id} id={id} size={20} face={faces.get(id)} />)}</span>}
            <span className={full ? "cr-full" : few ? "cr-few" : ""}>{room.seated}/{room.max_members}{compact ? "" : full ? " · llena" : few ? ` · quedan ${room.max_members - room.seated}` : ""}</span>
          </div>
          <button type="button" className={`cr-btn ${full && !inside ? "cr-btn--ghost" : ""}`} disabled={room.my_state === "requested"}
            onClick={() => openChatRoom(room.id)}>{label}</button>
        </div>
      </div>
    </div>
  );
}
