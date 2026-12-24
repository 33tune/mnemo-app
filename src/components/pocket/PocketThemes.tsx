"use client";
/**
 * Pocket OS 2 (2026-12-17): the 5 new «temas» of the back — Mosaico, Kawaii, Grilla, Fotoblog, Aero — ported from the
 * design canvas (docs/pocket-os-2/prototipos/Os*.dc.html) on real data. Dock is PocketOS's own Inicio. Every theme has
 * the same apps (Muro, Amigos, MP3, MyBoard, Note it, Todas las apps); only the Inicio and the frame of an open app
 * change. The theme's name is never printed on the back. Animations: transform / opacity only, off with reduced motion
 * (pocket-os.css).
 *
 * Widgets and slots: each theme has fixed SLOTS, from big to small; the Inicio's ORDER (card.pocket.ord, the same for
 * every theme, orderFor) says which widget goes in each. A theme draws only its slot's frame (bar, band, window…);
 * what is inside is WidgetBody, one for all themes, which adapts to the slot's size. A new app becomes a widget of
 * every theme by joining WIDGETS (pocketOs.ts) and WidgetBody.
 *
 * Pocket libre (2026-12-24): once the owner moves something (`free`), the slots give way to the Stage (PocketFree.tsx):
 * the same frames at any place and size, plus stickers and notes. Each theme gives its area and how it draws a tile.
 */
import React, { useEffect } from "react";
import type { PostAuthor } from "@/lib/wall";
import type { WallState } from "@/hooks/useWall";
import type { Note } from "@/lib/noteIt";
import { timeAgo } from "@/lib/comments";
import { avatarSrc } from "@/lib/thumbImages";
import { boardPic, coverOf, type Board } from "@/lib/myBoard";
import { readableOn } from "@/lib/wall";
import { hs, hslHex, onAccent, toHsl, wallpaperNames, type OsApp, type OsLayout, type OsResolved, type PocketWidget } from "@/lib/pocketOs";
import type { Music } from "./PocketMp3";
import { NotePile } from "./PocketNotes";
import { Stage, type FreeCtl, type Tile } from "./PocketFree";
import { PocketDock, type DockKind } from "./PocketDock";
import { ShelfWidget } from "./Shelf";
import MiniPlayer from "./MiniPlayer";
import type { Shelf } from "@/lib/shelf";

export type OsScreen = OsApp;
export interface OsHomeData {
  /** The apps visits do not see (the owner only). */
  hide?: readonly string[];
  r: OsResolved; own: boolean; handle: string;
  posts: WallState["posts"]; count: number;
  friends: PostAuthor[]; friendsCount: number;
  music: Music; hasMp3: boolean;
  notes: { on: boolean; list: Note[]; count: number; pending: number };
  board: Board | null | undefined;
  shelf?: Shelf;
  /** The widgets shown, in the Inicio's order (big slot first). */
  order: PocketWidget[];
  /** The owner's own arrangement and decoration; without it, the theme's slots. */
  free?: FreeCtl;
  /** Every app there is now: what the dock offers. */
  apps: readonly string[];
  onLeave?: (what: "note" | "sticker") => void;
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
// Widgets: one body for every theme, sized by its slot
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export const WIDGET_NAME: Record<PocketWidget, string> = { wall: "Muro", friends: "Amigos", mp3: "MP3", board: "MyBoard", notes: "Note it", shelf: "Intereses" };
const WL: Record<PocketWidget, string> = { wall: "muro", friends: "amigos", mp3: "mp3", board: "myboard", notes: "note it", shelf: "intereses" };
/** A theme's tokens for what is inside a widget. */
export interface Tok {
  ink: string; acc: string;
  faceR?: number | string; faceSh?: string;
  /** Mosaico's big Muro: the newest post, big. */
  hero?: boolean;
  /** Kawaii: posts as speech bubbles. */
  bubble?: { a: string; b: string; edge: string };
  /** The MP3's play button. */
  play?: React.CSSProperties;
  eq?: boolean;
  pileEdge?: string; pileCount?: boolean;
  /** Fotoblog: names under the friends. */
  names?: boolean;
  /** Mosaico: the board crossfades its two newest pictures. */
  live?: boolean;
  fs?: number;
}
const fill: React.CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", boxSizing: "border-box" };

/** What a widget shows inside a slot of w × h px (its parent is positioned and that size). */
export function WidgetBody({ id, d, w, h, t }: { id: PocketWidget; d: OsHomeData; w: number; h: number; t: Tok }) {
  const fs = t.fs ?? 13;
  if (id === "wall") {
    const p = d.posts[0];
    if (t.hero && w >= 300 && h >= 130) {
      return (
        <span style={{ ...fill, padding: "12px 12px 34px", display: "flex", flexDirection: "column", color: t.ink, textAlign: "left" }}>
          {p ? <>
            <span style={{ font: "500 12px var(--font-mono),monospace", opacity: 0.85 }} data-no-i18n="">@{p.author.handle} · {timeAgo(p.createdAt)}</span>
            <span className={h >= 200 ? "os-clamp3" : "os-clamp2"} style={{ fontSize: 20, fontWeight: 500, lineHeight: 1.25, marginTop: 6, maxWidth: 320 }} data-no-i18n="">{p.body}</span>
          </> : <span style={{ fontSize: 18, fontWeight: 500, opacity: 0.9 }}>Todavía no hay posts</span>}
        </span>
      );
    }
    const n = Math.max(1, Math.floor((h - 10) / (t.bubble ? 46 : 52)));
    const posts = d.posts.slice(0, n);
    return (
      <span style={{ ...fill, padding: "8px 9px", display: "flex", flexDirection: "column", gap: 8, fontSize: fs, lineHeight: 1.38, color: t.ink, textAlign: "left" }}>
        {posts.map((q, k) => t.bubble
          ? <span key={q.id} className="os-clamp2" style={{ flex: "none", alignSelf: k % 2 ? "flex-end" : "flex-start", maxWidth: "88%", padding: "5px 8px", background: k % 2 ? t.bubble.b : t.bubble.a, boxShadow: `0 0 0 2px ${t.bubble.edge}` }} data-no-i18n="">
              <span style={{ color: t.acc }}>@{q.author.handle}</span> {q.body}</span>
          : <span key={q.id} style={{ display: "flex", gap: 8, flex: "none" }}>
              <Face a={q.author} style={{ width: 30, height: 30, flex: "none", borderRadius: t.faceR, boxShadow: t.faceSh }} />
              <span className="os-clamp2" data-no-i18n=""><b style={{ color: t.acc }}>@{q.author.handle}</b> {q.body}</span>
            </span>)}
        {!posts.length && <span style={{ opacity: 0.65 }}>Todavía no hay posts</span>}
      </span>
    );
  }
  if (id === "friends") {
    const cols = w >= 300 ? 6 : w >= 170 ? 4 : 3, gap = 6, pad = 8;
    const cell = (w - 2 * pad - (cols - 1) * gap) / cols, row = cell + (t.names ? 16 : 0);
    const rows = Math.max(1, Math.floor((h - 2 * pad + gap) / (row + gap)));
    const list = d.friends.slice(0, cols * rows);
    return (
      <span style={{ ...fill, padding: pad, display: "grid", gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gap, alignContent: "center", color: t.ink }}>
        {list.map(f => (
          <span key={f.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, minWidth: 0, fontSize: 11 }}>
            <Face a={f} style={{ width: "100%", aspectRatio: "1", borderRadius: t.faceR, boxShadow: t.faceSh }} />
            {t.names && <span className="os-ell" style={{ maxWidth: "100%", color: t.acc, textDecoration: "underline" }} data-no-i18n="">{f.handle}</span>}
          </span>
        ))}
        {!list.length && <span style={{ gridColumn: `span ${cols}`, opacity: 0.65, fontSize: fs, textAlign: "center" }}>{d.own ? "Elige tus mejores amigos" : "Todavía no eligió amigos"}</span>}
      </span>
    );
  }
  if (id === "mp3") {
    const tall = h >= 96 && w < 220;
    const ps = tall ? 46 : Math.max(26, Math.min(38, h - 16));
    const songs = d.music.songs.length;
    return (
      <span style={{ ...fill, padding: "0 10px", display: "flex", flexDirection: tall ? "column" : "row", alignItems: "center", justifyContent: "center", gap: tall ? 7 : 9, color: t.ink, textAlign: tall ? "center" : "left" }}>
        <span style={{ width: ps, height: ps, flex: "none", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: t.acc, color: onAccent(toHex(t.acc)), ...t.play }}>
          <Svg d={d.music.playing ? D.pause : D.play} s={Math.round(ps * 0.4)} fill="currentColor" />
        </span>
        <span style={{ minWidth: 0, flex: tall ? undefined : 1, display: "flex", flexDirection: "column", alignItems: tall ? "center" : "flex-start", gap: 3 }}>
          <span className="os-clamp2" style={{ fontWeight: 700, fontSize: fs - 0.5, lineHeight: 1.22 }} data-no-i18n="">{songOf(d)}</span>
          {t.eq && <span className={`os-eq${d.music.playing ? " os-eq--on" : ""}`} aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 16 }}>{[0, -0.3, -0.6, -0.15].map((dl, k) => <span key={k} style={{ width: 5, height: "100%", background: "currentColor", animationDelay: `${dl}s` }} />)}</span>}
          {!t.eq && h >= 60 && songs > 0 && <span style={{ fontSize: fs - 1.5, opacity: 0.7 }}>{songs} {songs === 1 ? "tema" : "temas"}</span>}
        </span>
      </span>
    );
  }
  if (id === "shelf") return <ShelfWidget shelf={d.shelf} w={w} h={h} own={d.own} />;
  if (id === "board") {
    const many = w >= 200 && h >= 110 && (d.board ? coverOf(d.board).length : 0) >= 3;
    if (many) {
      return (
        <span style={{ ...fill, display: "grid", gridTemplateColumns: "2fr 1fr", gridTemplateRows: "1fr 1fr", gap: 2 }}>
          <BoardImg b={d.board} k={0} fallback={t.acc} style={{ gridRow: "span 2", width: "100%", height: "100%" }} />
          <BoardImg b={d.board} k={1} size={240} fallback={t.acc} style={{ width: "100%", height: "100%" }} />
          <BoardImg b={d.board} k={2} size={240} fallback={t.acc} style={{ width: "100%", height: "100%" }} />
        </span>
      );
    }
    const next = t.live ? coverPic(d.board, 1) : null;
    return (
      <span style={fill}>
        <BoardImg b={d.board} fallback={t.acc} size={400} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        {next && <img className="os-live" src={next} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
      </span>
    );
  }
  // notes
  const wide = w > 2.2 * h && w > 180;
  const top = d.notes.list[0];
  if (wide) {
    const s = Math.max(30, Math.min(h - 18, 76));
    return (
      <span style={{ ...fill, display: "flex", alignItems: "center", gap: 10, padding: "0 10px", color: t.ink, fontSize: fs, lineHeight: 1.35, textAlign: "left" }}>
        <span style={{ position: "relative", width: s + 26, height: s + 8, flex: "none" }}><NotePile notes={d.notes.list} x={12} y={6} s={s} edge={t.pileEdge} /></span>
        <span style={{ minWidth: 0 }}>
          <span className="os-clamp2">{top ? <span data-no-i18n=""><b style={{ color: t.acc }}>@{top.handle}</b> {top.body}</span> : "Todavía no hay notitas"}</span>
          <span style={{ display: "block", opacity: 0.65 }}>{d.own ? (d.notes.pending ? `${d.notes.pending} para aprobar · ver la pila` : "ver la pila") : "deja una notita"}</span>
        </span>
      </span>
    );
  }
  const s = Math.max(30, Math.round(Math.min(h - 20, w - 34, 124)));
  return (
    <span style={fill}>
      <NotePile notes={d.notes.list} x={Math.round((w - s) / 2)} y={Math.round((h - s) / 2) + 3} s={s} edge={t.pileEdge} count={t.pileCount ? d.notes.count || undefined : undefined} />
    </span>
  );
}
/** The accent as hex for onAccent (themes pass hex or hsl()). */
const toHex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#777777");

