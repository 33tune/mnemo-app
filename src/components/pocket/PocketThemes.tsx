"use client";
/**
 * Pocket OS 2 (2026-12-17): the 5 new «temas» of the back — Mosaico, Kawaii, Grilla, Fotoblog, Aero — ported from the
 * design canvas (docs/pocket-os-2/prototipos/Os*.dc.html) on real data. Dock is PocketOS's own Inicio. Every theme has
 * the same apps (Muro, Amigos, MP3, MyBoard, Note it, Todas las apps); only the Inicio and the frame of an open app
 * change. The theme's name is never printed on the back. Animations: transform / opacity only, off with reduced motion
 * (pocket-os.css).
 */
import React, { useEffect } from "react";
import type { PostAuthor } from "@/lib/wall";
import type { WallState } from "@/hooks/useWall";
import type { Note } from "@/lib/noteIt";
import { timeAgo } from "@/lib/comments";
import { avatarSrc } from "@/lib/thumbImages";
import { boardPic, coverOf, type Board } from "@/lib/myBoard";
import { hs, hslHex, onAccent, toHsl, wallpaperNames, type OsApp, type OsLayout, type OsResolved } from "@/lib/pocketOs";
import type { Music } from "./PocketMp3";
import { NotePile } from "./PocketNotes";

export type OsScreen = OsApp;
export interface OsHomeData {
  r: OsResolved; own: boolean; handle: string;
  posts: WallState["posts"]; count: number;
  friends: PostAuthor[]; friendsCount: number;
  music: Music; hasMp3: boolean;
  notes: { on: boolean; list: Note[]; count: number; pending: number };
  board: Board | null | undefined;
  fav?: { liked: boolean; toggle: () => void };
  open: (s: OsScreen) => void; onEdit?: () => void; onFlip: () => void;
}

// ── Fonts: only the open theme's, once ──────────────────────────────────────────────────────────────────────────────
const FONT_HREF: Record<OsLayout, string> = {
  mosaico: "family=Space+Grotesk:wght@300;500;600&family=Ubuntu:wght@300;400;500",
  kawaii: "family=DotGothic16&family=Nunito:wght@600;800&family=M+PLUS+Rounded+1c:wght@500;800",
  grilla: "family=Silkscreen&family=VT323&family=Space+Mono:wght@400;700",
  fotoblog: "family=Comic+Neue:wght@700",
  aero: "family=Ubuntu:wght@400;500;700&family=Carlito:wght@400;700&family=Noto+Sans:wght@400;600",
};
export function useThemeFonts(l: OsLayout | null) {
  useEffect(() => {
    if (!l) return;
    const id = `pk-font-${l}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id; link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${FONT_HREF[l]}&family=Comic+Neue:wght@700&display=swap`;
    document.head.appendChild(link);
  }, [l]);
}

// ── Small pieces ───────────────────────────────────────────────────────────────────────────────────────────────────
const D = {
  pencil: "M4 20l4-1 11-11-3-3L5 16z", flip: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5",
  star: "M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z", play: "M8 5l11 7-11 7z", pause: "M7 4h4v16H7zM13 4h4v16h-4z",
  plus: "M12 5v14M5 12h14", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", heart: "M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z",
  close: "M5 5l14 14M19 5L5 19", apps: "M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z",
};
const Svg = ({ d, s = 18, w = 2.2, fill, style }: { d: string; s?: number; w?: number; fill?: string; style?: React.CSSProperties }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ?? "none"} stroke={fill ? "none" : "currentColor"} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={d} /></svg>
);
const btn: React.CSSProperties = { border: 0, padding: 0, font: "inherit", color: "inherit", cursor: "pointer", background: "none" };
const tagOf = (own: boolean, h: string) => (own ? `@${h} · tu pocket` : `pocket de @${h}`);
/** A person's picture (s240 copy) or their initial on their color. */
function Face({ a, style }: { a: PostAuthor; style?: React.CSSProperties }) {
  const ph = typeof a.photo === "string" && /^https?:\/\//.test(a.photo) ? avatarSrc(a.photo) : null;
  return ph ? <img src={ph} alt="" loading="lazy" style={{ objectFit: "cover", display: "block", ...style }} />
    : <span style={{ display: "flex", alignItems: "center", justifyContent: "center", background: a.bg || "#6d6d78", color: "#fff", fontWeight: 700, ...style }}>{(a.handle || "?").slice(0, 1).toUpperCase()}</span>;
}
const firstPost = (d: OsHomeData) => d.posts[0];
const songOf = (d: OsHomeData) => d.music.track?.title ?? "Sin canciones";
const coverPic = (b: Board | null | undefined, k: number, size: 240 | 400 | 960 = 400) => { const c = b ? coverOf(b)[k] : undefined; return c ? boardPic(c.src, size) : null; };
/** The board's picture or, without one, its color (or the accent). */
function BoardImg({ b, k = 0, size = 400, style, fallback }: { b: Board | null | undefined; k?: number; size?: 240 | 400 | 960; style?: React.CSSProperties; fallback: string }) {
  const src = coverPic(b, k, size);
  return src ? <img src={src} alt="" loading="lazy" style={{ objectFit: "cover", display: "block", ...style }} />
    : <span style={{ display: "flex", alignItems: "center", justifyContent: "center", background: fallback, color: "rgba(255,255,255,.85)", ...style }}><Svg d="M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z" s={28} w={2} /></span>;
}
const boardLabel = (d: OsHomeData) => (d.board ? d.board.name : d.own ? "crea tu primer board" : "boards");
/** «Tu foto» = the card's own background, drawn under the phone by WallPanel; a veil keeps the text readable. */
const PHOTO_VEIL = "linear-gradient(180deg,rgba(0,0,0,.45),rgba(0,0,0,.7))";

function FlipBtn({ onFlip, style }: { onFlip: () => void; style: React.CSSProperties }) {
  return <button type="button" onClick={onFlip} aria-label="Volver al frente de la card" style={{ ...btn, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", ...style }}><Svg d={D.flip} s={20} w={2} /></button>;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Mosaico
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export function mosaicoVars(r: OsResolved) {
  const { dark, ah, grey, accHex, wp, shape } = r, S = grey ? 0 : 1;
  const ink = dark || wp >= 2 ? "#fff" : "#121216";
  const bg = wp >= 2 ? PHOTO_VEIL : dark ? ["#0B0B0D", `linear-gradient(180deg,${hs(ah, S * 50, 9)},${hs(ah, S * 60, 20)})`][wp] : ["#F2F2F4", `linear-gradient(180deg,${hs(ah, S * 60, 96)},${hs(ah, S * 70, 86)})`][wp];
  return {
    ink, bg, sub: dark || wp >= 2 ? "rgba(255,255,255,.62)" : "rgba(18,18,22,.6)", dash: dark || wp >= 2 ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.25)",
    tr: ["0", "8px", "22px", "14px", "22px 22px 22px 6px", "22px 6px"][shape], acc: accHex, onAcc: onAccent(accHex),
    bgApp: dark ? (wp === 1 ? hs(ah, S * 45, 10) : "#0B0B0D") : "#F2F2F4", titleInk: dark ? hs(ah, S * 80, 76) : accHex,
    gap: ["2px", "6px", "12px"][r.own.sep], live: r.own.vivos === 1,
    font: ["var(--font-sans),system-ui,sans-serif", "'Space Grotesk',system-ui,sans-serif", "Ubuntu,system-ui,sans-serif"][r.own.letra],
  };
}
export function MosaicoHome(d: OsHomeData) {
  const { r, own } = d, v = mosaicoVars(r);
  const tile = (id: OsApp) => r.icon(id, 84);
  const T = (id: OsApp): React.CSSProperties => { const t = tile(id); return { ...btn, background: t.bg, borderRadius: v.tr, boxShadow: t.sh, color: t.fg }; };
  const p = firstPost(d);
  return (
    <div className="os-root" style={{ fontFamily: v.font, color: v.ink, background: v.bg }}>
      <div style={{ position: "absolute", left: 14, right: 10, top: 10, display: "flex", alignItems: "center", gap: 8, zIndex: 2 }}>
        <span style={{ font: "600 12px var(--font-mono),monospace", color: v.sub }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" className="os-press" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, background: v.acc, color: v.onAcc, borderRadius: v.tr, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={19} /></button>}
        <FlipBtn onFlip={d.onFlip} style={{ borderRadius: v.tr, color: v.ink, boxShadow: `inset 0 0 0 2px ${v.ink}` }} />
      </div>
      <div className="os-scroll" style={{ position: "absolute", left: 0, right: 0, top: 56, bottom: 0, padding: "0 12px 16px" }}>
        <div style={{ fontSize: 40, fontWeight: 300, letterSpacing: "-.02em", lineHeight: 1, margin: "2px 0 14px 2px" }}>inicio</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gridAutoRows: 84, gap: v.gap }}>
          <button type="button" className="os-press" onClick={() => d.open("wall")} style={{ ...T("wall"), gridColumn: "span 4", gridRow: "span 2", padding: 12, textAlign: "left", display: "flex", flexDirection: "column", position: "relative" }}>
            {p ? <>
              <span style={{ font: "500 12px var(--font-mono),monospace", opacity: 0.85 }} data-no-i18n="">@{p.author.handle} · {timeAgo(p.createdAt)}</span>
              <span className="os-clamp2" style={{ fontSize: 20, fontWeight: 500, lineHeight: 1.25, marginTop: 6, maxWidth: 300 }} data-no-i18n="">{p.body}</span>
            </> : <span style={{ fontSize: 18, fontWeight: 500, opacity: 0.9 }}>Todavía no hay posts</span>}
            <span style={{ flex: 1 }} />
            <span style={{ fontSize: 14, fontWeight: 600 }}>muro</span>
            {d.count > 0 && <span style={{ position: "absolute", right: 12, bottom: 10, fontSize: 28, fontWeight: 300 }}>{d.count}</span>}
          </button>
          <button type="button" className="os-press" onClick={() => d.open("friends")} style={{ ...T("friends"), gridColumn: "span 2", gridRow: "span 2", padding: 10, textAlign: "left", display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 4, width: "100%" }}>
              {d.friends.slice(0, 6).map(f => <Face key={f.id} a={f} style={{ width: "100%", aspectRatio: "1" }} />)}
            </span>
            <span style={{ flex: 1 }} />
            <span style={{ fontSize: 14, fontWeight: 600 }}>amigos{d.friendsCount ? ` · ${d.friendsCount}` : ""}</span>
          </button>
          {d.hasMp3 && (
            <button type="button" className="os-press" onClick={() => d.open("mp3")} style={{ ...T("mp3"), gridColumn: "span 2", padding: 10, textAlign: "left", display: "flex", flexDirection: "column" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 650, minWidth: 0 }}><Svg d={D.play} s={14} fill="currentColor" /><span className="os-ell" data-no-i18n="">{songOf(d)}</span></span>
              <span style={{ flex: 1 }} />
              <span style={{ fontSize: 14, fontWeight: 600 }}>mp3</span>
            </button>
          )}
          {d.fav && (
            <button type="button" className="os-press" onClick={d.fav.toggle} aria-pressed={d.fav.liked} aria-label="Agregar a favoritos" style={{ ...btn, padding: 8, background: v.acc, color: v.onAcc, borderRadius: v.tr, display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Svg d={D.star} s={24} w={2} fill={d.fav.liked ? "currentColor" : undefined} />
              <span style={{ fontSize: 11.5, fontWeight: 600 }}>{d.fav.liked ? "favorito" : "favorito"}</span>
            </button>
          )}
          <button type="button" onClick={() => d.open("apps")} aria-label="Todas las apps" style={{ ...btn, gridColumn: own || !d.fav ? "span 2" : "span 1", border: `1.5px dashed ${v.dash}`, borderRadius: v.tr, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 8, color: v.sub, textAlign: "left" }}>
            <Svg d={D.plus} s={22} w={2} /><span style={{ fontSize: 11, fontWeight: 600 }}>app nueva</span>
          </button>
          <button type="button" className="os-press" onClick={() => d.open("board")} style={{ ...T("board"), gridColumn: "span 2", gridRow: "span 2", color: "#fff", position: "relative", overflow: "hidden" }}>
            <BoardImg b={d.board} fallback={tile("board").bg} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
            {v.live && coverPic(d.board, 1) && <img className="os-live" src={coverPic(d.board, 1)!} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
            <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "24px 10px 8px", background: "linear-gradient(180deg,transparent,rgba(0,0,0,.65))", textAlign: "left", display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 12, opacity: 0.85 }} data-no-i18n="">{boardLabel(d)}{d.board ? ` · ${d.board.imgs.length}` : ""}</span><span style={{ fontSize: 14, fontWeight: 600 }}>myboard</span>
            </span>
          </button>
          {d.notes.on && (
            <button type="button" className="os-press" onClick={() => d.open("notes")} aria-label={`Note it: ${d.notes.count} notitas`} style={{ ...T("notes"), gridColumn: "span 2", gridRow: "span 2", position: "relative", overflow: "hidden", textAlign: "left" }}>
              <NotePile notes={d.notes.list} x={30} y={14} s={114} />
              <span style={{ position: "absolute", left: 10, right: 10, bottom: 7, display: "flex", alignItems: "flex-end", zIndex: 2 }}><span style={{ fontSize: 14, fontWeight: 600, flex: 1 }}>note it</span><span style={{ fontSize: 22, fontWeight: 300, lineHeight: 1 }}>{d.notes.count}</span></span>
              {d.notes.pending > 0 && <span className="os-dot" style={{ right: 8, top: 8 }} aria-label="Notitas para aprobar" />}
            </button>
          )}
          <button type="button" className="os-press" onClick={() => d.open("apps")} style={{ ...T("apps"), gridColumn: "span 2", padding: 10, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>todas las apps</span><Svg d={D.next} s={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
function MosaicoFrame({ r, title, onClose, onFlip, own, handle, children }: FrameProps) {
  const v = mosaicoVars(r);
  return (
    <div className="os-app os-app--mos" style={{ background: v.bgApp, color: r.dark ? "#fff" : "#121216", fontFamily: v.font }}>
      <div style={{ height: 104, flex: "none", padding: "8px 10px 0 6px", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <button type="button" onClick={onClose} aria-label="Volver al inicio" style={{ ...btn, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.back} s={22} /></button>
          <span style={{ font: "600 12px var(--font-mono),monospace", opacity: 0.62 }} data-no-i18n="">{tagOf(own, handle)}</span>
          <span style={{ flex: 1 }} />
          <FlipBtn onFlip={onFlip} style={{ borderRadius: v.tr, boxShadow: `inset 0 0 0 2px ${r.dark ? "#fff" : "#121216"}` }} />
        </div>
        <div style={{ fontSize: 38, fontWeight: 300, lineHeight: 1, paddingLeft: 10, color: v.titleInk }}>{title.toLowerCase()}</div>
      </div>
      <Body r={r} panel={r.dark ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.78)"}>{children}</Body>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Kawaii
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export function kawaiiVars(r: OsResolved) {
  const { dark: night, ah, asat, grey, accHex, wp } = r, S = grey ? 0 : 1;
  const P = night
    ? { acc: hs(ah, S * Math.max(asat, 75), 66), bar: hs(ah, S * 50, 24), barInk: hs(ah, S * 90, 90), soft: hs(ah, S * 45, 15), paper: hs(ah, S * 50, 10), line: hs(ah, S * 90, 72), ink: hs(ah, S * 60, 94) }
    : { acc: accHex, bar: hs(ah, S * 85, 77), barInk: "#fff", soft: hs(ah, S * 90, 94), paper: "#fff", line: hs(ah, S * 45, 30), ink: hs(ah, S * 45, 24) };
  const s = P.soft;
  const W = wp >= 3 ? PHOTO_VEIL : night ? [
    `radial-gradient(circle,#fff 0 1px,transparent 1.5px) 0 0 / 34px 30px,radial-gradient(circle,${P.line} 0 1px,transparent 1.5px) 17px 15px / 34px 30px,linear-gradient(180deg,${hs(ah, S * 50, 6)},${hs(ah, S * 50, 14)})`,
    `linear-gradient(${P.line}33 1px,transparent 1px) 0 0 / 100% 18px,linear-gradient(90deg,${P.line}33 1px,transparent 1px) 0 0 / 18px 100%,${hs(ah, S * 50, 7)}`,
    `radial-gradient(200px 140px at 70% 25%,${hs(ah, S * 80, 50, 0.4)},transparent 70%),radial-gradient(circle,#fff 0 1px,transparent 1.5px) 0 0 / 26px 26px,${hs(ah, S * 50, 7)}`][wp] : [
    `radial-gradient(circle at 25% 25%,${P.bar} 0 3px,transparent 4px) 0 0 / 36px 36px,radial-gradient(circle at 75% 75%,#fff 0 2px,transparent 3px) 0 0 / 36px 36px,${s}`,
    `conic-gradient(${s} 25%,#fff 0 50%,${s} 0 75%,#fff 0) 0 0 / 40px 40px`,
    `radial-gradient(120px 40px at 30% 30%,#fff,transparent 70%),radial-gradient(140px 44px at 70% 70%,#fff,transparent 70%),linear-gradient(180deg,${P.bar},${s})`][wp];
  const borde = r.own.borde;
  const glow = night ? "rgba(0,0,0,.45)" : hs(ah, S * 40, 40, 0.18);
  return {
    ...P, night, wall: W,
    frame: [`0 0 0 2px ${P.line},4px 4px 0 ${P.line}`, `0 0 0 2px ${P.line},0 4px 0 ${P.line}`, `0 6px 18px ${glow}`][borde],
    frameS: [`0 0 0 2px ${P.line},3px 3px 0 ${P.line}`, `0 0 0 2px ${P.line},0 3px 0 ${P.line}`, `0 4px 12px ${glow}`][borde],
    rad: ["0", "14px", "14px"][borde], radS: ["0", "10px", "10px"][borde], radImg: ["0", "8px", "8px"][borde],
    font: ["'DotGothic16',monospace", "'Nunito',system-ui,sans-serif", "'M PLUS Rounded 1c',system-ui,sans-serif"][r.own.letra],
    deco: r.own.deco === 1,
  };
}
/** The Kawaii sticker (own SVG star, the prototype's sticker without third-party art). */
const KawaiiStar = ({ style, fill, line }: { style: React.CSSProperties; fill: string; line: string }) => (
  <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" style={{ position: "absolute", pointerEvents: "none", ...style }}>
    <path d="M20 3l4.6 10.4L36 14.6l-8.6 7.6 2.6 11.3L20 27.6 10 33.5l2.6-11.3L4 14.6l11.4-1.2z" fill={fill} stroke={line} strokeWidth="2.4" strokeLinejoin="round" />
    <circle cx="16.5" cy="19" r="1.6" fill={line} /><circle cx="23.5" cy="19" r="1.6" fill={line} /><path d="M17.5 23q2.5 2 5 0" fill="none" stroke={line} strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
export function KawaiiHome(d: OsHomeData) {
  const { r, own } = d, v = kawaiiVars(r);
  const ids: OsApp[] = d.notes.on ? ["wall", "friends", "mp3", "board", "notes", "apps"] : ["wall", "friends", "mp3", "board", "apps"];
  const label: Record<string, string> = { wall: "muro", friends: "amigos", mp3: "mp3", board: "myboard", notes: "note it", apps: "apps" };
  const box: React.CSSProperties = { ...btn, position: "absolute", background: v.paper, boxShadow: v.frame, borderRadius: v.rad, overflow: "hidden", color: v.ink };
  const bar = (h: number): React.CSSProperties => ({ height: h, width: "100%", boxSizing: "border-box", background: v.bar, color: v.barInk, display: "flex", alignItems: "center", padding: "0 6px", flex: "none" });
  const n = d.notes.on;
  const posts = d.posts.slice(0, 2);
  return (
    <div className="os-root" style={{ fontFamily: v.font, color: v.ink, background: v.wall }}>
      {v.night && <>
        <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(180deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px)", pointerEvents: "none" }} />
        <svg className="os-tw" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ position: "absolute", left: 356, top: 236 }}><path d="M7 0v14M0 7h14" stroke={v.line} strokeWidth="2" /></svg>
        <svg className="os-tw" width="10" height="10" viewBox="0 0 14 14" aria-hidden="true" style={{ position: "absolute", left: 236, top: 56, animationDelay: "-1s" }}><path d="M7 0v14M0 7h14" stroke="#fff" strokeWidth="2" /></svg>
      </>}
      <div style={{ position: "absolute", left: 10, right: 10, top: 10, height: 44, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ height: 30, padding: "0 10px", display: "flex", alignItems: "center", gap: 6, background: v.paper, boxShadow: v.frameS, borderRadius: v.radS, fontSize: 14 }} data-no-i18n=""><Svg d={D.heart} s={14} fill={v.acc} />{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" className="os-step" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, background: v.acc, color: "#fff", boxShadow: v.frameS, borderRadius: v.radS, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={18} w={2.4} /></button>}
        <FlipBtn onFlip={d.onFlip} style={{ background: v.paper, color: v.ink, boxShadow: v.frameS, borderRadius: v.radS }} />
      </div>
      <div style={{ position: "absolute", left: 6, top: 64, width: 74, display: "flex", flexDirection: "column", gap: 4 }}>
        {ids.map(id => { const i = r.icon(id, 44, v.line); return (
          <button key={id} type="button" className="os-step" onClick={() => d.open(id)} style={{ ...btn, width: 74, height: 72, color: v.ink, display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
            <span style={{ width: 44, height: 44, borderRadius: i.r, background: i.bg, boxShadow: i.sh, display: "flex", alignItems: "center", justifyContent: "center", color: i.fg }}><Svg d={i.d} s={22} /></span>
            <span style={{ fontSize: 12, background: v.paper, padding: "0 4px" }}>{label[id]}</span>
          </button>); })}
      </div>
      <button type="button" className="os-step" onClick={() => d.open("wall")} style={{ ...box, left: 88, right: 10, top: 66, height: 142, textAlign: "left", display: "flex", flexDirection: "column" }}>
        <span style={{ ...bar(24), fontSize: 13 }}><span style={{ flex: 1 }}>muro</span>{d.count > 0 && <span style={{ background: "#D9201F", color: "#fff", padding: "0 5px" }}>{d.count}</span>}</span>
        <span style={{ padding: 8, display: "flex", flexDirection: "column", gap: 8, fontSize: 13, lineHeight: 1.4, width: "100%", boxSizing: "border-box" }}>
          {posts.map((p, k) => (
            <span key={p.id} className="os-clamp2" style={{ alignSelf: k ? "flex-end" : "flex-start", maxWidth: k ? 220 : 230, padding: "5px 8px", background: k ? v.paper : v.soft, boxShadow: `0 0 0 2px ${v.line}` }} data-no-i18n="">
              <span style={{ color: v.acc }}>@{p.author.handle}</span> {p.body}</span>
          ))}
          {!posts.length && <span style={{ opacity: 0.7 }}>Todavía no hay posts</span>}
        </span>
      </button>
      <button type="button" className="os-step" onClick={() => d.open("friends")} style={{ ...box, left: 88, right: 10, top: 222, height: 90, display: "flex", flexDirection: "column" }}>
        <span style={{ ...bar(22), fontSize: 12.5 }}>amigos · {d.friendsCount}</span>
        <span style={{ flex: 1, width: "100%", boxSizing: "border-box", display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", gap: 8, padding: "7px 8px", alignItems: "center" }}>
          {d.friends.slice(0, 5).map((f, k) => <Face key={f.id} a={f} style={{ width: "100%", aspectRatio: "1", boxShadow: `0 0 0 2px ${v.line}`, animationDelay: `${-k * 0.4}s` }} />)}
        </span>
      </button>
      <button type="button" className="os-step" onClick={() => d.open("board")} style={{ ...box, left: 92, top: n ? 326 : 340, width: 140, height: n ? 212 : 172, padding: "8px 8px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, boxSizing: "border-box" }}>
        <BoardImg b={d.board} fallback={v.soft} style={{ width: 124, height: n ? 172 : 130, borderRadius: v.radImg, color: v.line }} />
        <span style={{ fontSize: 12.5, maxWidth: 124 }} className="os-ell" data-no-i18n="">myboard · {boardLabel(d)}</span>
      </button>
      {v.deco && <KawaiiStar fill={v.night ? v.acc : "#FFE066"} line={v.line} style={{ left: 204, top: n ? 312 : 326 }} />}
      {n ? <>
        <button type="button" className="os-step" onClick={() => d.open("notes")} aria-label={`Note it: ${d.notes.count} notitas`} style={{ ...box, left: 242, width: 132, top: 326, height: 132, display: "block" }}>
          <span style={{ ...bar(22), position: "absolute", left: 0, right: 0, top: 0, fontSize: 12.5, zIndex: 2 }}><span style={{ flex: 1, textAlign: "left" }}>note it · {d.notes.count}</span>{d.notes.pending > 0 && <span style={{ width: 8, height: 8, background: "#D9201F" }} aria-label="Notitas para aprobar" />}</span>
          <NotePile notes={d.notes.list} x={26} y={32} s={86} edge={v.line} />
        </button>
        <Mp3Box d={d} v={v} box={box} bar={bar} style={{ left: 242, width: 132, top: 470, height: 68 }} />
      </> : <Mp3Box d={d} v={v} box={box} bar={bar} big style={{ left: 246, right: 12, top: 340, height: 150 }} />}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 52, background: v.bar, boxShadow: `inset 0 2px 0 ${v.line}`, display: "flex", alignItems: "center", gap: 8, padding: "0 10px" }}>
        <button type="button" className="os-step" onClick={() => d.open("apps")} style={{ ...btn, height: 36, padding: "0 12px", background: v.paper, color: v.ink, fontSize: 14, boxShadow: v.frameS, borderRadius: v.radS, display: "flex", alignItems: "center", gap: 6 }}><Svg d={D.heart} s={14} fill={v.acc} />todas las apps</button>
        <span style={{ flex: 1 }} />
        {d.fav && <button type="button" className="os-step" onClick={d.fav.toggle} aria-pressed={d.fav.liked} style={{ ...btn, height: 36, padding: "0 12px", background: v.acc, color: "#fff", fontSize: 14, boxShadow: v.frameS, borderRadius: v.radS }}>{d.fav.liked ? "favorito" : "+ favorito"}</button>}
      </div>
    </div>
  );
}
function Mp3Box({ d, v, box, bar, style, big }: { d: OsHomeData; v: ReturnType<typeof kawaiiVars>; box: React.CSSProperties; bar: (h: number) => React.CSSProperties; style: React.CSSProperties; big?: boolean }) {
  if (!d.hasMp3) return null;
  return (
    <button type="button" className="os-step" onClick={() => d.open("mp3")} style={{ ...box, ...style, display: "flex", flexDirection: "column" }}>
      <span style={{ ...bar(22), fontSize: 12.5 }}>mp3</span>
      <span style={{ flex: 1, width: "100%", display: "flex", alignItems: "center", justifyContent: big ? "center" : undefined, gap: 6, fontSize: 12, padding: "0 6px", boxSizing: "border-box" }}>
        <span style={{ width: big ? 32 : 28, height: big ? 32 : 28, flex: "none", background: v.acc, boxShadow: `0 0 0 2px ${v.line}`, borderRadius: v.radS, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Svg d={d.music.playing ? D.pause : D.play} s={big ? 14 : 12} fill="currentColor" /></span>
        <span className="os-clamp2" style={{ textAlign: "left", lineHeight: 1.2 }} data-no-i18n="">{songOf(d)}</span>
      </span>
    </button>
  );
}
function KawaiiFrame({ r, title, onClose, children }: FrameProps) {
  const v = kawaiiVars(r);
  return (
    <div className="os-app os-app--kw" style={{ left: 8, right: 8, top: 60, bottom: 60, background: v.paper, boxShadow: `0 0 0 2px ${v.line},5px 5px 0 ${v.line}`, fontFamily: v.font, color: v.ink }}>
      <div style={{ height: 40, flex: "none", background: v.bar, display: "flex", alignItems: "center", paddingLeft: 8, color: v.barInk, fontSize: 15 }}>
        <span style={{ flex: 1 }}>{title.toLowerCase()}</span>
        <button type="button" onClick={onClose} aria-label="Cerrar" style={{ ...btn, width: 44, height: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ width: 26, height: 26, background: v.paper, boxShadow: `inset 0 0 0 2px ${v.line}`, color: v.line, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.close} s={12} w={4} /></span>
        </button>
      </div>
      <Body r={r} panel={v.paper} bg={v.soft}>{children}</Body>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Grilla
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export function grillaVars(r: OsResolved) {
  const { dark, ah, asat, grey, accHex, wp } = r, S = grey ? 0 : 1;
  const W = wp >= 3 ? PHOTO_VEIL : dark ? [
    `linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px) 0 0 / 100% 20px,linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px) 0 0 / 20px 100%,${hs(ah, S * 10, 3)}`,
    hs(ah, S * 10, 3), `radial-gradient(circle,${hs(ah, S * 80, 60, 0.35)} 0 1.5px,transparent 2px) 0 0 / 12px 12px,${hs(ah, S * 10, 3)}`][wp] : [
    "linear-gradient(#d8d2c4 1px,transparent 1px) 0 0 / 100% 20px,linear-gradient(90deg,#d8d2c4 1px,transparent 1px) 0 0 / 20px 100%,#f4f1ea",
    "#f4f1ea", `radial-gradient(circle,${hs(ah, S * 80, 50, 0.3)} 0 1.5px,transparent 2px) 0 0 / 12px 12px,#fff`][wp];
  const L = [1, 2, 3][r.own.linea];
  return {
    wall: W, acc: accHex, onAcc: onAccent(accHex), ink: dark ? "#ecebe8" : "#111", edge: dark ? hs(ah, S * 12, 28) : "#111", cell: dark ? hs(ah, S * 14, 7) : "#fbf9f4",
    accInk: dark ? hs(ah, S * Math.max(asat, 70), 66) : accHex, L, cw: `${((360 - 4 * L) / 3).toFixed(1)}px`,
    N: (k: number) => (r.own.numeros === 1 ? `0${k} ` : ""),
    pix: ["Silkscreen,monospace", "VT323,monospace", "'Space Mono',monospace"][r.own.letra],
  };
}
export function GrillaHome(d: OsHomeData) {
  const { r, own } = d, v = grillaVars(r), n = d.notes.on;
  const cell: React.CSSProperties = { ...btn, background: v.cell, color: v.ink, position: "relative", overflow: "hidden" };
  const nav: [string, OsApp][] = [[`${v.N(1)}muro`, "wall"], [`${v.N(2)}amigos`, "friends"], [`${v.N(6)}todas`, "apps"]];
  return (
    <div className="os-root" style={{ fontFamily: "Verdana,Tahoma,Geneva,sans-serif", color: v.ink, background: v.wall }}>
      <div style={{ position: "absolute", left: 10, right: 10, top: 10, height: 44, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ font: `13px ${v.pix}`, letterSpacing: ".02em" }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, background: v.acc, color: v.onAcc, boxShadow: `inset 0 0 0 2px ${v.edge}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={18} w={2.4} /></button>}
        <FlipBtn onFlip={d.onFlip} style={{ background: v.cell, color: v.ink, boxShadow: `inset 0 0 0 2px ${v.edge}` }} />
      </div>
      <div style={{ position: "absolute", left: 10, right: 10, top: 62, height: 524, boxSizing: "border-box", display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))",
        gridTemplateRows: `${v.cw} ${v.cw} ${v.cw} 1fr 56px`, border: `${v.L}px solid ${v.edge}`, background: v.edge, gap: v.L }}>
        <button type="button" className="os-cell" onClick={() => d.open("board")} style={{ ...cell, gridColumn: "1/3", gridRow: "1/3" }}>
          <BoardImg b={d.board} fallback={v.acc} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
          {coverPic(d.board, 1, 240) && <img src={coverPic(d.board, 1, 240)!} alt="" style={{ position: "absolute", right: 8, top: 8, width: 70, height: 88, objectFit: "cover", boxShadow: `0 0 0 2px ${v.cell},0 0 0 4px ${v.edge}`, transform: "rotate(3deg)" }} />}
          <span style={{ position: "absolute", left: 0, bottom: 0, padding: "5px 8px", background: v.cell, boxShadow: `inset 0 2px 0 ${v.edge},inset -2px 0 0 ${v.edge}`, font: `12px ${v.pix}`, textAlign: "left" }} data-no-i18n="">{v.N(3)}myboard · {boardLabel(d)}</span>
        </button>
        <button type="button" className="os-cell" onClick={() => d.open("mp3")} style={{ ...cell, gridColumn: 3, gridRow: 1, padding: 8, background: v.acc, color: v.onAcc, display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "left" }} disabled={!d.hasMp3}>
          <span style={{ font: `11px ${v.pix}` }}>{v.N(4)}mp3</span>
          <span className={`os-eq${d.music.playing ? " os-eq--on" : ""}`} style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 26 }}>{[0, -0.3, -0.6, -0.15].map((dl, k) => <span key={k} style={{ width: 6, height: "100%", background: "currentColor", animationDelay: `${dl}s` }} />)}</span>
          <span className="os-clamp2" style={{ fontSize: 11.5, fontWeight: "bold", lineHeight: 1.2 }} data-no-i18n="">{songOf(d)}</span>
        </button>
        <button type="button" className="os-cell" onClick={() => d.open("friends")} style={{ ...cell, gridColumn: 3, gridRow: 2, padding: 8, display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "left" }}>
          <span style={{ font: `11px ${v.pix}` }}>{v.N(2)}amigos</span>
          <span style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 3 }}>{d.friends.slice(0, 3).map(f => <Face key={f.id} a={f} style={{ width: "100%", aspectRatio: "1" }} />)}</span>
          <span style={{ fontSize: 11.5 }}>{d.friendsCount} {d.friendsCount === 1 ? "amigo" : "amigos"}</span>
        </button>
        <button type="button" className="os-cell" onClick={() => d.open("wall")} style={{ ...cell, gridColumn: "1/3", gridRow: "3/5", padding: "8px 10px", textAlign: "left", display: "flex", flexDirection: "column", gap: 7 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8, font: `11px ${v.pix}` }}><span style={{ flex: 1 }}>{v.N(1)}muro</span>{d.count > 0 && <span style={{ background: "#D9201F", color: "#fff", padding: "1px 6px" }}>{d.count}</span>}</span>
          {d.posts.slice(0, 2).map((p, k) => (
            <React.Fragment key={p.id}>
              {k > 0 && <span style={{ height: 1, background: v.ink, opacity: 0.2, flex: "none" }} />}
              <span style={{ display: "flex", gap: 8, fontSize: 12.5, lineHeight: 1.4 }}>
                <Face a={p.author} style={{ width: 32, height: 32, flex: "none", boxShadow: `0 0 0 1px ${v.edge}` }} />
                <span className="os-clamp3" data-no-i18n=""><b style={{ color: v.accInk }}>{p.author.handle}</b> <span style={{ opacity: 0.55 }}>· {timeAgo(p.createdAt)}</span><br />{p.body}</span>
              </span>
            </React.Fragment>
          ))}
          {!d.posts.length && <span style={{ opacity: 0.6, fontSize: 12.5 }}>Todavía no hay posts</span>}
        </button>
        {n && (
          <button type="button" className="os-cell" onClick={() => d.open("notes")} aria-label={`Note it: ${d.notes.count} notitas`} style={{ ...cell, gridColumn: 3, gridRow: 3, textAlign: "left" }}>
            <span style={{ position: "absolute", left: 8, top: 6, font: `11px ${v.pix}`, zIndex: 1 }}>{v.N(5)}note it</span>
            <NotePile notes={d.notes.list} x={20} y={26} s={80} edge={v.edge} count={d.notes.count || undefined} />
          </button>
        )}
        {d.fav ? (
          <button type="button" className="os-cell" onClick={d.fav.toggle} aria-pressed={d.fav.liked} style={{ ...cell, gridColumn: 3, gridRow: n ? "4" : "3/5", background: v.acc, color: v.onAcc, font: `14px ${v.pix}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Svg d={D.star} s={22} fill={d.fav.liked ? "currentColor" : undefined} />{d.fav.liked ? "favorito" : "+ favorito"}</button>
        ) : (
          <button type="button" className="os-cell" onClick={() => d.open("apps")} style={{ ...cell, gridColumn: 3, gridRow: n ? "4" : "3/5", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 8, opacity: 0.9, textAlign: "left" }}>
            <span style={{ font: `11px ${v.pix}` }}>{v.N(7)}app nueva</span>
            <span style={{ width: 30, height: 30, border: `2px dashed ${v.edge}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.plus} s={14} w={2.4} /></span>
          </button>
        )}
        {nav.map(([t, id]) => { const i = r.icon(id, 28, v.edge); return (
          <button key={id} type="button" className="os-cell" onClick={() => d.open(id)} style={{ ...cell, padding: "0 7px", display: "flex", alignItems: "center", gap: 7 }}>
            <span style={{ width: 28, height: 28, flex: "none", borderRadius: i.r, background: i.bg, boxShadow: i.sh, color: i.fg, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={i.d} s={15} w={2.4} /></span>
            <span style={{ font: `11px ${v.pix}`, textAlign: "left" }}>{t}</span>
          </button>); })}
      </div>
    </div>
  );
}
function GrillaFrame({ r, title, onClose, children }: FrameProps) {
  const v = grillaVars(r);
  return (
    <div className="os-app os-app--gr" style={{ left: 10, right: 10, top: 62, bottom: 10, border: `2px solid ${v.edge}`, background: v.cell, color: v.ink, fontFamily: "Verdana,Tahoma,Geneva,sans-serif" }}>
      <div style={{ height: 44, flex: "none", display: "flex", alignItems: "center", borderBottom: `2px solid ${v.edge}` }}>
        <button type="button" onClick={onClose} aria-label="Volver al inicio" style={{ ...btn, width: 44, height: 42, borderRight: `2px solid ${v.edge}`, background: v.acc, color: v.onAcc, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.back} s={18} w={2.6} /></button>
        <span style={{ paddingLeft: 10, font: `14px ${v.pix}` }}>{title.toLowerCase()}</span>
      </div>
      <Body r={r} panel={r.dark ? "rgba(255,255,255,.06)" : "#fff"}>{children}</Body>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Fotoblog
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export function fotoblogVars(r: OsResolved) {
  const { dark, ah, grey, wp } = r, S = grey ? 0 : 1;
  const P = dark
    ? { head: hs(ah, S * 60, 22), head2: hs(ah, S * 50, 40), hi: hs(ah, S * 90, 80), band: hs(ah, S * 45, 26), bandInk: hs(ah, S * 80, 92), line: hs(ah, S * 40, 32), link: hs(ah, S * 85, 72), box: "#121214", txt: "#e2e2e6", mut: "#8d8d96", rule: "#26262b" }
    : { head: hs(ah, S * 85, 30), head2: hs(ah, S * 55, 62), hi: hs(ah, S * 90, 84), band: hs(ah, S * 50, 56), bandInk: "#fff", line: hs(ah, S * 50, 56), link: hs(ah, S * 85, 32), box: "#fff", txt: "#222", mut: "#777", rule: "#e3e3e3" };
  const W = wp >= 3 ? PHOTO_VEIL : [
    `linear-gradient(45deg,rgba(255,255,255,.08) 25%,transparent 25% 75%,rgba(255,255,255,.08) 75%) 0 0 / 16px 16px,${dark ? hs(ah, S * 30, 10) : P.head2}`,
    `radial-gradient(circle,#fff 0 1px,transparent 1.5px) 0 0 / 22px 22px,radial-gradient(circle,rgba(255,255,255,.6) 0 1px,transparent 1.5px) 11px 11px / 22px 22px,${dark ? "#000" : hs(ah, S * 60, 22)}`,
    `radial-gradient(circle,#fff 0 1.2px,transparent 2px) 0 0 / 14px 14px,linear-gradient(180deg,${hs(ah, S * 80, dark ? 30 : 80)},${hs(ah, S * 80, dark ? 16 : 62)})`][wp];
  return {
    ...P, wall: W, bd: `${["1px solid ", "3px double ", "1px dashed "][r.own.borde]}${P.line}`,
    font: ["Verdana,Tahoma,Geneva,sans-serif", "Georgia,'Times New Roman',serif", "'Trebuchet MS',Tahoma,sans-serif"][r.own.letra],
    marco: r.own.marco === 1,
  };
}
export function FotoblogHome(d: OsHomeData) {
  const { r, own } = d, v = fotoblogVars(r);
  const box: React.CSSProperties = { ...btn, border: v.bd, background: v.box, textAlign: "left", display: "flex", flexDirection: "column", width: "100%" };
  const band: React.CSSProperties = { width: "100%", boxSizing: "border-box", background: v.band, color: v.bandInk, fontWeight: "bold", padding: "4px 8px" };
  const L: [string, OsApp | null][] = own
    ? [["Mi muro", "wall"], ["Mis amigos", "friends"], ["Mi MP3", "mp3"], ["Mis boards", "board"], ["Mis notitas", "notes"], ["Todas las apps", "apps"]]
    : [["Escribir en su muro", "wall"], ["Agregar a favoritos", null], ["Escuchar su MP3", "mp3"], ["Ver sus boards", "board"], ["Dejar una notita", "notes"], ["Ver sus amigos", "friends"], ["Todas las apps", "apps"]];
  const LL = L.filter(([, id]) => (d.notes.on || id !== "notes") && (d.hasMp3 || id !== "mp3") && (id !== null || !!d.fav));
  const top = d.notes.list[0];
  return (
    <div className="os-root" style={{ fontFamily: v.font, fontSize: 12.5, color: v.txt, background: v.wall, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.3)" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 58, background: v.head, display: "flex", alignItems: "center", gap: 8, padding: "0 10px 0 14px", color: "#fff", boxSizing: "border-box", borderBottom: `2px solid ${v.head2}`, zIndex: 4 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", lineHeight: 1.15, minWidth: 0 }}>
          <b style={{ font: "bold 17px Verdana,sans-serif", letterSpacing: "-.02em" }} className="os-ell" data-no-i18n="">{d.handle}<span style={{ color: v.hi }}>*</span></b>
          <span style={{ fontSize: 11, opacity: 0.85 }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        </div>
        {d.onEdit && <button type="button" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ height: 26, padding: "0 8px", background: "linear-gradient(180deg,#fff,#dcdcdc)", border: "1px solid #666", color: "#222", font: "11px Verdana,sans-serif", display: "flex", alignItems: "center", gap: 4 }}><Svg d={D.pencil} s={12} w={2.4} />editar</span></button>}
        <FlipBtn onFlip={d.onFlip} style={{ color: "#fff" }} />
      </div>
      <div className="os-scroll" style={{ position: "absolute", left: 0, right: 0, top: 58, bottom: 0, padding: 8, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 8 }}>
        <button type="button" onClick={() => d.open("board")} style={box}>
          <span style={band}>MyBoard · la última foto</span>
          <BoardImg b={d.board} fallback={v.band} style={{ width: "100%", height: 150, boxSizing: "border-box", ...(v.marco ? { padding: "6px 6px 22px", background: "#fff" } : {}) }} />
          <span style={{ padding: "5px 8px", color: v.mut, display: "flex", justifyContent: "space-between", width: "100%", boxSizing: "border-box" }}><span data-no-i18n="">board «{boardLabel(d)}»</span><span>ver el board »</span></span>
        </button>
        {d.hasMp3 && (
          <button type="button" onClick={() => d.open("mp3")} style={box}>
            <span style={band}>MP3 · {d.music.playing ? "sonando" : "en pausa"}</span>
            <span style={{ padding: 8, display: "flex", alignItems: "center", gap: 8, width: "100%", boxSizing: "border-box" }}>
              <span style={{ width: 30, height: 30, flex: "none", background: v.head, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={d.music.playing ? D.pause : D.play} s={13} fill="currentColor" /></span>
              <span style={{ flex: 1, minWidth: 0 }}><b className="os-ell" style={{ display: "block" }} data-no-i18n="">{songOf(d)}</b><span style={{ color: v.mut }}>{d.music.songs.length} {d.music.songs.length === 1 ? "tema" : "temas"} en la lista</span></span>
            </span>
          </button>
        )}
        {d.notes.on && (
          <button type="button" onClick={() => d.open("notes")} aria-label={`Note it: ${d.notes.count} notitas`} style={box}>
            <span style={band}>Note it · notitas que te dejaron ({d.notes.count})</span>
            <span style={{ padding: "10px 8px", display: "flex", gap: 12, alignItems: "center", width: "100%", boxSizing: "border-box" }}>
              <span style={{ position: "relative", width: 76, height: 70, flex: "none" }}><NotePile notes={d.notes.list} x={8} y={4} s={60} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                {top ? <span data-no-i18n=""><b style={{ color: v.link }}>{top.handle}</b> <span style={{ color: v.mut }}>{timeAgo(top.at)}</span><br />{top.body}</span> : <span style={{ color: v.mut }}>Todavía no hay notitas</span>}
                <br /><span style={{ color: v.link, textDecoration: "underline" }}>{own ? "ver la pila »" : "dejarle una notita »"}</span>
              </span>
            </span>
          </button>
        )}
        <div style={{ border: v.bd, background: v.box }}>
          <div style={band} data-no-i18n="">{own ? "Mi espacio" : `Contactar a ${d.handle}`}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            {LL.map(([t, id], k) => { const x = r.icon(id ?? "wall", 24); return (
              <button key={t} type="button" onClick={id ? () => d.open(id) : d.fav?.toggle} style={{ ...btn, gridColumn: k === LL.length - 1 && LL.length % 2 ? "span 2" : "auto", height: 44, borderTop: `1px solid ${v.rule}`, borderLeft: k % 2 ? `1px solid ${v.rule}` : 0, background: v.box, font: "12.5px Verdana,sans-serif", color: v.link, display: "flex", alignItems: "center", gap: 6, padding: "0 8px", textAlign: "left", textDecoration: "underline" }}>
                <span style={{ width: 24, height: 24, flex: "none", borderRadius: x.r, background: x.bg, boxShadow: x.sh, color: x.fg, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={id ? x.d : D.star} s={14} /></span>
                {id === null && d.fav?.liked ? "Ya es tu favorito" : t}</button>); })}
          </div>
        </div>
        <div style={{ border: v.bd, background: v.box }}>
          <div style={band}>Amigos ({d.friendsCount})</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 6, padding: 8 }}>
            {d.friends.slice(0, 4).map(f => (
              <a key={f.id} href={`/${f.handle}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, color: v.link, textDecoration: "underline", fontSize: 11.5, minWidth: 0 }}>
                <Face a={f} style={{ width: "100%", aspectRatio: "1", border: "1px solid #999", boxSizing: "border-box" }} /><span className="os-ell" style={{ maxWidth: "100%" }} data-no-i18n="">{f.handle}</span></a>
            ))}
            {!d.friends.length && <span style={{ gridColumn: "span 4", color: v.mut }}>{own ? "Elige tus mejores amigos en Amigos." : "Todavía no eligió amigos."}</span>}
          </div>
        </div>
        <button type="button" onClick={() => d.open("wall")} style={box}>
          <span style={band}>Comentarios del muro ({d.count})</span>
          {d.posts.slice(0, 2).map((p, k) => (
            <span key={p.id} style={{ padding: "6px 8px", display: "flex", gap: 8, borderBottom: k ? 0 : `1px solid ${v.rule}`, width: "100%", boxSizing: "border-box" }}>
              <Face a={p.author} style={{ width: 36, height: 36, flex: "none" }} />
              <span className="os-clamp3" data-no-i18n=""><b style={{ color: v.link }}>{p.author.handle}</b> <span style={{ color: v.mut }}>{timeAgo(p.createdAt)}</span><br />{p.body}</span>
            </span>
          ))}
          {!d.posts.length && <span style={{ padding: "6px 8px", color: v.mut }}>Todavía no hay comentarios</span>}
        </button>
        <div style={{ height: 4, flex: "none" }} />
      </div>
    </div>
  );
}
function FotoblogFrame({ r, title, onClose, children }: FrameProps) {
  const v = fotoblogVars(r);
  return (
    <div className="os-app os-app--fb" style={{ top: 58, background: v.wall, padding: 8, fontFamily: v.font, color: v.txt }}>
      <div style={{ background: v.box, border: v.bd, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ height: 44, flex: "none", background: v.band, color: v.bandInk, display: "flex", alignItems: "center", gap: 4, paddingRight: 8 }}>
          <button type="button" onClick={onClose} style={{ ...btn, height: 44, padding: "0 10px", font: "12.5px Verdana,sans-serif", color: v.bandInk, textDecoration: "underline" }}>« volver al perfil</button>
          <span style={{ flex: 1 }} /><b>{title}</b>
        </div>
        <Body r={r} panel={r.dark ? "rgba(255,255,255,.06)" : "#f6f6f6"}>{children}</Body>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Aero
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export function aeroVars(r: OsResolved) {
  const { dark, ah, grey, wp } = r, S = grey ? 0 : 1;
  const gk = [1.14, 1, 0.7][r.own.vidrio], ga = (a: number) => Math.min(0.97, a * gk).toFixed(2);
  const gloss = r.own.brillo === 1 ? "linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,.12) 13px,rgba(255,255,255,0) 14px)," : "";
  const W = wp >= 3 ? "linear-gradient(180deg,rgba(0,20,40,.2),rgba(0,20,40,.45))" : dark ? [
    `radial-gradient(circle,#fff 0 1px,transparent 1.5px) 0 0 / 46px 40px,radial-gradient(300px 140px at 75% 12%,${hs(ah, S * 80, 60, 0.35)},transparent 70%),linear-gradient(180deg,#04101f 0%,#0b2a4a 65%,#103a2a 100%)`,
    "radial-gradient(circle at 30% 70%,rgba(255,255,255,.18) 0 6px,transparent 7px) 0 0 / 70px 80px,linear-gradient(180deg,#021a26,#04394a 60%,#0a5a5a)",
    "radial-gradient(300px 140px at 30% 20%,rgba(120,255,200,.5),transparent 70%),radial-gradient(300px 160px at 80% 60%,rgba(80,140,255,.45),transparent 70%),linear-gradient(180deg,#06233a,#0c4a5e 60%,#1b6b5a)"][wp] : [
    "radial-gradient(260px 120px at 75% 15%,rgba(255,255,255,.85),transparent 70%),radial-gradient(400px 160px at 20% 105%,#7ed957,transparent 70%),linear-gradient(180deg,#2f9fe8 0%,#8fd3ff 55%,#c8f0ff 75%,#a5e07a 100%)",
    "radial-gradient(160px 160px at 80% 20%,rgba(255,255,255,.5),transparent 70%),radial-gradient(circle at 30% 70%,rgba(255,255,255,.35) 0 6px,transparent 7px) 0 0 / 70px 80px,linear-gradient(180deg,#0aa3c2,#41d6d0 55%,#c9fff3)",
    "radial-gradient(300px 140px at 30% 20%,rgba(120,255,200,.5),transparent 70%),radial-gradient(300px 160px at 80% 60%,rgba(80,140,255,.45),transparent 70%),linear-gradient(180deg,#06233a,#0c4a5e 60%,#1b6b5a)"][wp];
  return {
    wall: W, acc: hs(ah, S * 75, 40), accLight: hs(ah, S * 90, 80), accGlow: hs(ah, S * 90, 65, 0.55), accInk: dark ? hs(ah, S * 85, 72) : hs(ah, S * 75, 36),
    glass: gloss + (dark ? `linear-gradient(180deg,${hs(ah, S * 15, 50, +ga(0.86))},${hs(ah, S * 20, 20, +ga(0.8))} 26px,${hs(ah, S * 20, 15, +ga(0.76))})`
      : `linear-gradient(180deg,${hs(ah, S * 60, 92, +ga(0.84))},${hs(ah, S * 45, 78, +ga(0.64))} 26px,${hs(ah, S * 45, 72, +ga(0.56))})`),
    tInk: dark ? "#fff" : hs(ah, S * 60, 14), tGlow: dark ? "rgba(0,0,0,.6)" : "#fff",
    pane: dark ? hs(ah, S * 20, 11) : "#fff", paneInk: dark ? "#e8eef5" : "#1d2a36",
    font: ["Ubuntu,Calibri,'Droid Sans',sans-serif", "Calibri,Carlito,'Droid Sans',sans-serif", "'Droid Sans','Noto Sans',sans-serif"][r.own.letra],
  };
}
const orb = (v: ReturnType<typeof aeroVars>): React.CSSProperties => ({
  background: `radial-gradient(circle at 50% 20%,rgba(255,255,255,.95),rgba(255,255,255,0) 50%),radial-gradient(circle at 50% 100%,${v.accLight},${v.acc} 70%)`,
  boxShadow: "0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.6),0 2px 8px rgba(0,0,0,.3)", color: "#fff", borderRadius: "50%",
});
const GLASS_BTN = "linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,.3) 50%,rgba(255,255,255,.12) 51%,rgba(255,255,255,.35))";
const RED_BTN = "linear-gradient(180deg,#f0b3a4,#d96549 48%,#b93619 52%,#e0805f)";
export function AeroHome(d: OsHomeData) {
  const { r, own } = d, v = aeroVars(r), n = d.notes.on;
  const NM: Record<string, string> = { wall: "Muro", friends: "Amigos", mp3: "MP3", board: "MyBoard", notes: "Note it" };
  const dockIds: OsApp[] = n ? ["wall", "friends", "mp3", "board", "notes"] : ["wall", "friends", "mp3", "board"];
  const L: [string, OsApp, number, number, number, number][] = n
    ? [[`Muro${d.count ? ` · ${d.count}` : ""}`, "wall", 8, 62, 364, 148], [`MyBoard · ${boardLabel(d)}`, "board", 8, 218, 232, 140], ["MP3", "mp3", 248, 218, 124, 140], [`Amigos · ${d.friendsCount}`, "friends", 8, 366, 364, 80], [`Note it · ${d.notes.count}`, "notes", 8, 454, 364, 82]]
    : [[`Muro${d.count ? ` · ${d.count}` : ""}`, "wall", 8, 62, 364, 166], [`MyBoard · ${boardLabel(d)}`, "board", 8, 238, 232, 150], ["MP3", "mp3", 248, 238, 124, 150], [`Amigos · ${d.friendsCount}`, "friends", 8, 398, 364, 90]];
  const top = d.notes.list[0];
  return (
    <div className="os-root" style={{ fontFamily: v.font, color: v.paneInk, background: v.wall }}>
      <span className="os-shine" aria-hidden="true" style={{ position: "absolute", left: -60, top: 120, width: 520, height: 90, transform: "rotate(-18deg)", background: "linear-gradient(180deg,transparent,rgba(255,255,255,.55),transparent)", pointerEvents: "none" }} />
      <span className="os-bub" aria-hidden="true" style={{ left: 34, top: 560, width: 22, height: 22 }} />
      <span className="os-bub" aria-hidden="true" style={{ left: 318, top: 620, width: 14, height: 14, animationDelay: "-5s" }} />
      <div style={{ position: "absolute", left: 10, right: 10, top: 10, display: "flex", alignItems: "center", gap: 8, zIndex: 2 }}>
        <span style={{ height: 30, padding: "0 12px", borderRadius: 15, display: "flex", alignItems: "center", fontSize: 13.5, color: r.dark ? "#fff" : "#0e2236",
          background: "linear-gradient(180deg,rgba(255,255,255,.65),rgba(255,255,255,.25) 50%,rgba(255,255,255,.1) 51%,rgba(255,255,255,.3))", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.7),0 0 0 1px rgba(0,0,0,.25)" }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" className="os-press" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, ...orb(v), display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={18} w={2.4} /></button>}
        <FlipBtn onFlip={d.onFlip} style={orb(v)} />
      </div>
      {L.map(([t, id, x, y, w, h]) => {
        const ic = r.icon(id, 16);
        if (id === "mp3" && !d.hasMp3) return null;
        return (
          <div key={id} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 8, padding: "0 5px 5px", boxSizing: "border-box", background: v.glass,
            boxShadow: "0 0 0 1px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.55),0 8px 22px rgba(0,30,60,.35)", display: "flex", flexDirection: "column" }}>
            <div style={{ height: 28, flex: "none", display: "flex", alignItems: "center", gap: 6, paddingLeft: 3 }}>
              <span style={{ width: 16, height: 16, borderRadius: ic.r, background: ic.bg === "transparent" ? "rgba(255,255,255,.5)" : ic.bg, boxShadow: ic.sh, display: "flex", alignItems: "center", justifyContent: "center", color: ic.fg }}><Svg d={ic.d} s={10} w={3} /></span>
              <span style={{ flex: 1, fontSize: 13, color: v.tInk, textShadow: `0 0 8px ${v.tGlow},0 0 2px ${v.tGlow}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} data-no-i18n="">{t}</span>
              <span aria-hidden="true" style={{ display: "flex", height: 18, borderRadius: "0 0 4px 4px", overflow: "hidden", boxShadow: "0 0 0 1px rgba(0,0,0,.5)", alignSelf: "flex-start" }}>
                <span style={{ width: w < 200 ? 0 : 24, background: GLASS_BTN, boxShadow: "inset -1px 0 0 rgba(0,0,0,.25)" }} />
                <span style={{ width: w < 200 ? 30 : 40, background: RED_BTN, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Svg d={D.close} s={9} w={4} /></span>
              </span>
            </div>
            <button type="button" onClick={() => d.open(id)} aria-label={`Abrir ${NM[id]}`} style={{ ...btn, flex: 1, minHeight: 0, borderRadius: 2, background: v.pane, boxShadow: "0 0 0 1px rgba(0,0,0,.4)", color: v.paneInk, textAlign: "left", overflow: "hidden", display: "flex", flexDirection: "column" }}>
              {id === "wall" && <span style={{ display: "flex", flexDirection: "column", gap: 9, padding: "9px 10px", fontSize: 13.5, lineHeight: 1.4 }}>
                {d.posts.slice(0, 2).map(p => <span key={p.id} style={{ display: "flex", gap: 8 }}><Face a={p.author} style={{ width: 30, height: 30, borderRadius: 4, flex: "none", boxShadow: "0 0 0 1px rgba(0,0,0,.2)" }} />
                  <span className="os-clamp2" data-no-i18n=""><b style={{ color: v.accInk }}>@{p.author.handle}</b> {p.body}</span></span>)}
                {!d.posts.length && <span style={{ opacity: 0.65 }}>Todavía no hay posts</span>}
              </span>}
              {id === "board" && <span style={{ flex: 1, display: "grid", gridTemplateColumns: "2fr 1fr", gridTemplateRows: "1fr 1fr", gap: 2, padding: 2, minHeight: 0, width: "100%", boxSizing: "border-box" }}>
                <BoardImg b={d.board} k={0} fallback={v.accLight} style={{ gridRow: "span 2", width: "100%", height: "100%" }} />
                <BoardImg b={d.board} k={1} size={240} fallback={v.pane} style={{ width: "100%", height: "100%" }} />
                <BoardImg b={d.board} k={2} size={240} fallback={v.pane} style={{ width: "100%", height: "100%" }} />
              </span>}
              {id === "mp3" && <span style={{ flex: 1, width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, background: "linear-gradient(180deg,#0d2238,#1c4a73)", color: "#fff", fontSize: 12.5, textAlign: "center", padding: "0 6px", boxSizing: "border-box" }}>
                <span style={{ width: 46, height: 46, borderRadius: "50%", background: "radial-gradient(circle at 50% 18%,rgba(255,255,255,.9),rgba(255,255,255,0) 50%),radial-gradient(circle at 50% 100%,#a6f06a,#2f8a1c 70%)", boxShadow: "0 0 0 1px rgba(0,0,0,.5),0 0 14px rgba(120,230,90,.5)", display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={d.music.playing ? D.pause : D.play} s={18} fill="#fff" /></span>
                <span className="os-clamp2" data-no-i18n="">{songOf(d)}</span></span>}
              {id === "friends" && <span style={{ flex: 1, width: "100%", boxSizing: "border-box", display: "grid", gridTemplateColumns: "repeat(6,minmax(0,1fr))", gap: 6, padding: 8, alignItems: "center" }}>
                {d.friends.slice(0, 6).map(f => <Face key={f.id} a={f} style={{ width: "100%", aspectRatio: "1", borderRadius: r.icon("friends", 40).r, boxShadow: "0 0 0 1px rgba(0,0,0,.25)" }} />)}
                {!d.friends.length && <span style={{ gridColumn: "span 6", opacity: 0.65, fontSize: 13 }}>{own ? "Elige tus mejores amigos" : "Todavía no eligió amigos"}</span>}
              </span>}
              {id === "notes" && <span style={{ flex: 1, width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 10, padding: "0 10px", fontSize: 13, lineHeight: 1.35 }}>
                <span style={{ position: "relative", width: 96, height: 50, flex: "none" }}><NotePile notes={d.notes.list} x={46} y={6} s={38} /></span>
                <span style={{ textAlign: "left", minWidth: 0 }} className="os-clamp2">{top ? <span data-no-i18n=""><b style={{ color: v.accInk }}>@{top.handle}</b> {top.body}</span> : "Todavía no hay notitas"}<br />
                  <span style={{ opacity: 0.65 }}>{own ? (d.notes.pending ? `${d.notes.pending} para aprobar · ver la pila` : "ver la pila") : "deja una notita"}</span></span>
              </span>}
            </button>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 56, background: "linear-gradient(180deg,rgba(90,100,112,.85),rgba(28,34,42,.92) 50%,rgba(8,12,16,.95))", boxShadow: "inset 0 1px 0 rgba(255,255,255,.4),0 -1px 0 rgba(0,0,0,.5)", display: "flex", alignItems: "center", gap: 6, padding: "0 10px" }}>
        <button type="button" className="os-press" onClick={() => d.open("apps")} aria-label="Todas las apps" style={{ ...btn, width: 48, height: 48, flex: "none", borderRadius: "50%", background: `radial-gradient(circle at 50% 18%,rgba(255,255,255,.9),rgba(255,255,255,0) 50%),radial-gradient(circle at 50% 100%,${v.accLight},${v.acc} 65%,#0b1c2c)`, boxShadow: `0 0 0 1px rgba(0,0,0,.6),0 0 12px ${v.accGlow}`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Svg d={D.apps} s={20} /></button>
        {dockIds.filter(id => id !== "mp3" || d.hasMp3).map(id => { const x = r.icon(id, 40); return (
          <button key={id} type="button" className="os-press" onClick={() => d.open(id)} aria-label={NM[id]} style={{ ...btn, width: 44, height: 44, borderRadius: x.r, background: x.bg, boxShadow: x.sh, display: "flex", alignItems: "center", justifyContent: "center", color: x.fg }}><Svg d={x.d} s={20} /></button>); })}
        <span style={{ flex: 1 }} />
        {d.fav && <button type="button" className="os-press" onClick={d.fav.toggle} aria-pressed={d.fav.liked} style={{ ...btn, height: 36, padding: "0 10px", borderRadius: 6, background: "linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,.12) 50%,rgba(255,255,255,.04) 51%,rgba(255,255,255,.16))", boxShadow: "0 0 0 1px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.3)", color: "#fff", font: "500 13px Ubuntu,Calibri,sans-serif", display: "flex", alignItems: "center", gap: 5 }}><Svg d={D.star} s={13} w={2.4} fill={d.fav.liked ? "currentColor" : undefined} />Favorito</button>}
      </div>
    </div>
  );
}
function AeroFrame({ r, title, onClose, children }: FrameProps) {
  const v = aeroVars(r);
  return (
    <div className="os-app os-app--av" style={{ left: 6, right: 6, top: 6, bottom: 62, borderRadius: 8, padding: "0 6px 6px", background: v.glass, fontFamily: v.font, color: v.paneInk,
      backdropFilter: "blur(14px) saturate(140%)", WebkitBackdropFilter: "blur(14px) saturate(140%)",
      boxShadow: "0 0 0 1px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.55),0 14px 34px rgba(0,20,40,.5)" }}>
      <div style={{ height: 40, flex: "none", display: "flex", alignItems: "center", paddingLeft: 6 }}>
        <span style={{ flex: 1, fontSize: 15, color: v.tInk, textShadow: `0 0 8px ${v.tGlow},0 0 2px ${v.tGlow}` }}>{title}</span>
        <span style={{ display: "flex", height: 22, borderRadius: "0 0 5px 5px", overflow: "hidden", boxShadow: "0 0 0 1px rgba(0,0,0,.5)", alignSelf: "flex-start" }}>
          <button type="button" onClick={onClose} aria-label="Minimizar" style={{ ...btn, width: 44, height: 22, background: GLASS_BTN, boxShadow: "inset -1px 0 0 rgba(0,0,0,.25)" }} />
          <button type="button" onClick={onClose} aria-label="Cerrar" style={{ ...btn, width: 52, height: 22, background: RED_BTN, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.close} s={11} w={4} /></button>
        </span>
      </div>
      <div style={{ flex: 1, minHeight: 0, borderRadius: 2, overflow: "hidden", background: v.pane, boxShadow: "0 0 0 1px rgba(0,0,0,.4)", display: "flex", flexDirection: "column" }}>
        <Body r={r} panel={r.dark ? "rgba(255,255,255,.06)" : "#f3f7fb"}>{children}</Body>
      </div>
    </div>
  );
}

// ── Frames ────────────────────────────────────────────────────────────────────────────────────────────────────────
interface FrameProps { r: OsResolved; title: string; own: boolean; handle: string; onClose: () => void; onFlip: () => void; children: React.ReactNode }
/** The app's inside: today's app components, with the theme's ink and panels (pocket.css reads these variables). */
function Body({ r, panel, bg, children }: { r: OsResolved; panel: string; bg?: string; children: React.ReactNode }) {
  const ink = frameInkOf(r.layout, r);
  const light = toHsl(ink)[2] < 50;
  return (
    <div className={`os-body ${light ? "pk-t-light" : "pk-t-dark"}`} style={{
      background: bg, ["--pk-ink" as string]: ink, ["--pk-ink2" as string]: `color-mix(in srgb, ${ink} 64%, transparent)`, ["--pk-panel" as string]: panel,
      ["--pk-line" as string]: light ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.12)", ["--pk-accent" as string]: r.accHex, color: ink,
    }}>{children}</div>
  );
}
/** The ink of an open app's inside, per theme (today's apps read it: the wall's text, Fragmentos). */
export function frameInkOf(l: OsLayout, r: OsResolved): string {
  const S = r.grey ? 0 : 1;
  return l === "mosaico" ? (r.dark ? "#F5F5F7" : "#17151C") : l === "kawaii" ? (r.dark ? hslHex(r.ah, S * 60, 94) : hslHex(r.ah, S * 45, 24)) : l === "grilla" ? grillaVars(r).ink
    : l === "fotoblog" ? fotoblogVars(r).txt : aeroVars(r).paneInk;
}
export const FRAMES: Record<OsLayout, (p: FrameProps) => React.ReactElement> = { mosaico: MosaicoFrame, kawaii: KawaiiFrame, grilla: GrillaFrame, fotoblog: FotoblogFrame, aero: AeroFrame };
export const HOMES: Record<OsLayout, (d: OsHomeData) => React.ReactElement> = { mosaico: MosaicoHome, kawaii: KawaiiHome, grilla: GrillaHome, fotoblog: FotoblogHome, aero: AeroHome };

/** Personalizar › Fondo: the swatch of each wallpaper (the same CSS the theme draws). */
export function wallpaperSwatches(l: OsLayout, r: OsResolved): { name: string; css: string }[] {
  const names = wallpaperNames(l, r.dark);
  const css = (wp: number) => {
    const x = { ...r, wp };
    return l === "mosaico" ? mosaicoVars(x).bg : l === "kawaii" ? kawaiiVars(x).wall : l === "grilla" ? grillaVars(x).wall : l === "fotoblog" ? fotoblogVars(x).wall : aeroVars(x).wall;
  };
  const out = names.slice(0, l === "mosaico" ? 2 : 3).map((name, k) => ({ name, css: css(k) }));
  out.push({ name: "Tu foto", css: "linear-gradient(160deg,#ffd6f0,#b98bff 45%,#3b2a6b)" });
  return out;
}