/** A theme's slot: its frame, the widget, and the tap layer that opens the app. */
function Slot({ id, d, style, className, label, children }: { id: PocketWidget; d: OsHomeData; style: React.CSSProperties; className?: string; label?: string; children: React.ReactNode }) {
  return (
    <div className={`os-slot${className ? ` ${className}` : ""}`} style={style} data-slot={id}>
      {children}
      <button type="button" className="os-cover" data-no-i18n="" aria-label={`Abrir ${label ?? WIDGET_NAME[id]}`} onClick={() => d.open(id)} />
    </div>
  );
}
/** Pocket libre: a widget at its smallest = the app's icon and its name. */
function FreeIcon({ id, d, w, h, edge, label }: { id: PocketWidget; d: OsHomeData; w: number; h: number; edge?: string; label?: React.CSSProperties }) {
  const z = Math.round(Math.max(26, Math.min(w - 8, h - 20, 56))), i = d.r.icon(id, z, edge);
  return (
    <span style={{ ...fill, overflow: "visible", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
      <span style={{ position: "relative", width: z, height: z, flex: "none", borderRadius: i.r, background: i.bg, boxShadow: i.sh, color: i.fg, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Svg d={i.d} s={Math.round(z * 0.5)} />
        {id === "notes" && d.notes.pending > 0 && <span className="os-dot" style={{ right: -2, top: -2 }} aria-label="Notitas para aprobar" />}
      </span>
      <span style={{ fontSize: 12, lineHeight: "15px", whiteSpace: "nowrap", padding: "0 4px", ...label }}>{WL[id]}</span>
    </span>
  );
}
/** The theme's hidden apps (PocketDock) with the theme's own icons. */
function HomeDock({ d, kind, vars, size, low, tile }: { d: OsHomeData; kind: DockKind; vars: Record<string, string>; size: number; low?: boolean; tile?: boolean }) {
  return <PocketDock kind={kind} vars={vars} handle={d.handle} open={id => d.open(id as OsScreen)} onFlip={d.onFlip} onEdit={d.onEdit} fav={d.fav} onLeave={d.onLeave}
    apps={(Object.keys(WIDGET_NAME) as PocketWidget[]).filter(id => d.apps.includes(id)).map(id => {
      const i = d.r.icon(id, tile ? 84 : size, vars["--pd-line"]);
      return { id, hid: d.hide?.includes(id), label: (low ? WL : WIDGET_NAME)[id], n: countOf(d, id) || undefined, style: tile ? { background: i.bg, color: i.fg, boxShadow: i.sh } : undefined,
        icon: tile ? <Svg d={i.d} s={size} w={1.9} /> : <span style={{ width: size, height: size, borderRadius: i.r, background: i.bg, boxShadow: i.sh, color: i.fg, display: "grid", placeItems: "center" }}><Svg d={i.d} s={size * 0.52} /></span> };
    })} />;
}
/** MP3 and Note it have no frame or name in any theme: the player itself, and the loose pile (as in the room). */
export function bareTile(d: OsHomeData, tile: (id: PocketWidget, w: number, h: number, icon: boolean) => Tile) {
  return (id: PocketWidget, w: number, h: number, icon: boolean): Tile => {
    if (icon || (id !== "mp3" && id !== "notes")) return tile(id, w, h, icon);
    if (id === "mp3") return { className: "pf-tile--bare", live: true, body: <MiniPlayer music={d.music} w={w} h={h} open={() => d.open("mp3")} /> };
    const s = Math.round(Math.max(30, Math.min((h - 10) / 1.18, (w - 4) / 1.36)));
    return { className: "pf-tile--bare", body: <>
      <NotePile notes={d.notes.list} x={Math.round((w - s) / 2)} y={Math.round((h - s) / 2) + 2} s={s} />
      {d.notes.pending > 0 && <span className="os-dot" style={{ right: 4, top: 4 }} aria-label="Notitas para aprobar" />}
    </> };
  };
}
const nameOf = (id: PocketWidget) => WIDGET_NAME[id];
/** The count shown next to a widget's name. */
const countOf = (d: OsHomeData, id: PocketWidget) => (id === "wall" ? d.count : id === "friends" ? d.friendsCount : id === "notes" ? d.notes.count : id === "board" ? d.board?.imgs.length ?? 0 : id === "shelf" ? d.shelf?.items.length ?? 0 : 0);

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
    bgApp: dark ? (wp === 1 ? hs(ah, S * 45, 10) : "#0B0B0D") : "#F2F2F4", titleInk: dark ? hs(ah, S * 80, 76) : readableOn(accHex, "#F2F2F4"),
    gap: ["2px", "6px", "12px"][r.own.sep], live: r.own.vivos === 1,
    font: ["var(--font-sans),system-ui,sans-serif", "'Space Grotesk',system-ui,sans-serif", "Ubuntu,system-ui,sans-serif"][r.own.letra],
  };
}
export function MosaicoHome(d: OsHomeData) {
  const { r, own } = d, v = mosaicoVars(r);
  const g = parseInt(v.gap, 10), cw = (356 - 3 * g) / 4, rh = 84;
  // Slots, big to small: L 4×2 · M 2×2 · S 2×1 · then M 2×2 (an odd last one is 4×1).
  const rest = d.order.slice(3);
  const span = (k: number): [number, number] => k === 0 ? [4, 2] : k === 1 ? [2, 2] : k === 2 ? [2, 1] : rest.length % 2 && k === d.order.length - 1 ? [4, 1] : [2, 2];
  const tileOf = (id: OsApp) => r.icon(id, 84);
  const tile = (id: PocketWidget, w: number, h: number): Tile => {
    const t = tileOf(id);
    const bleed = id === "board" || (id === "notes" && h >= 120), hero = id === "wall" && w >= 300 && h >= 130;
    const tok: Tok = { ink: t.fg, acc: id === "board" ? t.bg : t.fg, faceR: 0, hero: true, live: v.live, play: { background: "transparent", boxShadow: `inset 0 0 0 2px ${t.fg}`, color: t.fg } };
    const n = countOf(d, id);
    return {
      style: { overflow: "hidden", background: t.bg, borderRadius: v.tr, boxShadow: t.sh, color: id === "board" ? "#fff" : t.fg },
      body: <>
        {bleed ? <WidgetBody id={id} d={d} w={w} h={h} t={tok} />
          : <span style={hero ? fill : { position: "absolute", left: 4, right: 4, top: 6, bottom: 26 }}>
              <WidgetBody id={id} d={d} w={hero ? w : w - 8} h={hero ? h : h - 32} t={tok} /></span>}
        {id === "board"
          ? <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "24px 10px 8px", background: "linear-gradient(180deg,transparent,rgba(0,0,0,.65))", textAlign: "left", display: "flex", flexDirection: "column" }}>
              <span className="os-ell" style={{ fontSize: 12, opacity: 0.85 }} data-no-i18n="">{boardLabel(d)}{d.board ? ` · ${d.board.imgs.length}` : ""}</span><span style={{ fontSize: 14, fontWeight: 600 }}>myboard</span>
            </span>
          : <span style={{ position: "absolute", left: 10, right: 10, bottom: 7, display: "flex", alignItems: "flex-end", zIndex: 2 }}>
              <span style={{ fontSize: 14, fontWeight: 600, flex: 1 }}>{WL[id]}</span>
              {n > 0 && id !== "mp3" && <span style={{ fontSize: hero ? 28 : 22, fontWeight: 300, lineHeight: 1 }}>{n}</span>}
            </span>}
        {id === "notes" && d.notes.pending > 0 && <span className="os-dot" style={{ right: 8, top: 8 }} aria-label="Notitas para aprobar" />}
      </>,
    };
  };
  const widget = (id: PocketWidget, k: number) => {
    const [c, rw] = span(k), t = tile(id, c * cw + (c - 1) * g, rw * rh + (rw - 1) * g);
    return <Slot key={id} id={id} d={d} className="os-press" style={{ ...t.style, position: "relative", gridColumn: `span ${c}`, gridRow: `span ${rw}` }}>{t.body}</Slot>;
  };
  const appsTile = (wide: boolean) => (
    <button key="apps" type="button" className="os-press" onClick={() => d.open("apps")} style={{ ...btn, background: tileOf("apps").bg, borderRadius: v.tr, boxShadow: tileOf("apps").sh, color: tileOf("apps").fg, gridColumn: `span ${wide ? 4 : 2}`, padding: 10, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>todas las apps</span><Svg d={D.next} s={18} />
    </button>
  );
  const favTile = d.fav && (
    <button key="fav" type="button" className="os-press" onClick={d.fav.toggle} aria-pressed={d.fav.liked} aria-label="Agregar a favoritos" style={{ ...btn, gridColumn: "span 2", padding: 10, background: v.acc, color: v.onAcc, borderRadius: v.tr, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{d.fav.liked ? "favorito" : "+ favorito"}</span><Svg d={D.star} s={22} w={2} fill={d.fav.liked ? "currentColor" : undefined} />
    </button>
  );
  const cells: React.ReactNode[] = [];
  d.order.forEach((id, k) => { cells.push(widget(id, k)); if (k === Math.min(2, d.order.length - 1)) cells.push(own || !favTile ? appsTile(false) : favTile); });
  if (!own && favTile) cells.push(appsTile(true));
  return (
    <div className="os-root" style={{ fontFamily: v.font, color: v.ink, background: v.bg }}>
      {!d.free && <div className="pf-head" style={{ position: "absolute", left: 14, right: 10, top: 10, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ font: "600 12px var(--font-mono),monospace", color: v.sub }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" className="os-press" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, background: v.acc, color: v.onAcc, borderRadius: v.tr, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={19} /></button>}
        <FlipBtn onFlip={d.onFlip} style={{ borderRadius: v.tr, color: v.ink, boxShadow: `inset 0 0 0 2px ${v.ink}` }} />
      </div>}
      {d.free ? <>
        <Stage free={d.free} area={{ x: 10, y: 8, w: 360, h: 546 }} gap={g} name={nameOf} open={d.open}
          tile={bareTile(d, (id, w, h, icon) => (icon ? { body: <FreeIcon id={id} d={d} w={w} h={h} label={{ fontWeight: 600 }} /> } : tile(id, w, h)))} />
        <HomeDock d={d} kind="mosaico" size={30} low tile vars={{ "--pd-ink": v.ink, "--pd-acc": v.acc, "--pd-bg": r.dark || r.wp >= 2 ? "#1d1d21" : "#fff", "--pd-sh": "0 4px 16px rgba(0,0,0,.35)", "--pd-r": v.tr, "--pd-br": v.tr, "--pd-gap": v.gap, "--pd-wall": r.dark || r.wp >= 2 ? "#0b0b0d" : "#f2f2f4" }} />
      </> : <div className="os-scroll" style={{ position: "absolute", left: 0, right: 0, top: 56, bottom: 0, padding: "0 12px 16px" }}>
        <div style={{ fontSize: 40, fontWeight: 300, letterSpacing: "-.02em", lineHeight: 1, margin: "2px 0 14px 2px" }}>inicio</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gridAutoRows: rh, gap: v.gap, gridAutoFlow: "row dense" }}>{cells}</div>
      </div>}
    </div>
  );
}
function MosaicoFrame({ r, title, onClose, onFlip, own, handle, children, solo }: FrameProps) {
  const v = mosaicoVars(r);
  return (
    <div className="os-app os-app--mos" style={{ background: v.bgApp, color: r.dark ? "#fff" : "#121216", fontFamily: v.font }}>
      {solo ? (
        <div className="os-solo-head" style={{ height: 34, flex: "none", padding: "0 12px", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 20, fontWeight: 300, lineHeight: 1, color: v.titleInk }}>{title.toLowerCase()}</span>
          <span style={{ flex: 1 }} />
          <span className="os-solo-tag" style={{ font: "600 11px var(--font-mono),monospace", opacity: 0.62, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-no-i18n="">{tagOf(own, handle)}</span>
        </div>
      ) : (
      <div style={{ height: 104, flex: "none", padding: "8px 10px 0 6px", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          {solo ? <span style={{ width: 12, height: 44 }} /> : <button type="button" onClick={onClose} aria-label="Volver al inicio" style={{ ...btn, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.back} s={22} /></button>}
          <span style={{ font: "600 12px var(--font-mono),monospace", opacity: 0.62 }} data-no-i18n="">{tagOf(own, handle)}</span>
          <span style={{ flex: 1 }} />
          {!solo && <FlipBtn onFlip={onFlip} style={{ borderRadius: v.tr, boxShadow: `inset 0 0 0 2px ${r.dark ? "#fff" : "#121216"}` }} />}
        </div>
        <div style={{ fontSize: 38, fontWeight: 300, lineHeight: 1, paddingLeft: 10, color: v.titleInk }}>{title.toLowerCase()}</div>
      </div>
      )}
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
    : { acc: readableOn(accHex, "#ffffff"), bar: hs(ah, S * 85, 77), barInk: "#fff", soft: hs(ah, S * 90, 94), paper: "#fff", line: hs(ah, S * 45, 30), ink: hs(ah, S * 45, 24) };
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
/** Kawaii's slots by how many widgets there are: [x, y, w, h, polaroid]. */
const KW_SLOTS: Record<number, [number, number, number, number, boolean][]> = {
  5: [[88, 66, 282, 142, false], [88, 222, 282, 90, false], [92, 326, 140, 212, true], [242, 326, 132, 132, false], [242, 470, 132, 68, false]],
  4: [[88, 66, 282, 142, false], [88, 222, 282, 90, false], [92, 340, 140, 172, true], [246, 340, 122, 150, false]],
  3: [[88, 66, 282, 176, false], [88, 256, 282, 104, false], [88, 374, 282, 150, false]],
  2: [[88, 66, 282, 220, false], [88, 300, 282, 220, false]],
  1: [[88, 66, 282, 440, false]],
};
export function KawaiiHome(d: OsHomeData) {
  const { r, own } = d, v = kawaiiVars(r);
  const ids: OsApp[] = [...(d.free ? (Object.keys(d.free.lay) as PocketWidget[]) : d.order), "apps"];
  const label: Record<string, string> = { ...WL, apps: "apps" };
  const slots = KW_SLOTS[Math.min(5, Math.max(1, d.order.length))];
  const tok: Tok = { ink: v.ink, acc: v.acc, faceR: 0, faceSh: `0 0 0 2px ${v.line}`, bubble: { a: v.soft, b: v.paper, edge: v.line }, pileEdge: v.line, fs: 12.5,
    play: { background: v.acc, color: "#fff", boxShadow: `0 0 0 2px ${v.line}`, borderRadius: v.radS } };
  const polIdx = slots.findIndex(s => s[4]);
  // The first tall and narrow one wears the star.
  const firstPol = d.free && (Object.keys(d.free.lay) as PocketWidget[]).find(id => { const c = d.free!.lay[id]!; return c[2] <= 7 && c[3] * 29.5 > c[2] * 23.5 * 1.15 && c[3] > 3; });
  const tile = (id: PocketWidget, w: number, h: number, pol: boolean, bh: number): Tile => {
    const n = countOf(d, id), style: React.CSSProperties = { background: v.paper, boxShadow: v.frame, borderRadius: v.rad, overflow: "hidden", color: v.ink };
    if (pol) {
      const iw = w - 16, ih = h - 40;
      return { style, className: "os-step", body: <>
        <span style={{ position: "absolute", left: 8, top: 8, width: iw, height: ih, borderRadius: v.radImg, overflow: "hidden", background: v.soft }}><WidgetBody id={id} d={d} w={iw} h={ih} t={tok} /></span>
        <span className="os-ell" style={{ position: "absolute", left: 8, right: 8, bottom: 9, fontSize: 12.5, textAlign: "center" }} data-no-i18n="">{id === "board" ? `myboard · ${boardLabel(d)}` : `${WL[id]}${n ? ` · ${n}` : ""}`}</span>
      </> };
    }
    return { style, className: "os-step", body: <>
      <span style={{ position: "absolute", left: 0, right: 0, top: 0, height: bh, background: v.bar, color: v.barInk, display: "flex", alignItems: "center", gap: 6, padding: "0 6px", fontSize: 12.5 }}>
        <span className="os-ell" style={{ flex: 1, textAlign: "left" }} data-no-i18n="">{id === "board" ? `myboard · ${boardLabel(d)}` : WL[id]}{id !== "wall" && id !== "board" && n ? ` · ${n}` : ""}</span>
        {id === "wall" && n > 0 && <span style={{ background: "#D9201F", color: "#fff", padding: "0 5px" }}>{n}</span>}
        {id === "notes" && d.notes.pending > 0 && <span style={{ width: 8, height: 8, background: "#D9201F" }} aria-label="Notitas para aprobar" />}
      </span>
      <span style={{ position: "absolute", left: 0, right: 0, top: bh, bottom: 0 }}><WidgetBody id={id} d={d} w={w} h={h - bh} t={tok} /></span>
    </> };
  };
  return (
    <div className="os-root" style={{ fontFamily: v.font, color: v.ink, background: v.wall }}>
      {v.night && <>
        <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(180deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px)", pointerEvents: "none" }} />
        <svg className="os-tw" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ position: "absolute", left: 356, top: 236 }}><path d="M7 0v14M0 7h14" stroke={v.line} strokeWidth="2" /></svg>
        <svg className="os-tw" width="10" height="10" viewBox="0 0 14 14" aria-hidden="true" style={{ position: "absolute", left: 236, top: 56, animationDelay: "-1s" }}><path d="M7 0v14M0 7h14" stroke="#fff" strokeWidth="2" /></svg>
      </>}
      {!d.free && <div className="pf-head" style={{ position: "absolute", left: 10, right: 10, top: 10, height: 44, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ height: 30, padding: "0 10px", display: "flex", alignItems: "center", gap: 6, background: v.paper, boxShadow: v.frameS, borderRadius: v.radS, fontSize: 14 }} data-no-i18n=""><Svg d={D.heart} s={14} fill={v.acc} />{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" className="os-step" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, background: v.acc, color: "#fff", boxShadow: v.frameS, borderRadius: v.radS, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={18} w={2.4} /></button>}
        <FlipBtn onFlip={d.onFlip} style={{ background: v.paper, color: v.ink, boxShadow: v.frameS, borderRadius: v.radS }} />
      </div>}
      {!d.free && <div style={{ position: "absolute", left: 6, top: 64, width: 74, display: "flex", flexDirection: "column", gap: 4 }}>
        {ids.map(id => { const i = r.icon(id, 44, v.line); return (
          <button key={id} type="button" className="os-step" onClick={() => d.open(id)} style={{ ...btn, width: 74, height: 72, color: v.ink, display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
            <span style={{ width: 44, height: 44, borderRadius: i.r, background: i.bg, boxShadow: i.sh, display: "flex", alignItems: "center", justifyContent: "center", color: i.fg }}><Svg d={i.d} s={22} /></span>
            <span style={{ fontSize: 12, background: v.paper, padding: "0 4px" }}>{label[id]}</span>
          </button>); })}
      </div>}
      {d.free
        ? <Stage free={d.free} area={{ x: 12, y: 48, w: 354, h: 540 }} gap={12} name={nameOf} open={d.open}
            tile={bareTile(d, (id, w, h, icon) => {
              if (icon) return { body: <FreeIcon id={id} d={d} w={w} h={h} edge={v.line} label={{ background: v.paper }} /> };
              const pol = h > w * 1.15 && w < 200;
              return { ...tile(id, w, h, pol, 22), after: pol && v.deco && id === firstPol ? <KawaiiStar fill={v.night ? v.acc : "#FFE066"} line={v.line} style={{ right: -14, top: -14 }} /> : undefined };
            })} />
        : d.order.map((id, k) => {
            const [x, y, w, h, pol] = slots[k], t = tile(id, w, h, pol, k === 0 ? 24 : 22);
            return <Slot key={id} id={id} d={d} className="os-step" style={{ ...t.style, position: "absolute", left: x, top: y, width: w, height: h }}>{t.body}</Slot>;
          })}
      {!d.free && v.deco && polIdx >= 0 && polIdx < d.order.length && <KawaiiStar fill={v.night ? v.acc : "#FFE066"} line={v.line} style={{ left: slots[polIdx][0] + 112, top: slots[polIdx][1] - 14, zIndex: 3 }} />}
      {d.free ? <HomeDock d={d} kind="kawaii" size={40} low vars={{ "--pd-ink": v.ink, "--pd-acc": v.acc, "--pd-bg": v.paper, "--pd-soft": v.soft, "--pd-line": v.line, "--pd-sh": v.frameS, "--pd-r": v.rad, "--pd-br": v.radS }} /> : <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 52, background: v.bar, boxShadow: `inset 0 2px 0 ${v.line}`, display: "flex", alignItems: "center", gap: 8, padding: "0 10px" }}>
        <button type="button" className="os-step" onClick={() => d.open("apps")} style={{ ...btn, height: 36, padding: "0 12px", background: v.paper, color: v.ink, fontSize: 14, boxShadow: v.frameS, borderRadius: v.radS, display: "flex", alignItems: "center", gap: 6 }}><Svg d={D.heart} s={14} fill={v.acc} />todas las apps</button>
        <span style={{ flex: 1 }} />
        {d.fav && <button type="button" className="os-step" onClick={d.fav.toggle} aria-pressed={d.fav.liked} style={{ ...btn, height: 36, padding: "0 12px", background: v.acc, color: "#fff", fontSize: 14, boxShadow: v.frameS, borderRadius: v.radS }}>{d.fav.liked ? "favorito" : "+ favorito"}</button>}
      </div>}
    </div>
  );
}
function KawaiiFrame({ r, title, onClose, children, solo }: FrameProps) {
  const v = kawaiiVars(r);
  return (
    <div className="os-app os-app--kw" style={{ left: 8, right: 8, top: 60, bottom: 60, background: v.paper, boxShadow: `0 0 0 2px ${v.line},5px 5px 0 ${v.line}`, fontFamily: v.font, color: v.ink }}>
      <div style={{ height: solo ? 26 : 40, flex: "none", background: v.bar, display: "flex", alignItems: "center", paddingLeft: 8, color: v.barInk, fontSize: solo ? 13 : 15 }}>
        <span style={{ flex: 1 }}>{title.toLowerCase()}</span>
        {!solo && <button type="button" onClick={onClose} aria-label="Cerrar" style={{ ...btn, width: 44, height: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ width: 26, height: 26, background: v.paper, boxShadow: `inset 0 0 0 2px ${v.line}`, color: v.line, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.close} s={12} w={4} /></span>
        </button>}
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
    accInk: dark ? hs(ah, S * Math.max(asat, 70), 66) : readableOn(accHex, "#fbf9f4"), L, cw: `${((360 - 4 * L) / 3).toFixed(1)}px`,
    N: (k: number) => (r.own.numeros === 1 ? `0${k} ` : ""),
    pix: ["Silkscreen,monospace", "VT323,monospace", "'Space Mono',monospace"][r.own.letra],
  };
}
const GR_NUM: Record<PocketWidget, number> = { wall: 1, friends: 2, board: 3, mp3: 4, notes: 5, shelf: 6 };
export function GrillaHome(d: OsHomeData) {
  const { r, own } = d, v = grillaVars(r);
  const cw = (360 - 4 * v.L) / 3, r4 = 524 - 6 * v.L - 3 * cw - 56;
  const cell: React.CSSProperties = { background: v.cell, color: v.ink, position: "relative", overflow: "hidden" };
  const nav: [string, OsApp][] = [[`${v.N(1)}muro`, "wall"], [`${v.N(2)}amigos`, "friends"], [`${v.N(6)}todas`, "apps"]];
  // Slots: A (2×2 top left), B (2×2 bottom left), then the right column top to bottom; the last one fills it down.
  const right: (PocketWidget | "fav")[] = [...d.order.slice(2), ...(d.fav ? ["fav" as const] : [])];
  const rowH = (a: number, b: number) => { let h = 0; for (let k = a; k < b; k++) h += k === 4 ? r4 : cw; return h + (b - a - 1) * v.L; };
  const place = (k: number): { gc: string; gr: string; w: number; h: number } => {
    if (k === 0) return { gc: "1/3", gr: "1/3", w: 2 * cw + v.L, h: rowH(1, 3) };
    if (k === 1) return { gc: "1/3", gr: "3/5", w: 2 * cw + v.L, h: rowH(3, 5) };
    const i = k - 2, last = i === right.length - 1, a = i + 1, b = last ? 5 : i + 2;
    return { gc: "3", gr: `${a}/${b}`, w: cw, h: rowH(a, b) };
  };
  const label = (id: PocketWidget) => `${v.N(GR_NUM[id])}${WL[id]}`;
  const tile = (id: PocketWidget, w: number, h: number): Tile => {
    const mp3 = id === "mp3", n = countOf(d, id);
    const tok: Tok = { ink: mp3 ? v.onAcc : v.ink, acc: v.accInk, faceR: 0, faceSh: `0 0 0 1px ${v.edge}`, eq: true, pileEdge: v.edge, pileCount: true, fs: 12.5,
      play: { background: "transparent", color: mp3 ? v.onAcc : v.ink, boxShadow: `inset 0 0 0 2px ${mp3 ? v.onAcc : v.edge}`, borderRadius: 0 } };
    const style: React.CSSProperties = { overflow: "hidden", background: mp3 ? v.acc : v.cell, color: mp3 ? v.onAcc : v.ink };
    if (id === "board") return { style, body: <>
      <WidgetBody id={id} d={d} w={w} h={h} t={{ ...tok, acc: v.acc }} />
      {w > 200 && h > 130 && coverPic(d.board, 1, 240) && <img src={coverPic(d.board, 1, 240)!} alt="" style={{ position: "absolute", right: 8, top: 8, width: 70, height: 88, objectFit: "cover", boxShadow: `0 0 0 2px ${v.cell},0 0 0 4px ${v.edge}`, transform: "rotate(3deg)" }} />}
      <span className="os-ell" style={{ position: "absolute", left: 0, bottom: 0, maxWidth: "100%", boxSizing: "border-box", padding: "5px 8px", background: v.cell, color: v.ink, boxShadow: `inset 0 2px 0 ${v.edge},inset -2px 0 0 ${v.edge}`, font: `12px ${v.pix}`, textAlign: "left" }} data-no-i18n="">{label(id)}{w > 200 ? ` · ${boardLabel(d)}` : ""}</span>
    </> };
    return { style, body: <>
      <span style={{ position: "absolute", left: 8, right: 8, top: 6, display: "flex", alignItems: "center", gap: 8, font: `11px ${v.pix}`, zIndex: 1 }}>
        <span className="os-ell" style={{ flex: 1, textAlign: "left" }}>{label(id)}</span>
        {id === "wall" && n > 0 && <span style={{ background: "#D9201F", color: "#fff", padding: "1px 6px" }}>{n}</span>}
        {id === "friends" && <span>{n}</span>}
      </span>
      <span style={{ position: "absolute", left: 0, right: 0, top: 20, bottom: 0 }}><WidgetBody id={id} d={d} w={w} h={h - 20} t={tok} /></span>
    </> };
  };
  const navRow = nav.map(([t, id]) => { const i = r.icon(id, 28, v.edge); return (
    <button key={id} type="button" className="os-cell" onClick={() => d.open(id)} style={{ ...btn, ...cell, ...(d.free ? { flex: 1, minWidth: 0 } : { gridRow: 5 }), padding: "0 7px", display: "flex", alignItems: "center", gap: 7 }}>
      <span style={{ width: 28, height: 28, flex: "none", borderRadius: i.r, background: i.bg, boxShadow: i.sh, color: i.fg, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={i.d} s={15} w={2.4} /></span>
      <span style={{ font: `11px ${v.pix}`, textAlign: "left" }}>{t}</span>
    </button>); });
  return (
    <div className="os-root" style={{ fontFamily: "Verdana,Tahoma,Geneva,sans-serif", color: v.ink, background: v.wall }}>
      {!d.free && <div className="pf-head" style={{ position: "absolute", left: 10, right: 10, top: 10, height: 44, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ font: `13px ${v.pix}`, letterSpacing: ".02em" }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, background: v.acc, color: v.onAcc, boxShadow: `inset 0 0 0 2px ${v.edge}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={18} w={2.4} /></button>}
        <FlipBtn onFlip={d.onFlip} style={{ background: v.cell, color: v.ink, boxShadow: `inset 0 0 0 2px ${v.edge}` }} />
      </div>}
      {d.free ? <>
        <HomeDock d={d} kind="grilla" size={34} vars={{ "--pd-ink": v.ink, "--pd-acc": v.accInk, "--pd-bg": v.cell, "--pd-line": v.edge, "--pd-sh": `0 0 0 ${v.L}px ${v.edge}`, "--pd-br": "0", "--pd-l": `${v.L}px`, "--pd-font": v.pix }} />
        <Stage free={d.free} area={{ x: 10 + v.L, y: 46 + v.L, w: 360 - 2 * v.L, h: 546 - 2 * v.L }} gap={v.L} name={nameOf} open={d.open}
          tile={bareTile(d, (id, w, h, icon) => {
            const t = icon ? { style: { background: v.cell, color: v.ink }, body: <FreeIcon id={id} d={d} w={w} h={h} edge={v.edge} label={{ font: `11px ${v.pix}` }} /> } : tile(id, w, h);
            return { ...t, className: "os-cell", style: { ...t.style, boxShadow: `0 0 0 ${v.L}px ${v.edge}` } };
          })} />
      </> : <div style={{ position: "absolute", left: 10, right: 10, top: 62, height: 524, boxSizing: "border-box", display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))",
        gridTemplateRows: `${cw}px ${cw}px ${cw}px 1fr 56px`, border: `${v.L}px solid ${v.edge}`, background: v.edge, gap: v.L }}>
        {d.order.map((id, k) => { const { gc, gr, w, h } = place(k), t = tile(id, w, h);
          return <Slot key={id} id={id} d={d} className="os-cell" style={{ ...t.style, position: "relative", gridColumn: gc, gridRow: gr }}>{t.body}</Slot>; })}
        {d.fav && (() => { const { gc, gr } = place(right.length + 1); return (
          <button type="button" className="os-cell" onClick={d.fav.toggle} aria-pressed={d.fav.liked} style={{ ...btn, ...cell, gridColumn: gc, gridRow: gr, background: v.acc, color: v.onAcc, font: `14px ${v.pix}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Svg d={D.star} s={22} fill={d.fav.liked ? "currentColor" : undefined} />{d.fav.liked ? "favorito" : "+ favorito"}</button>); })()}
        {navRow}
      </div>}
    </div>
  );
}
function GrillaFrame({ r, title, onClose, children, solo }: FrameProps) {
  const v = grillaVars(r);
  return (
    <div className="os-app os-app--gr" style={{ left: 10, right: 10, top: 62, bottom: 10, border: `2px solid ${v.edge}`, background: v.cell, color: v.ink, fontFamily: "Verdana,Tahoma,Geneva,sans-serif" }}>
      <div style={{ height: solo ? 26 : 44, flex: "none", display: "flex", alignItems: "center", borderBottom: `2px solid ${v.edge}` }}>
        {solo ? <span aria-hidden="true" style={{ width: 10, height: 24, borderRight: `2px solid ${v.edge}`, background: v.acc }} /> : <button type="button" onClick={onClose} aria-label="Volver al inicio" style={{ ...btn, width: 44, height: 42, borderRight: `2px solid ${v.edge}`, background: v.acc, color: v.onAcc, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.back} s={18} w={2.6} /></button>}
        <span style={{ paddingLeft: solo ? 8 : 10, font: `${solo ? 12 : 14}px ${v.pix}` }}>{title.toLowerCase()}</span>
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
/** Fotoblog's boxes: their body's height when first (big) and after. */
const FB_H: Record<PocketWidget, [number, number]> = { wall: [156, 104], board: [156, 112], mp3: [62, 48], notes: [92, 80], friends: [112, 96], shelf: [150, 112] };
export function FotoblogHome(d: OsHomeData) {
  const { r, own } = d, v = fotoblogVars(r);
  const box: React.CSSProperties = { border: v.bd, background: v.box, position: "relative", flex: "none", overflow: "hidden" };
  const band: React.CSSProperties = { width: "100%", boxSizing: "border-box", background: v.band, color: v.bandInk, fontWeight: "bold", padding: "4px 8px" };
  const L: [string, OsApp | null][] = own
    ? [["Mi muro", "wall"], ["Mis amigos", "friends"], ["Mi MP3", "mp3"], ["Mis boards", "board"], ["Mis notitas", "notes"], ["Todas las apps", "apps"]]
    : [["Escribir en su muro", "wall"], ["Agregar a favoritos", null], ["Escuchar su MP3", "mp3"], ["Ver sus boards", "board"], ["Dejar una notita", "notes"], ["Ver sus amigos", "friends"], ["Todas las apps", "apps"]];
  const LL = L.filter(([, id]) => (id === null ? !!d.fav : id === "apps" || d.order.includes(id as PocketWidget)));
  const tok: Tok = { ink: v.txt, acc: v.link, faceR: 0, faceSh: "0 0 0 1px #999", names: true, fs: 12.5, play: { background: v.head, color: "#fff", borderRadius: 0 } };
  const title = (id: PocketWidget) => id === "wall" ? `Comentarios del muro (${d.count})` : id === "board" ? "MyBoard · la última foto" : id === "mp3" ? `MP3 · ${d.music.playing ? "sonando" : "en pausa"}`
    : id === "notes" ? `Note it · notitas que te dejaron (${d.notes.count})` : id === "shelf" ? `Mis intereses (${d.shelf?.items.length ?? 0})` : `Amigos (${d.friendsCount})`;
  const links = (
    <div key="links" style={{ border: v.bd, background: v.box, flex: "none" }}>
      <div style={band} data-no-i18n="">{own ? "Mi espacio" : `Contactar a ${d.handle}`}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
        {LL.map(([t, id], k) => { const x = r.icon(id ?? "wall", 24); return (
          <button key={t} type="button" onClick={id ? () => d.open(id) : d.fav?.toggle} style={{ ...btn, gridColumn: k === LL.length - 1 && LL.length % 2 ? "span 2" : "auto", height: 44, borderTop: `1px solid ${v.rule}`, borderLeft: k % 2 ? `1px solid ${v.rule}` : 0, background: v.box, font: "12.5px Verdana,sans-serif", color: v.link, display: "flex", alignItems: "center", gap: 6, padding: "0 8px", textAlign: "left", textDecoration: "underline" }}>
            <span style={{ width: 24, height: 24, flex: "none", borderRadius: x.r, background: x.bg, boxShadow: x.sh, color: x.fg, display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={id ? x.d : D.star} s={14} /></span>
            {id === null && d.fav?.liked ? "Ya es tu favorito" : t}</button>); })}
      </div>
    </div>
  );
  const items: React.ReactNode[] = [];
  d.order.forEach((id, k) => {
    const h = FB_H[id][k === 0 ? 0 : 1], w = 362;
    const marco = id === "board" && v.marco;
    items.push(
      <Slot key={id} id={id} d={d} style={box}>
        <div style={band} data-no-i18n="">{title(id)}</div>
        <div style={{ position: "relative", height: h, ...(marco ? { margin: "6px 6px 0", height: h - 22, background: "#fff", boxShadow: "0 0 0 6px #fff" } : {}) }}>
          <WidgetBody id={id} d={d} w={marco ? w - 12 : w} h={marco ? h - 22 : h} t={{ ...tok, acc: id === "board" ? v.band : v.link }} />
        </div>
        {marco && <div style={{ height: 16, background: "#fff" }} />}
        {id === "board" && <div style={{ padding: "5px 8px", color: v.mut, display: "flex", justifyContent: "space-between", gap: 8 }}><span className="os-ell" data-no-i18n="">board «{boardLabel(d)}»</span><span style={{ flex: "none" }}>ver el board »</span></div>}
      </Slot>,
    );
    if (k === Math.min(1, d.order.length - 1)) items.push(links);
  });
  return (
    <div className="os-root" style={{ fontFamily: v.font, fontSize: 12.5, color: v.txt, background: v.wall, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.3)" }}>
      {!d.free && <div className="pf-head" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 58, background: v.head, display: "flex", alignItems: "center", gap: 8, padding: "0 10px 0 14px", color: "#fff", boxSizing: "border-box", borderBottom: `2px solid ${v.head2}` }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", lineHeight: 1.15, minWidth: 0 }}>
          <b style={{ font: "bold 17px Verdana,sans-serif", letterSpacing: "-.02em" }} className="os-ell" data-no-i18n="">{d.handle}<span style={{ color: v.hi }}>*</span></b>
          <span style={{ fontSize: 11, opacity: 0.85 }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        </div>
        {d.onEdit && <button type="button" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ height: 26, padding: "0 8px", background: "linear-gradient(180deg,#fff,#dcdcdc)", border: "1px solid #666", color: "#222", font: "11px Verdana,sans-serif", display: "flex", alignItems: "center", gap: 4 }}><Svg d={D.pencil} s={12} w={2.4} />editar</span></button>}
        <FlipBtn onFlip={d.onFlip} style={{ color: "#fff" }} />
      </div>}
      {d.free ? <>
        <HomeDock d={d} kind="fotoblog" size={28} vars={{ "--pd-ink": v.txt, "--pd-acc": v.link, "--pd-bg": v.box, "--pd-soft": v.rule, "--pd-rule": v.rule, "--pd-btn": v.head, "--pd-sh": `0 0 0 1px ${v.line},0 8px 22px rgba(0,0,0,.35)`, "--pd-bsh": `inset 0 0 0 1px ${v.head2},0 2px 6px rgba(0,0,0,.3)`, "--pd-br": "4px" }} />
        <Stage free={d.free} area={{ x: 8, y: 46, w: 364, h: 546 }} gap={8} name={nameOf} open={d.open}
          tile={bareTile(d, (id, w, h, icon) => {
            if (icon) return { style: { border: v.bd, boxSizing: "border-box", background: v.box }, body: <FreeIcon id={id} d={d} w={w} h={h} label={{ color: v.link, textDecoration: "underline", fontSize: 11.5 }} /> };
            const marco = id === "board" && v.marco && h > 90, bw = w - 2 - (marco ? 12 : 0), bh = h - 26 - (marco ? 12 : 0);
            return { style: { border: v.bd, boxSizing: "border-box", background: v.box, overflow: "hidden", display: "flex", flexDirection: "column" }, body: <>
              <div className="os-ell" style={{ ...band, flex: "none" }} data-no-i18n="">{w < 240 ? (id === "mp3" ? "MP3" : `${WIDGET_NAME[id]}${countOf(d, id) ? ` (${countOf(d, id)})` : ""}`) : title(id)}</div>
              <div style={{ position: "relative", flex: 1, minHeight: 0, ...(marco ? { margin: 6, background: "#fff" } : {}) }}><WidgetBody id={id} d={d} w={bw} h={bh} t={{ ...tok, names: h > 90, acc: id === "board" ? v.band : v.link }} /></div>
            </> };
          })} />
      </> : <div className="os-scroll" style={{ position: "absolute", left: 0, right: 0, top: 58, bottom: 0, padding: 8, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 8 }}>
        {items}
        <div style={{ height: 4, flex: "none" }} />
      </div>}
    </div>
  );
}
function FotoblogFrame({ r, title, onClose, children, solo }: FrameProps) {
  const v = fotoblogVars(r);
  return (
    <div className="os-app os-app--fb" style={{ top: 58, background: v.wall, padding: solo ? 5 : 8, fontFamily: v.font, color: v.txt }}>
      <div style={{ background: v.box, border: v.bd, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ height: solo ? 26 : 44, flex: "none", background: v.band, color: v.bandInk, display: "flex", alignItems: "center", gap: 4, paddingRight: 8, fontSize: solo ? 12 : undefined }}>
          {solo ? <span style={{ width: 10 }} /> : <button type="button" onClick={onClose} style={{ ...btn, height: 44, padding: "0 10px", font: "12.5px Verdana,sans-serif", color: v.bandInk, textDecoration: "underline" }}>« volver al perfil</button>}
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
/** Aero's windows by how many widgets there are: [x, y, w, h]. */
const AE_SLOTS: Record<number, [number, number, number, number][]> = {
  5: [[8, 62, 364, 148], [8, 218, 232, 140], [248, 218, 124, 140], [8, 366, 364, 80], [8, 454, 364, 82]],
  4: [[8, 62, 364, 166], [8, 238, 232, 150], [248, 238, 124, 150], [8, 398, 364, 90]],
  3: [[8, 62, 364, 180], [8, 250, 364, 140], [8, 398, 364, 138]],
  2: [[8, 62, 364, 230], [8, 300, 364, 236]],
  1: [[8, 62, 364, 474]],
};
const MP3_PANE = "linear-gradient(180deg,#0d2238,#1c4a73)";
export function AeroHome(d: OsHomeData) {
  const { r, own } = d, v = aeroVars(r);
  const slots = AE_SLOTS[Math.min(5, Math.max(1, d.order.length))];
  const title = (id: PocketWidget) => id === "wall" ? `Muro${d.count ? ` · ${d.count}` : ""}` : id === "board" ? `MyBoard · ${boardLabel(d)}` : id === "mp3" ? "MP3"
    : id === "friends" ? `Amigos · ${d.friendsCount}` : id === "shelf" ? "Intereses" : `Note it · ${d.notes.count}`;
  const tile = (id: PocketWidget, w: number, h: number): Tile => {
    const ic = r.icon(id, 16), mp3 = id === "mp3";
    const tok: Tok = { ink: mp3 ? "#fff" : v.paneInk, acc: mp3 ? "#fff" : v.accInk, faceR: 4, faceSh: "0 0 0 1px rgba(0,0,0,.2)", fs: 13,
      play: { background: "radial-gradient(circle at 50% 18%,rgba(255,255,255,.9),rgba(255,255,255,0) 50%),radial-gradient(circle at 50% 100%,#a6f06a,#2f8a1c 70%)", boxShadow: "0 0 0 1px rgba(0,0,0,.5),0 0 14px rgba(120,230,90,.5)", color: "#fff" } };
    return { style: { borderRadius: 8, padding: "0 5px 5px", boxSizing: "border-box", background: v.glass,
        boxShadow: "0 0 0 1px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.55),0 8px 22px rgba(0,30,60,.35)", display: "flex", flexDirection: "column" }, body: <>
        <div style={{ height: 28, flex: "none", display: "flex", alignItems: "center", gap: 6, paddingLeft: 3 }}>
          <span style={{ width: 16, height: 16, borderRadius: ic.r, background: ic.bg === "transparent" ? "rgba(255,255,255,.5)" : ic.bg, boxShadow: ic.sh, display: "flex", alignItems: "center", justifyContent: "center", color: ic.fg }}><Svg d={ic.d} s={10} w={3} /></span>
          <span style={{ flex: 1, fontSize: 13, color: v.tInk, textShadow: `0 0 8px ${v.tGlow},0 0 2px ${v.tGlow}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} data-no-i18n="">{title(id)}</span>
          <span aria-hidden="true" style={{ display: "flex", height: 18, borderRadius: "0 0 4px 4px", overflow: "hidden", boxShadow: "0 0 0 1px rgba(0,0,0,.5)", alignSelf: "flex-start" }}>
            <span style={{ width: w < 200 ? 0 : 24, background: GLASS_BTN, boxShadow: "inset -1px 0 0 rgba(0,0,0,.25)" }} />
            <span style={{ width: w < 200 ? 30 : 40, background: RED_BTN, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Svg d={D.close} s={9} w={4} /></span>
          </span>
        </div>
        <div style={{ flex: 1, minHeight: 0, position: "relative", borderRadius: 2, overflow: "hidden", background: mp3 ? MP3_PANE : v.pane, boxShadow: "0 0 0 1px rgba(0,0,0,.4)" }}>
          <WidgetBody id={id} d={d} w={w - 10} h={h - 33} t={tok} />
        </div>
        {id === "notes" && d.notes.pending > 0 && <span className="os-dot" style={{ right: 6, top: 34 }} aria-label="Notitas para aprobar" />}
    </> };
  };
  return (
    <div className="os-root" style={{ fontFamily: v.font, color: v.paneInk, background: v.wall }}>
      <span className="os-shine" aria-hidden="true" style={{ position: "absolute", left: -60, top: 120, width: 520, height: 90, transform: "rotate(-18deg)", background: "linear-gradient(180deg,transparent,rgba(255,255,255,.55),transparent)", pointerEvents: "none" }} />
      <span className="os-bub" aria-hidden="true" style={{ left: 34, top: 560, width: 22, height: 22 }} />
      <span className="os-bub" aria-hidden="true" style={{ left: 318, top: 620, width: 14, height: 14, animationDelay: "-5s" }} />
      {!d.free && <div className="pf-head" style={{ position: "absolute", left: 10, right: 10, top: 10, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ height: 30, padding: "0 12px", borderRadius: 15, display: "flex", alignItems: "center", fontSize: 13.5, color: r.dark ? "#fff" : "#0e2236",
          background: "linear-gradient(180deg,rgba(255,255,255,.65),rgba(255,255,255,.25) 50%,rgba(255,255,255,.1) 51%,rgba(255,255,255,.3))", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.7),0 0 0 1px rgba(0,0,0,.25)" }} data-no-i18n="">{tagOf(own, d.handle)}</span>
        <span style={{ flex: 1 }} />
        {d.onEdit && <button type="button" className="os-press" onClick={d.onEdit} aria-label="Personalizar tu pocket" style={{ ...btn, width: 44, height: 44, ...orb(v), display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.pencil} s={18} w={2.4} /></button>}
        <FlipBtn onFlip={d.onFlip} style={orb(v)} />
      </div>}
      {d.free
        ? <Stage free={d.free} area={{ x: 8, y: 8, w: 364, h: 546 }} gap={8} name={nameOf} open={d.open}
            tile={bareTile(d, (id, w, h, icon) => (icon ? { body: <FreeIcon id={id} d={d} w={w} h={h} label={{ color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,.8)" }} /> } : tile(id, w, h)))} />
        : d.order.map((id, k) => { const [x, y, w, h] = slots[k], t = tile(id, w, h);
            return <Slot key={id} id={id} d={d} label={WIDGET_NAME[id]} style={{ ...t.style, position: "absolute", left: x, top: y, width: w, height: h }}>{t.body}</Slot>; })}
      {d.free ? <HomeDock d={d} kind="aero" size={34} vars={{ "--pd-ink": "#fff", "--pd-acc": v.accInk, "--pd-btn": orb(v).background as string, "--pd-bsh": orb(v).boxShadow as string, "--pd-bg": `${v.glass},${r.dark ? "rgba(20,28,38,.9)" : "rgba(214,234,250,.92)"}`, "--pd-sh": "0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.5),0 12px 30px rgba(0,0,0,.35)", "--pd-r": "9px", "--pd-pane": v.pane, "--pd-pink": v.paneInk, "--pd-wink": v.tInk, "--pd-soft": "rgba(90,160,230,.22)" }} /> : <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 56, background: "linear-gradient(180deg,rgba(90,100,112,.85),rgba(28,34,42,.92) 50%,rgba(8,12,16,.95))", boxShadow: "inset 0 1px 0 rgba(255,255,255,.4),0 -1px 0 rgba(0,0,0,.5)", display: "flex", alignItems: "center", gap: 6, padding: "0 10px" }}>
        <button type="button" className="os-press" onClick={() => d.open("apps")} aria-label="Todas las apps" style={{ ...btn, width: 48, height: 48, flex: "none", borderRadius: "50%", background: `radial-gradient(circle at 50% 18%,rgba(255,255,255,.9),rgba(255,255,255,0) 50%),radial-gradient(circle at 50% 100%,${v.accLight},${v.acc} 65%,#0b1c2c)`, boxShadow: `0 0 0 1px rgba(0,0,0,.6),0 0 12px ${v.accGlow}`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Svg d={D.apps} s={20} /></button>
        {(d.free ? (Object.keys(d.free.lay) as PocketWidget[]) : d.order).slice(0, d.fav ? 4 : 6).map(id => { const x = r.icon(id, 40); return (
          <button key={id} type="button" className="os-press" onClick={() => d.open(id)} aria-label={WIDGET_NAME[id]} style={{ ...btn, width: 44, height: 44, borderRadius: x.r, background: x.bg, boxShadow: x.sh, display: "flex", alignItems: "center", justifyContent: "center", color: x.fg }}><Svg d={x.d} s={20} /></button>); })}
        <span style={{ flex: 1 }} />
        {d.fav && <button type="button" className="os-press" onClick={d.fav.toggle} aria-pressed={d.fav.liked} style={{ ...btn, height: 36, padding: "0 10px", borderRadius: 6, background: "linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,.12) 50%,rgba(255,255,255,.04) 51%,rgba(255,255,255,.16))", boxShadow: "0 0 0 1px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.3)", color: "#fff", font: "500 13px Ubuntu,Calibri,sans-serif", display: "flex", alignItems: "center", gap: 5 }}><Svg d={D.star} s={13} w={2.4} fill={d.fav.liked ? "currentColor" : undefined} />Favorito</button>}
      </div>}
    </div>
  );
}
function AeroFrame({ r, title, onClose, children, solo }: FrameProps) {
  const v = aeroVars(r);
  return (
    <div className="os-app os-app--av" style={{ left: 6, right: 6, top: 6, bottom: 62, borderRadius: 8, padding: solo ? "0 4px 4px" : "0 6px 6px", background: v.glass, fontFamily: v.font, color: v.paneInk,
      backdropFilter: "blur(14px) saturate(140%)", WebkitBackdropFilter: "blur(14px) saturate(140%)",
      boxShadow: "0 0 0 1px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.55),0 14px 34px rgba(0,20,40,.5)" }}>
      <div style={{ height: solo ? 26 : 40, flex: "none", display: "flex", alignItems: "center", paddingLeft: 6 }}>
        <span style={{ flex: 1, fontSize: solo ? 13 : 15, color: v.tInk, textShadow: `0 0 8px ${v.tGlow},0 0 2px ${v.tGlow}` }}>{title}</span>
        {!solo && <span style={{ display: "flex", height: 22, borderRadius: "0 0 5px 5px", overflow: "hidden", boxShadow: "0 0 0 1px rgba(0,0,0,.5)", alignSelf: "flex-start" }}>
          <button type="button" onClick={onClose} aria-label="Minimizar" style={{ ...btn, width: 44, height: 22, background: GLASS_BTN, boxShadow: "inset -1px 0 0 rgba(0,0,0,.25)" }} />
          <button type="button" onClick={onClose} aria-label="Cerrar" style={{ ...btn, width: 52, height: 22, background: RED_BTN, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Svg d={D.close} s={11} w={4} /></button>
        </span>}
      </div>
      <div style={{ flex: 1, minHeight: 0, borderRadius: 2, overflow: "hidden", background: v.pane, boxShadow: "0 0 0 1px rgba(0,0,0,.4)", display: "flex", flexDirection: "column" }}>
        <Body r={r} panel={r.dark ? "rgba(255,255,255,.06)" : "#f3f7fb"}>{children}</Body>
      </div>
    </div>
  );
}

// ── Frames ────────────────────────────────────────────────────────────────────────────────────────────────────────
interface FrameProps {
  r: OsResolved; title: string; own: boolean; handle: string; onClose: () => void; onFlip: () => void; children: React.ReactNode;
  /** Widget suelto en la sala: el mismo marco, sin volver ni girar (no hay Inicio detrás). */
  solo?: boolean;
}
/** The app's inside: today's app components, with the theme's ink and panels (pocket.css reads these variables). */
function Body({ r, panel, bg, children }: { r: OsResolved; panel: string; bg?: string; children: React.ReactNode }) {
  const ink = frameInkOf(r.layout, r);
  const light = toHsl(ink)[2] < 50;
  return (
    <div className={`os-body ${light ? "pk-t-light" : "pk-t-dark"}`} style={{
      background: bg, ["--pk-ink" as string]: ink, ["--pk-ink2" as string]: `color-mix(in srgb, ${ink} 64%, transparent)`, ["--pk-panel" as string]: panel,
      ["--pk-line" as string]: light ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.12)", ["--pk-accent" as string]: readableOn(r.accHex, light ? "#ffffff" : "#141416"), color: ink,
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
