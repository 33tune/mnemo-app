"use client";
/**
 * Pocket OS — prototipo (Fase 1, ronda 2, 2026-12-14). El reverso de la card como un celular propio.
 * Ronda 2: toda la personalización del muro vive en la app Personalizar (temas + ajustes encima), la visita ve el
 * celular tal cual pero sin Personalizar ni edición, 9 temas completos, y una vista «Migración» que muestra cómo un
 * muro personalizado de hoy se lee con el modelo nuevo sin perder nada. Datos ficticios (data.ts).
 *
 * Parámetros para capturas: ?s=front|home|wall|friends|friendsEdit|friendsAdd|mp3|frags|settings
 *   &skin=ipod|stick|cassette|disc  &tab=temas|fondo|mosaicos|iconos|interfaz|visitas  &visit=1  &social=1
 *   &migra=1  &theme=<id>  &legacy=1 (cuenta con el muro ya personalizado)
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./pocket.css";
import { WALL_W, WALL_H } from "@/lib/wall";
import { SHELL_ICON } from "@/components/os/shellLogic";
import { OWNER, FRIENDS, POSTS, TRACKS, NOTICES, FRAGMENTS, SEARCH_RESULTS, type Person, type Post } from "./data";

type Screen = "home" | "wall" | "friends" | "mp3" | "frags" | "settings";
type AppId = "wall" | "friends" | "mp3" | "frags" | "settings";
type Skin = "ipod" | "stick" | "cassette" | "disc";
type TileStyle = "solid" | "glass" | "outline" | "bevel";
type Pal = "multi" | "pastel" | "accent" | "mono";
type IconStyle = "gel" | "flat" | "bb" | "line" | "pixel";
type Font = "sans" | "round" | "mono" | "serif";
type Nav = "pearl" | "keys" | "bar";
type Fx = "card" | "none" | "glitter" | "holo" | "scan";
type SetTab = "temas" | "fondo" | "mosaicos" | "iconos" | "interfaz" | "visitas";

/** Everything the phone looks like. Style keys come from the theme and can be changed one by one on top of it. */
export interface Look {
  wallpaper: string; wpColor: string; wpImage?: string; dim: number; fx: Fx;
  tileStyle: TileStyle; tilePal: Pal; live: boolean;
  iconStyle: IconStyle; iconPal: Pal;
  theme: "dark" | "light"; accent: string; ink?: string; font: Font; radius: number; nav: Nav;
}
/** Not style: the theme never touches these (they are other columns / other apps in the real thing). */
interface Prefs { skin: Skin; wallOn: boolean; whoWrites: "all" | "me"; resources: boolean; downloads: boolean; hidden: AppId[] }
interface Cfg { theme: string; over: Partial<Look> }

const WALLPAPERS: Record<string, { label: string; css: string; light?: boolean }> = {
  card: { label: "Como la card", css: "radial-gradient(120% 80% at 30% 0%, #ffd6f0 0%, #b98bff 38%, #3b2a6b 72%, #160f2a 100%)" },
  negro: { label: "Negro", css: "#000" },
  bb: { label: "Acero", css: "repeating-linear-gradient(0deg, rgba(255,255,255,.025) 0 1px, transparent 1px 3px), radial-gradient(120% 70% at 50% 0%, #3d4b5c 0%, #1b232d 55%, #0b0f14 100%)" },
  nube: { label: "Nube", css: "radial-gradient(90% 60% at 70% 20%, #ffffff 0%, #dfe6ef 40%, #aeb9c8 100%)", light: true },
  y2k: { label: "Cromo", css: "linear-gradient(170deg, #f4f7fb 0%, #9fb3c8 30%, #e8eef5 50%, #6d84a0 75%, #dfe7f0 100%)", light: true },
  pastel: { label: "Pastel", css: "radial-gradient(circle at 20% 20%, rgba(255,255,255,.7) 0 2px, transparent 3px) 0 0 / 26px 26px, linear-gradient(160deg, #ffd6ec 0%, #e5d9ff 50%, #c9f3e6 100%)", light: true },
  papel: { label: "Papel", css: "linear-gradient(rgba(0,0,0,.045) 1px, transparent 1px) 0 0 / 100% 20px, linear-gradient(90deg, rgba(0,0,0,.045) 1px, transparent 1px) 0 0 / 20px 100%, #ECEAE4", light: true },
  noche: { label: "Noche", css: "radial-gradient(2px 2px at 20% 30%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 70% 60%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 40% 80%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 85% 15%, #fff 50%, transparent 51%), linear-gradient(180deg, #0b1030 0%, #1b1446 60%, #3a1d52 100%)" },
  lima: { label: "Lima", css: "linear-gradient(160deg, #e9ff9b 0%, #c6ff3a 45%, #4f8a10 100%)", light: true },
  vhs: { label: "VHS", css: "repeating-linear-gradient(0deg, rgba(255,255,255,.04) 0 2px, transparent 2px 4px), linear-gradient(135deg, #ff3d7f 0%, #7a2cff 50%, #00d4ff 100%)" },
  grafito: { label: "Grafito", css: "linear-gradient(180deg, #2b2a30 0%, #151418 100%)" },
};
const ACCENTS = ["#FF5C9A", "#C6FF3A", "#9ED8FF", "#1BA1E2", "#FFB43B", "#B98BFF", "#F5F5F7", "#121015"];
const PALETTES: Record<Exclude<Pal, "accent" | "mono">, Record<AppId, string>> = {
  multi: { wall: "#E8338A", friends: "#1BA1E2", mp3: "#F09609", frags: "#8CBF26", settings: "#6D6D78" },
  pastel: { wall: "#FFB3D1", friends: "#AFD9FF", mp3: "#FFD9A3", frags: "#C4EBA8", settings: "#D6CFF2" },
};

export const DEFAULT_LOOK: Look = {
  wallpaper: "card", wpColor: "#1d3b30", dim: 0, fx: "card",
  tileStyle: "glass", tilePal: "multi", live: true, iconStyle: "gel", iconPal: "multi",
  theme: "dark", accent: "#FF5C9A", font: "sans", radius: 14, nav: "pearl",
};
const STYLE_KEYS = Object.keys({ ...DEFAULT_LOOK, ink: "", wpImage: "" }) as (keyof Look)[];
const DEFAULT_PREFS: Prefs = { skin: "ipod", wallOn: true, whoWrites: "all", resources: true, downloads: true, hidden: [] };

/** Themes = a few values in code. A card stores only the theme's id and what the owner changed on top. */
const THEMES: { id: string; label: string; look: Partial<Look> }[] = [
  { id: "myland", label: "myLand", look: {} },
  { id: "lumia", label: "Mosaico", look: { wallpaper: "negro", tileStyle: "solid", tilePal: "multi", iconStyle: "flat", iconPal: "multi", radius: 0, nav: "keys", accent: "#1BA1E2", fx: "none" } },
  { id: "bb", label: "Clásico", look: { wallpaper: "bb", tileStyle: "bevel", tilePal: "mono", iconStyle: "bb", iconPal: "multi", radius: 6, nav: "pearl", accent: "#4FB3FF", fx: "none", live: false } },
  { id: "y2k", label: "Cyber Y2K", look: { wallpaper: "y2k", theme: "light", tileStyle: "glass", tilePal: "accent", iconStyle: "gel", iconPal: "accent", accent: "#3D7BFF", radius: 18, font: "round", fx: "holo" } },
  { id: "pastel", label: "Pastel", look: { wallpaper: "pastel", theme: "light", tileStyle: "solid", tilePal: "pastel", iconStyle: "gel", iconPal: "pastel", accent: "#FF8FC4", radius: 22, font: "round", nav: "bar", fx: "glitter" } },
  { id: "minimal", label: "Mínimo retro", look: { wallpaper: "papel", theme: "light", tileStyle: "outline", tilePal: "mono", iconStyle: "line", iconPal: "mono", accent: "#121015", radius: 4, font: "mono", nav: "bar", fx: "none", live: false } },
  { id: "aero", label: "Aero", look: { wallpaper: "nube", theme: "light", tileStyle: "glass", tilePal: "multi", iconStyle: "gel", iconPal: "multi", accent: "#1BA1E2", radius: 16 } },
  { id: "pixel", label: "Pixel", look: { wallpaper: "vhs", tileStyle: "outline", tilePal: "accent", iconStyle: "pixel", iconPal: "accent", accent: "#C6FF3A", font: "mono", radius: 0, fx: "scan" } },
  { id: "noche", label: "Noche", look: { wallpaper: "noche", tileStyle: "glass", tilePal: "accent", iconStyle: "flat", iconPal: "accent", accent: "#B98BFF", radius: 18, fx: "glitter" } },
];
const themeOf = (id: string) => THEMES.find(t => t.id === id) ?? THEMES[0];
const resolve = (c: Cfg): Look => ({ ...DEFAULT_LOOK, ...themeOf(c.theme).look, ...c.over });

/** A wall customized today (card.commentsBox + card.wallEffects), as some 5.800 cards have it. */
const LEGACY_BOX = { bgMode: "own", font: "Space Mono", color: "#E9FFE0", accent: "#C6FF3A", radius: 6, fxMode: "none", button: { icon: "bubble" } } as const;
const LEGACY_WALLFX = { bg: { color: "#10261d" } };
/** Today's fields → the new look, 1 to 1. Nothing is written to do this: it is read like this. */
function fromLegacy(box: typeof LEGACY_BOX, wfx: typeof LEGACY_WALLFX): Partial<Look> {
  return {
    ...(box.bgMode === "own" ? { wallpaper: "color", wpColor: wfx.bg.color } : {}),
    ...(box.fxMode === "none" ? { fx: "none" as Fx } : {}),
    font: /mono|courier/i.test(box.font) ? "mono" : "sans", ink: box.color, accent: box.accent, radius: box.radius,
  };
}

// ── Icons (stroke, 24 px grid; the shell's own paths where they exist) ─────────────────────────────────────────────
const PATH = {
  wall: SHELL_ICON.wall, friends: SHELL_ICON.social, bell: SHELL_ICON.bell, home: SHELL_ICON.home, feed: SHELL_ICON.feed,
  explore: SHELL_ICON.explore, rooms: SHELL_ICON.rooms, edit: SHELL_ICON.edit, plus: SHELL_ICON.note,
  mp3: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  frags: "M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  back: "M15 5l-7 7 7 7", flip: "M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z", reply: "M10 8V4L3 11l7 7v-4c5 0 8 1.5 10 5-1-5-4-9-10-11z",
  close: "M6 6l12 12M18 6L6 18", search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  repost: "M7 7h10v4M17 17H7v-4M14 4l3 3-3 3M10 20l-3-3 3-3", star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  prev: "M6 5v14M19 5L9 12l10 7z", next: "M18 5v14M5 5l10 7-10 7z", play: "M7 4l13 8-13 8z", pause: "M7 4h4v16H7zM13 4h4v16h-4z",
  eyeOff: "M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a15.6 15.6 0 0 1-2.6 3.1M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.7 8.7 0 0 0 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", check: "M5 12.5l4.5 4.5L19 7.5", undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
};
type IconName = keyof typeof PATH;
function Icon({ n, s = 18, w = 1.8, fill }: { n: IconName; s?: number; w?: number; fill?: boolean }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATH[n]} />
    </svg>
  );
}

function Avatar({ who, size = 32, radius = "50%" }: { who: Person; size?: number; radius?: string }) {
  return (
    <span aria-hidden="true" className="pk-av" style={{ width: size, height: size, borderRadius: radius, fontSize: size * 0.42,
      background: `linear-gradient(145deg, hsl(${who.hue} 85% 68%), hsl(${who.hue2} 70% 42%))` }}>
      {who.handle.replace(/[^a-z]/gi, "").slice(0, 1).toUpperCase()}
    </span>
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function onColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return "#fff";
  const n = parseInt(m[1], 16); const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => { const c = v / 255; return c <= 0.04 ? c / 12.9 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#17151c" : "#ffffff";
}
const palColor = (look: Look, pal: Pal, app: AppId) =>
  pal === "multi" || pal === "pastel" ? PALETTES[pal][app] : pal === "accent" ? look.accent : look.theme === "light" ? "#2a2830" : "#3a3940";
/** --pk-c (the color) and --pk-on (readable text on it) for a tile or an icon. */
const cVars = (c: string): React.CSSProperties => ({ ["--pk-c" as string]: c, ["--pk-on" as string]: onColor(c) });

// ── Player state (one per phone: the tile and the app share it, like the real RetroPlayer's single <audio>) ─────────
function usePlayer() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(38);
  useEffect(() => {
    if (!playing) return;
    const iv = window.setInterval(() => setT(v => (v + 1) % TRACKS[i].dur), 1000);
    return () => window.clearInterval(iv);
  }, [playing, i]);
  return { i, playing, t, track: TRACKS[i], toggle: () => setPlaying(v => !v), go: (d: number) => { setI(v => (v + d + TRACKS.length) % TRACKS.length); setT(0); } };
}
type Player = ReturnType<typeof usePlayer>;

/** What the card would store for this look (the readout under the phone). Today's fields keep their place. */
function stored(cfg: Cfg, prefs: Prefs) {
  const o = cfg.over;
  const commentsBox: Record<string, unknown> = {};
  if (o.wallpaper === "card") commentsBox.bgMode = "card";
  if (o.wallpaper === "color" || o.wallpaper === "image") commentsBox.bgMode = "own";
  if (o.fx === "card" || o.fx === "none") commentsBox.fxMode = o.fx;
  if (o.fx && o.fx !== "card" && o.fx !== "none") commentsBox.fxMode = "own";
  if (o.font) commentsBox.font = { sans: "Geist", round: "Quicksand", mono: "Space Mono", serif: "Playfair Display" }[o.font];
  if (o.ink) commentsBox.color = o.ink;
  if (o.accent) commentsBox.accent = o.accent;
  if (o.radius !== undefined) commentsBox.radius = o.radius;
  if (!prefs.wallOn) commentsBox.hidden = true;
  const wallEffects: Record<string, unknown> = {};
  if (o.wallpaper === "color") wallEffects.bg = { color: o.wpColor ?? DEFAULT_LOOK.wpColor };
  if (o.wallpaper === "image") wallEffects.bg = { image: "…/tu-imagen.jpg" };
  if (commentsBox.fxMode === "own") wallEffects.fx = o.fx;
  const pocket: Record<string, unknown> = {};
  if (cfg.theme !== "myland") pocket.t = cfg.theme;
  if (o.wallpaper && WALLPAPERS[o.wallpaper] && o.wallpaper !== "card") pocket.wp = o.wallpaper;
  const short: Partial<Record<keyof Look, string>> = { dim: "dim", tileStyle: "tile", tilePal: "tp", live: "live", iconStyle: "ic", iconPal: "ip", theme: "th", nav: "nav" };
  for (const [k, s] of Object.entries(short)) if (o[k as keyof Look] !== undefined) pocket[s] = o[k as keyof Look];
  if (prefs.hidden.length) pocket.hide = prefs.hidden;
  const card: Record<string, unknown> = {};
  if (Object.keys(commentsBox).length) card.commentsBox = commentsBox;
  if (Object.keys(wallEffects).length) card.wallEffects = wallEffects;
  if (Object.keys(pocket).length) card.pocket = pocket;
  return card;
}

// ── The stage ─────────────────────────────────────────────────────────────────────────────────────────────────────
export default function PocketProto() {
  const [cfg, setCfg] = useState<Cfg>({ theme: "myland", over: {} });
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [undo, setUndo] = useState<Cfg | null>(null);
  const [owner, setOwner] = useState(true);
  const [view, setView] = useState<"perfil" | "social" | "migra">("perfil");
  const [side, setSide] = useState<"front" | "out" | "back" | "in">("front");
  const [stack, setStack] = useState<Screen[]>(["home"]);
  const [friendsMode, setFriendsMode] = useState<"view" | "edit" | "add">("view");
  const [setTab, setSetTab] = useState<SetTab>("temas");
  const [scale, setScale] = useState(1);
  const player = usePlayer();
  const look = useMemo(() => resolve(cfg), [cfg]);

  const set = useCallback((patch: Partial<Look>) => setCfg(c => ({ ...c, over: { ...c.over, ...patch } })), []);
  const setPrefs = useCallback((patch: Partial<Prefs>) => setPrefsState(p => ({ ...p, ...patch })), []);
  const applyTheme = useCallback((id: string) => setCfg(c => { setUndo(c); return { theme: id, over: {} }; }), []);
  const resetOver = useCallback(() => setCfg(c => { setUndo(c); return { ...c, over: {} }; }), []);

  // Screenshot / deep-link parameters.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const s = q.get("s");
    const skin = q.get("skin"); if (skin && ["ipod", "stick", "cassette", "disc"].includes(skin)) setPrefs({ skin: skin as Skin });
    const theme = q.get("theme"); if (theme) setCfg({ theme, over: {} });
    if (q.get("legacy") === "1") setCfg({ theme: "myland", over: fromLegacy(LEGACY_BOX, LEGACY_WALLFX) });
    const isVisit = q.get("visit") === "1"; if (isVisit) setOwner(false);
    if (q.get("social") === "1") setView("social");
    if (q.get("migra") === "1") setView("migra");
    const tab = q.get("tab"); if (tab) setSetTab(tab as SetTab);
    if (q.get("hide")) setPrefs({ hidden: q.get("hide")!.split(",") as AppId[] });
    if (s && s !== "front") {
      setSide("back");
      if (s === "friendsEdit") { setStack(["home", "friends"]); setFriendsMode("edit"); }
      else if (s === "friendsAdd") { setStack(["home", "friends"]); setFriendsMode("add"); }
      else if (s === "settings" && isVisit) setStack(["home"]); // a visit never gets Personalizar, not even by link
      else if (s !== "home") setStack(["home", s as Screen]);
    }
  }, [setPrefs]);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerWidth - 24) / WALL_W, (window.innerHeight - 190) / WALL_H));
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const flip = useCallback(() => {
    setSide(s => {
      if (s === "front") { window.setTimeout(() => setSide("back"), 230); return "out"; }
      if (s === "back") { window.setTimeout(() => { setSide("front"); setStack(["home"]); setFriendsMode("view"); }, 230); return "in"; }
      return s;
    });
  }, []);
  const open = (sc: Screen) => { if (sc === "settings" && !owner) return; setFriendsMode("view"); setStack(st => [...st, sc]); };
  const back = () => { if (friendsMode !== "view") { setFriendsMode("view"); return; } setStack(st => (st.length > 1 ? st.slice(0, -1) : st)); };
  const home = () => { setFriendsMode("view"); setStack(["home"]); };
  const asVisit = () => { setOwner(false); setFriendsMode("view"); setStack(st => st.filter(x => x !== "settings")); };

  const phone: PhoneProps = { look, cfg, set, applyTheme, resetOver, undo, onUndo: () => { if (undo) { setCfg(undo); setUndo(null); } },
    prefs, setPrefs, owner, screen: stack.at(-1) ?? "home", open, back, home, flip, player, friendsMode, setFriendsMode, setTab, onSetTab: setSetTab };
  const json = JSON.stringify(stored(cfg, prefs));

  return (
    <div className="pk-stage">
      <header className="pk-proto-bar" data-no-i18n="">
        <span className="pk-proto-title">Pocket OS · prototipo</span>
        <div className="pk-seg" role="tablist" aria-label="Ver como">
          <button type="button" role="tab" aria-selected={owner} onClick={() => setOwner(true)}>Dueña</button>
          <button type="button" role="tab" aria-selected={!owner} onClick={asVisit}>Visita</button>
        </div>
        <div className="pk-seg" role="tablist" aria-label="Pantalla">
          <button type="button" role="tab" aria-selected={view === "perfil"} onClick={() => setView("perfil")}>Perfil</button>
          <button type="button" role="tab" aria-selected={view === "social"} onClick={() => setView("social")}>Social › Avisos</button>
          <button type="button" role="tab" aria-selected={view === "migra"} onClick={() => setView("migra")}>Migración</button>
        </div>
        <button type="button" className="pk-proto-btn" onClick={() => { setCfg({ theme: "myland", over: {} }); setPrefsState(DEFAULT_PREFS); home(); setSide("front"); setView("perfil"); setOwner(true); setUndo(null); }}>Reiniciar</button>
      </header>

      {view === "social" && <SocialAvisos />}
      {view === "migra" && <Migration />}
      {view === "perfil" && (
        <div className="pk-room">
          <div className="pk-turn" data-side={side} style={{ width: WALL_W * scale, height: WALL_H * scale }}>
            {(side === "front" || side === "out") && <CardFront onFlip={flip} leaving={side === "out"} scale={scale} canFlip={owner || prefs.wallOn} />}
            {(side === "back" || side === "in") && (
              <div className={`pk-backwrap${side === "in" ? " pk-leaving" : ""}`} style={{ transform: `scale(${scale})` }}>
                <Phone {...phone} />
              </div>
            )}
          </div>
          {side === "front" && <p className="pk-hint">{owner || prefs.wallOn ? "Toca «Muro» en la card para darla vuelta" : "La dueña ocultó su celular: la visita no ve el botón"}</p>}
          {side === "back" && (
            <p className="pk-saved" data-no-i18n="">
              <b>{owner ? "Se guarda en la card" : "La visita solo lee lo publicado"}</b> · {json.length} bytes · <code>{json === "{}" ? "{} (nada: igual que hoy)" : json}</code>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ── The front (a stand-in for ProfileCard) ────────────────────────────────────────────────────────────────────────
function CardFront({ onFlip, leaving, scale, canFlip }: { onFlip: () => void; leaving: boolean; scale: number; canFlip: boolean }) {
  return (
    <div className={`pk-front${leaving ? " pk-leaving" : ""}`} style={{ transform: `scale(${scale})` }}>
      <div className="pk-front__photo"><Avatar who={OWNER} size={132} /></div>
      <div className="pk-front__name">lunita.exe</div>
      <div className="pk-front__handle">@lunita.exe</div>
      <div className="pk-front__status">coleccionando brillitos desde 2004</div>
      <div className="pk-front__stats"><span><b>1,2 k</b> visitas</span><span><b>214</b> favoritos</span><span><b>32</b> posts</span></div>
      {canFlip && <button type="button" className="pk-front__wall" onClick={onFlip} aria-label="Abrir el muro (dar vuelta la card)"><Icon n="wall" s={22} /></button>}
    </div>
  );
}

// ── The phone ─────────────────────────────────────────────────────────────────────────────────────────────────────
interface PhoneProps {
  look: Look; cfg: Cfg; set: (p: Partial<Look>) => void; applyTheme: (id: string) => void; resetOver: () => void;
  undo: Cfg | null; onUndo: () => void; prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void;
  owner: boolean; screen: Screen; open: (s: Screen) => void; back: () => void; home: () => void; flip: () => void; player: Player;
  friendsMode: "view" | "edit" | "add"; setFriendsMode: (m: "view" | "edit" | "add") => void; setTab: SetTab; onSetTab: (t: SetTab) => void;
  preview?: boolean;
}
function wallCss(look: Look): string {
  if (look.wallpaper === "color") return look.wpColor;
  if (look.wallpaper === "image" && look.wpImage) return `center / cover no-repeat url("${look.wpImage}")`;
  return (WALLPAPERS[look.wallpaper] ?? WALLPAPERS.card).css;
}
function lookVars(look: Look): React.CSSProperties {
  const light = look.theme === "light";
  return {
    ["--pk-wall" as string]: wallCss(look), ["--pk-dim" as string]: String(look.dim / 100), ["--pk-accent" as string]: look.accent, ["--pk-r" as string]: `${look.radius}px`,
    ["--pk-ink" as string]: look.ink ?? (light ? "#17151c" : "#F5F5F7"),
    ["--pk-ink2" as string]: look.ink ? `color-mix(in srgb, ${look.ink} 66%, transparent)` : light ? "rgba(23,21,28,.62)" : "rgba(245,245,247,.66)",
    ["--pk-panel" as string]: light ? "rgba(255,255,255,.72)" : "rgba(18,16,21,.62)", ["--pk-line" as string]: light ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.12)",
    ["--pk-font" as string]: { mono: "var(--font-mono), ui-monospace, monospace", serif: "Georgia, 'Times New Roman', serif", round: "ui-rounded, 'Arial Rounded MT Bold', 'Nunito', var(--font-sans), sans-serif", sans: "var(--font-sans), system-ui, sans-serif" }[look.font],
  };
}

function Phone(p: PhoneProps) {
  const { look, screen } = p;
  const cls = `pk-phone pk-t-${look.theme} pk-ts-${look.tileStyle} pk-ic-${look.iconStyle} pk-nav-${look.nav} pk-fx-${look.fx} pk-f-${look.font}${look.live ? " pk-live" : ""}`;
  return (
    <div className={cls} style={lookVars(look)}
      role={p.preview ? undefined : "dialog"} aria-label={p.preview ? undefined : "Celular de @lunita.exe"} aria-hidden={p.preview || undefined}>
      <div className="pk-wallpaper" aria-hidden="true" />
      <StatusBar />
      <div className="pk-screen" key={screen}>
        {screen === "home" && <Home {...p} />}
        {screen === "wall" && <WallApp {...p} />}
        {screen === "friends" && <FriendsApp {...p} />}
        {screen === "mp3" && <Mp3App {...p} />}
        {screen === "frags" && <FragsApp {...p} />}
        {screen === "settings" && p.owner && <SettingsApp {...p} />}
      </div>
      <NavBar {...p} />
    </div>
  );
}

function StatusBar() {
  return (
    <div className="pk-status">
      <span className="pk-status__carrier">myLand</span>
      <span className="pk-status__time">4:20</span>
      <span className="pk-status__right">
        <svg width="16" height="11" viewBox="0 0 16 11" aria-hidden="true">{[0, 1, 2, 3].map(k => <rect key={k} x={k * 4} y={8 - k * 2.5} width="3" height={3 + k * 2.5} rx=".6" fill="currentColor" opacity={k === 3 ? 0.35 : 1} />)}</svg>
        <svg width="22" height="11" viewBox="0 0 22 11" aria-hidden="true"><rect x=".5" y=".5" width="18" height="10" rx="2.5" fill="none" stroke="currentColor" opacity=".6" /><rect x="2" y="2" width="12" height="7" rx="1.2" fill="currentColor" /><rect x="19.6" y="3.5" width="1.8" height="4" rx=".8" fill="currentColor" opacity=".6" /></svg>
      </span>
    </div>
  );
}

function NavBar({ look, screen, back, home, flip, preview }: PhoneProps) {
  return (
    <nav className="pk-nav" aria-label="Navegación del celular">
      <button type="button" onClick={back} disabled={screen === "home" || preview} aria-label="Atrás"><Icon n="back" s={20} /></button>
      <button type="button" className="pk-nav__pearl" onClick={home} disabled={preview} aria-label="Inicio">
        {look.nav === "keys" ? <Icon n="home" s={20} /> : <span />}
      </button>
      <button type="button" onClick={flip} disabled={preview} aria-label="Volver al frente"><Icon n="flip" s={20} /></button>
    </nav>
  );
}

// ── Home ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const APPS: { id: AppId; label: string; icon: IconName; owner?: boolean; fixed?: boolean }[] = [
  { id: "wall", label: "Muro", icon: "wall", fixed: true }, { id: "friends", label: "Amigos", icon: "friends" }, { id: "mp3", label: "MP3", icon: "mp3" },
  { id: "frags", label: "Fragmentos", icon: "frags" }, { id: "settings", label: "Personalizar", icon: "settings", owner: true },
];
/** What the viewer gets: the owner sees every app (hidden ones marked); a visit gets neither Personalizar nor hidden apps. */
const appsFor = (owner: boolean, hidden: AppId[]) => APPS.filter(a => (owner ? true : !a.owner && !hidden.includes(a.id)));

function Home(p: PhoneProps) {
  const { look, open, owner, prefs } = p;
  const apps = appsFor(owner, prefs.hidden);
  const showMp3 = owner || !prefs.hidden.includes("mp3");
  const showFriends = owner || !prefs.hidden.includes("friends");
  return (
    <div className="pk-home">
      <div className="pk-home__head">
        <Avatar who={OWNER} size={26} />
        <span className="pk-home__who">@lunita.exe</span>
        <span className="pk-home__date">dom 14 dic</span>
      </div>
      <WallTile {...p} />
      {(showMp3 || showFriends) && (
        <div className="pk-home__row" style={{ gridTemplateColumns: showMp3 && showFriends ? "1fr 1fr" : "1fr" }}>
          {showMp3 && <Mp3Tile {...p} />}
          {showFriends && <FriendsTile {...p} />}
        </div>
      )}
      <div className="pk-apps" role="list" aria-label="Aplicaciones" style={{ gridTemplateColumns: `repeat(${apps.length}, minmax(0, 1fr))` }}>
        {apps.map(a => (
          <div role="listitem" key={a.id}>
            <button type="button" className="pk-app" onClick={() => open(a.id as Screen)} disabled={p.preview}>
              <span className="pk-app__icon" style={cVars(palColor(look, look.iconPal, a.id))}><Icon n={a.icon} s={24} w={2} /></span>
              <span className="pk-app__label">{a.label}</span>
              {owner && prefs.hidden.includes(a.id) && <span className="pk-app__hidden" title="Oculta para las visitas"><Icon n="eyeOff" s={11} w={2.4} /></span>}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Tile({ app, look, className = "", children, onOpen, label, preview }: { app: AppId; look: Look; className?: string; children: React.ReactNode; onOpen: () => void; label: string; preview?: boolean }) {
  return (
    <section className={`pk-tile ${className}`} style={cVars(palColor(look, look.tilePal, app))} aria-label={label}>
      {children}
      <button type="button" className="pk-tile__open" onClick={onOpen} disabled={preview} aria-label={`Abrir ${label}`} />
    </section>
  );
}

function WallTile({ look, open, preview }: PhoneProps) {
  // Same posts the wall app shows (in the real thing: one useWall per back, shared by the tile and the app).
  return (
    <section className="pk-tile pk-tile--wall" style={cVars(palColor(look, look.tilePal, "wall"))} aria-label="Muro: posts recientes">
      <button type="button" className="pk-tile__head" onClick={() => open("wall")} disabled={preview}>
        <Icon n="wall" s={16} w={2} /><span>Muro</span><span className="pk-tile__count">32</span><span className="pk-tile__more">Ver todo</span>
      </button>
      <div className="pk-wallfeed" tabIndex={preview ? -1 : 0} aria-label="Posts recientes (desliza)"
        onWheel={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()}>
        {POSTS.slice(0, 6).map(post => (
          <button type="button" key={post.id} className="pk-mini" onClick={() => open("wall")} disabled={preview}>
            <Avatar who={post.who} size={24} />
            <span className="pk-mini__body">
              <span className="pk-mini__meta">@{post.who.handle} · {post.at}{post.pinned && <span className="pk-mini__pin"><Icon n="pin" s={10} w={2.2} /></span>}</span>
              <span className="pk-mini__text">{post.body}</span>
            </span>
            <span className="pk-mini__likes"><Icon n="heart" s={11} w={2.2} />{post.likes}</span>
          </button>
        ))}
        <div className="pk-mini__end">Toca para ver el muro completo</div>
      </div>
    </section>
  );
}

function Mp3Tile({ look, open, player, preview }: PhoneProps) {
  return (
    <Tile app="mp3" look={look} className="pk-tile--mp3" onOpen={() => open("mp3")} label="MP3" preview={preview}>
      <div className="pk-tile__label"><Icon n="mp3" s={14} w={2} />MP3</div>
      <div className={`pk-eq${player.playing ? " pk-eq--on" : ""}`} aria-hidden="true">{[0, 1, 2, 3, 4].map(k => <i key={k} style={{ animationDelay: `${k * 0.13}s` }} />)}</div>
      <div className="pk-tile__title">{player.track.title}</div>
      <div className="pk-tile__sub">{player.playing ? "Sonando" : "En pausa"} · {player.i + 1} de {TRACKS.length}</div>
      <button type="button" className="pk-tile__play" onClick={e => { e.stopPropagation(); player.toggle(); }} disabled={preview} aria-label={player.playing ? "Pausar" : "Reproducir"}>
        <Icon n={player.playing ? "pause" : "play"} s={14} fill />
      </button>
    </Tile>
  );
}

function FriendsTile({ look, open, preview }: PhoneProps) {
  return (
    <Tile app="friends" look={look} className="pk-tile--friends" onOpen={() => open("friends")} label="Mejores amigos" preview={preview}>
      <div className="pk-flipper">
        <div className="pk-flipper__a">{FRIENDS.map(f => <Avatar key={f.handle} who={f} size={28} radius="var(--pk-av-r)" />)}</div>
        <div className="pk-flipper__b"><b>9</b><span>mejores amigos</span></div>
      </div>
      <div className="pk-tile__label pk-tile__label--bottom"><Icon n="friends" s={14} w={2} />Amigos</div>
    </Tile>
  );
}

// ── Apps ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function AppBar({ title, icon, app, look, right }: { title: string; icon: IconName; app: AppId; look: Look; right?: React.ReactNode }) {
  return (
    <div className="pk-appbar" style={cVars(palColor(look, look.iconPal, app))}>
      <span className="pk-appbar__icon"><Icon n={icon} s={16} w={2} /></span>
      <h2 className="pk-appbar__title">{title}</h2>
      {right}
    </div>
  );
}

function WallApp({ look, owner, prefs }: PhoneProps) {
  const canWrite = owner || prefs.whoWrites === "all";
  return (
    <div className="pk-appview">
      <AppBar title="Muro" icon="wall" app="wall" look={look} right={<span className="pk-appbar__meta">32 posts</span>} />
      <div className="pk-scroll pk-wall">
        {POSTS.map(post => <WallPost key={post.id} post={post} />)}
      </div>
      <div className="pk-composer">
        {canWrite ? (owner ? "Escribe algo en tu muro" : "Escribe en el muro de @lunita.exe") : "Solo @lunita.exe escribe en su muro"}
        <Icon n={canWrite ? "edit" : "lock"} s={16} />
      </div>
    </div>
  );
}
function WallPost({ post }: { post: Post }) {
  return (
    <article className={`pk-post${post.pinned ? " pk-post--pinned" : ""}`}>
      <Avatar who={post.who} size={34} radius="10px" />
      <div className="pk-post__main">
        <div className="pk-post__meta"><b>@{post.who.handle}</b><span>{post.at}</span>{post.pinned && <span className="pk-post__pin"><Icon n="pin" s={11} w={2} />Fijado</span>}</div>
        <div className="pk-post__bubble" style={post.bubble ? { background: post.bubble, color: post.ink } : undefined}>{post.body}</div>
        <div className="pk-post__acts"><span><Icon n="heart" s={13} />{post.likes}</span><span><Icon n="reply" s={13} />{post.replies}</span><span><Icon n="repost" s={13} /></span></div>
      </div>
    </article>
  );
}

function FriendsApp({ look, owner, friendsMode, setFriendsMode }: PhoneProps) {
  const [list, setList] = useState<Person[]>(FRIENDS);
  const editing = owner && friendsMode === "edit";
  if (owner && friendsMode === "add") return <FriendsAdd look={look} count={list.length} onAdd={who => { setList(l => (l.length < 9 ? [...l, who] : l)); setFriendsMode("edit"); }} />;
  return (
    <div className="pk-appview">
      <AppBar title="Mejores amigos" icon="friends" app="friends" look={look}
        right={owner ? <button type="button" className="pk-chipbtn" onClick={() => setFriendsMode(editing ? "view" : "edit")}>{editing ? "Listo" : "Editar"}</button> : <span className="pk-appbar__meta">{list.length} de 9</span>} />
      <div className={`pk-friends${editing ? " pk-friends--edit" : ""}`} role="list">
        {list.map(f => (
          <div key={f.handle} role="listitem" className="pk-friend">
            <a href={editing ? undefined : `#/${f.handle}`} className="pk-friend__link" aria-label={`Ir al perfil de @${f.handle}`} onClick={e => e.preventDefault()}>
              <span className="pk-friend__icon"><Avatar who={f} size={64} radius="var(--pk-av-r)" /></span>
              <span className="pk-friend__name">{f.handle}</span>
            </a>
            {editing && <button type="button" className="pk-friend__x" aria-label={`Quitar a @${f.handle}`} onClick={() => setList(l => l.filter(x => x !== f))}><Icon n="close" s={12} w={2.6} /></button>}
          </div>
        ))}
        {editing && list.length < 9 && (
          <div role="listitem" className="pk-friend">
            <button type="button" className="pk-friend__link pk-friend__add" onClick={() => setFriendsMode("add")}>
              <span className="pk-friend__icon"><Icon n="plus" s={26} w={2} /></span><span className="pk-friend__name">Agregar</span>
            </button>
          </div>
        )}
      </div>
      {editing && <p className="pk-foot">{list.length} de 9 · toca la X para quitar. Los cambios se guardan juntos al tocar «Listo».</p>}
    </div>
  );
}

function FriendsAdd({ look, count, onAdd }: { look: Look; count: number; onAdd: (p: Person) => void }) {
  return (
    <div className="pk-appview">
      <AppBar title="Agregar amigo" icon="friends" app="friends" look={look} right={<span className="pk-appbar__meta">{count} de 9</span>} />
      <label className="pk-search"><Icon n="search" s={16} /><input placeholder="Buscar por @" defaultValue="" aria-label="Buscar por @" /></label>
      <div className="pk-scroll">
        <div className="pk-section">De tus favoritos</div>
        {[...SEARCH_RESULTS, FRIENDS[8]].map(f => (
          <div key={f.handle} className="pk-row">
            <Avatar who={f} size={36} radius="10px" />
            <span className="pk-row__name">@{f.handle}</span>
            <button type="button" className="pk-chipbtn pk-chipbtn--pri" onClick={() => onAdd(f)} disabled={count >= 9}>Agregar</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const SKINS: { id: Skin; label: string }[] = [{ id: "ipod", label: "iPod" }, { id: "stick", label: "MP3 stick" }, { id: "cassette", label: "Walkman" }, { id: "disc", label: "Discman" }];
function Mp3App({ look, prefs, setPrefs, owner, player }: PhoneProps) {
  return (
    <div className="pk-appview">
      <AppBar title="MP3" icon="mp3" app="mp3" look={look} />
      {owner && (
        <div className="pk-skins" role="radiogroup" aria-label="Estilo del reproductor">
          {SKINS.map(s => <button key={s.id} type="button" role="radio" aria-checked={prefs.skin === s.id} onClick={() => setPrefs({ skin: s.id })}>{s.label}</button>)}
        </div>
      )}
      <div className="pk-device-wrap"><Device skin={prefs.skin} player={player} /></div>
      <ol className="pk-tracks">
        {TRACKS.map((tr, k) => (
          <li key={tr.title} aria-current={k === player.i || undefined}><span>{k + 1}</span>{tr.title}<em>{fmt(tr.dur)}</em></li>
        ))}
      </ol>
    </div>
  );
}

function Device({ skin, player }: { skin: Skin; player: Player }) {
  const { track, playing, t, toggle, go, i } = player;
  const pct = `${(t / track.dur) * 100}%`;
  if (skin === "ipod") return (
    <div className="pk-ipod">
      <div className="pk-ipod__screen">
        <div className="pk-ipod__bar"><span>{playing ? "Sonando" : "Pausa"}</span><span>{i + 1} de {TRACKS.length}</span></div>
        <div className="pk-ipod__art" />
        <div className="pk-ipod__info"><b>{track.title}</b><span>@{track.artist}</span></div>
        <div className="pk-prog"><i style={{ width: pct }} /></div>
        <div className="pk-ipod__times"><span>{fmt(t)}</span><span>-{fmt(track.dur - t)}</span></div>
      </div>
      <div className="pk-wheel">
        <button type="button" className="pk-wheel__menu" aria-label="Menú">MENU</button>
        <button type="button" className="pk-wheel__prev" onClick={() => go(-1)} aria-label="Anterior"><Icon n="prev" s={13} fill /></button>
        <button type="button" className="pk-wheel__next" onClick={() => go(1)} aria-label="Siguiente"><Icon n="next" s={13} fill /></button>
        <button type="button" className="pk-wheel__pp" onClick={toggle} aria-label="Play / pausa"><Icon n="play" s={11} fill /><Icon n="pause" s={11} fill /></button>
        <button type="button" className="pk-wheel__center" onClick={toggle} aria-label="Play / pausa" />
      </div>
    </div>
  );
  if (skin === "stick") return (
    <div className="pk-stick">
      <div className="pk-stick__brand">MYLAND MP3 · 512 MB</div>
      <div className="pk-stick__lcd">
        <div className="pk-stick__row"><span>{String(i + 1).padStart(2, "0")}</span><span>{playing ? "PLAY" : "STOP"}</span><span>BAT ▮▮▮</span></div>
        <div className="pk-stick__title"><span className={playing ? "pk-marquee" : undefined}>{track.title.toUpperCase()} — @{track.artist.toUpperCase()}</span></div>
        <div className="pk-stick__row"><span>{fmt(t)}</span><span className="pk-stick__seg" aria-hidden="true">{[...Array(12)].map((_, k) => <i key={k} className={k < (t / track.dur) * 12 ? "on" : ""} />)}</span><span>{fmt(track.dur)}</span></div>
      </div>
      <div className="pk-stick__keys">
        <button type="button" onClick={() => go(-1)} aria-label="Anterior"><Icon n="prev" s={14} fill /></button>
        <button type="button" className="pk-stick__play" onClick={toggle} aria-label="Play / pausa"><Icon n={playing ? "pause" : "play"} s={16} fill /></button>
        <button type="button" onClick={() => go(1)} aria-label="Siguiente"><Icon n="next" s={14} fill /></button>
      </div>
      <div className="pk-stick__strap" aria-hidden="true" />
    </div>
  );
  if (skin === "cassette") return (
    <div className="pk-walkman">
      <div className="pk-walkman__window">
        <div className="pk-tape">
          <div className="pk-tape__label"><b>SIDE A</b><span>mix de @lunita.exe</span><em>{track.title}</em></div>
          <div className="pk-tape__reels"><i className={playing ? "spin" : ""} /><span /><i className={playing ? "spin" : ""} /></div>
        </div>
      </div>
      <div className="pk-walkman__keys">
        <button type="button" onClick={() => go(-1)} aria-label="Rebobinar"><Icon n="prev" s={14} fill /></button>
        <button type="button" onClick={toggle} aria-label="Play / pausa" className={playing ? "down" : ""}><Icon n="play" s={14} fill /></button>
        <button type="button" onClick={toggle} aria-label="Stop"><Icon n="pause" s={14} fill /></button>
        <button type="button" onClick={() => go(1)} aria-label="Adelantar"><Icon n="next" s={14} fill /></button>
      </div>
      <div className="pk-walkman__brand">myLand <span>STEREO</span></div>
    </div>
  );
  return (
    <div className="pk-disc">
      <div className={`pk-disc__cd${playing ? " spin" : ""}`}><span /></div>
      <div className="pk-disc__lcd"><span>{String(i + 1).padStart(2, "0")}</span><span>{fmt(t)}</span><span className="pk-disc__esp">ESP</span></div>
      <div className="pk-disc__keys">
        <button type="button" onClick={() => go(-1)} aria-label="Anterior"><Icon n="prev" s={13} fill /></button>
        <button type="button" onClick={toggle} aria-label="Play / pausa"><Icon n={playing ? "pause" : "play"} s={14} fill /></button>
        <button type="button" onClick={() => go(1)} aria-label="Siguiente"><Icon n="next" s={13} fill /></button>
      </div>
    </div>
  );
}

function FragsApp({ look }: PhoneProps) {
  return (
    <div className="pk-appview">
      <AppBar title="Fragmentos" icon="frags" app="frags" look={look} right={<span className="pk-appbar__meta">stickers e imágenes</span>} />
      <div className="pk-frags">
        {FRAGMENTS.map((f, k) => <div key={k} className="pk-frag" style={{ background: `linear-gradient(150deg, hsl(${f.hue} 80% 70%), hsl(${f.hue + 40} 70% 40%))` }}><span>{f.label}</span></div>)}
      </div>
      <p className="pk-foot">Lo mismo que la pestaña Fragmentos de hoy, como app.</p>
    </div>
  );
}

// ── Personalizar (owner only: never rendered for a visit) ─────────────────────────────────────────────────────────
const SET_TABS: { id: SetTab; label: string }[] = [
  { id: "temas", label: "Temas" }, { id: "fondo", label: "Fondo" }, { id: "mosaicos", label: "Mosaicos" },
  { id: "iconos", label: "Íconos" }, { id: "interfaz", label: "Interfaz" }, { id: "visitas", label: "Muro y visitas" },
];
const PAL_OPTS: [string, string][] = [["multi", "Uno por app"], ["pastel", "Pastel"], ["accent", "Mi color"], ["mono", "Grafito"]];

function SettingsApp(p: PhoneProps) {
  const { look, cfg, set, applyTheme, resetOver, undo, onUndo, prefs, setPrefs, setTab, onSetTab } = p;
  const changed = STYLE_KEYS.filter(k => cfg.over[k] !== undefined).length;
  const onImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    set({ wallpaper: "image", wpImage: URL.createObjectURL(f) });
  };
  return (
    <div className="pk-appview">
      <AppBar title="Personalizar" icon="settings" app="settings" look={look} />
      <div className="pk-preview" aria-label="Vista previa del inicio">
        <div className="pk-preview__inner"><Phone {...p} screen="home" preview /></div>
      </div>
      <div className="pk-themeline">
        <span>Tema <b>{themeOf(cfg.theme).label}</b>{changed ? ` · ${changed} ${changed === 1 ? "cambio tuyo" : "cambios tuyos"}` : ""}</span>
        {undo ? <button type="button" className="pk-linkbtn" onClick={onUndo}><Icon n="undo" s={13} w={2} />Deshacer</button>
          : changed ? <button type="button" className="pk-linkbtn" onClick={resetOver}>Volver al tema</button> : null}
      </div>
      <div className="pk-skins pk-settabs" role="tablist" aria-label="Qué personalizar">
        {SET_TABS.map(t => <button key={t.id} type="button" role="tab" aria-checked={setTab === t.id} aria-selected={setTab === t.id} onClick={() => onSetTab(t.id)}
          ref={el => { if (el && setTab === t.id) el.parentElement?.scrollTo({ left: el.offsetLeft - 14 }); }}>{t.label}</button>)}
      </div>
      <div className="pk-scroll pk-set">
        {setTab === "temas" && (
          <>
            <div className="pk-themes" role="radiogroup" aria-label="Temas">
              {THEMES.map(t => <ThemeCard key={t.id} id={t.id} label={t.label} active={cfg.theme === t.id} onPick={() => applyTheme(t.id)} />)}
            </div>
            <p className="pk-note">Un tema cambia fondo, mosaicos, íconos, letra y colores juntos. Después puedes tocar cualquier detalle: queda «Tema + tus cambios».</p>
          </>
        )}
        {setTab === "fondo" && (
          <>
            <div className="pk-section">Fondo de pantalla</div>
            <div className="pk-wps" role="radiogroup" aria-label="Fondo de pantalla">
              {Object.entries(WALLPAPERS).map(([id, w]) => (
                <button key={id} type="button" role="radio" aria-checked={look.wallpaper === id} onClick={() => set({ wallpaper: id, ...(w.light !== undefined || look.theme === "light" ? { theme: w.light ? "light" : "dark" } : {}) })}>
                  <span style={{ background: w.css }} />{w.label}
                </button>
              ))}
              <label className="pk-wps__up" aria-checked={look.wallpaper === "color"} role="radio">
                <span style={{ background: look.wpColor }}><input type="color" value={look.wpColor} onChange={e => set({ wallpaper: "color", wpColor: e.target.value })} aria-label="Color de fondo" /></span>Color
              </label>
              <label className="pk-wps__up" aria-checked={look.wallpaper === "image"} role="radio">
                <span style={look.wpImage ? { background: `center / cover url("${look.wpImage}")` } : undefined}>{!look.wpImage && <Icon n="plus" s={18} />}<input type="file" accept="image/*" onChange={onImage} aria-label="Subir imagen de fondo" /></span>Tu imagen
              </label>
            </div>
            <div className="pk-section">Oscurecer el fondo <em>{look.dim}%</em></div>
            <input className="pk-range" type="range" min={0} max={60} step={5} value={look.dim} onChange={e => set({ dim: Number(e.target.value) })} aria-label="Oscurecer el fondo" />
            <div className="pk-section">Efectos del fondo</div>
            <Choice value={look.fx} onChange={v => set({ fx: v as Fx })} options={[["card", "Como la card"], ["none", "Ninguno"], ["glitter", "Brillitos"], ["holo", "Holo"], ["scan", "Líneas"]]} />
            <p className="pk-note">Lo que antes era «Fondo del muro» y «Efectos del muro». En la app real, «Propios» abre la misma galería de Efectos de la card (holo, glitter, strass…).</p>
          </>
        )}
        {setTab === "mosaicos" && (
          <>
            <div className="pk-section">Estilo</div>
            <Choice value={look.tileStyle} onChange={v => set({ tileStyle: v as TileStyle })} options={[["solid", "Sólido"], ["glass", "Vidrio"], ["outline", "Contorno"], ["bevel", "Biselado"]]} />
            <div className="pk-section">Colores</div>
            <Choice value={look.tilePal} onChange={v => set({ tilePal: v as Pal })} options={PAL_OPTS} />
            <label className="pk-switch"><span>Mosaicos vivos<em>se mueven y muestran lo nuevo</em></span>
              <input type="checkbox" checked={look.live} onChange={e => set({ live: e.target.checked })} /><i aria-hidden="true" /></label>
          </>
        )}
        {setTab === "iconos" && (
          <>
            <div className="pk-section">Estilo de íconos</div>
            <Choice value={look.iconStyle} onChange={v => set({ iconStyle: v as IconStyle })} options={[["gel", "Gel"], ["flat", "Plano"], ["bb", "Clásico"], ["line", "Línea"], ["pixel", "Pixel"]]} />
            <div className="pk-section">Color de íconos</div>
            <Choice value={look.iconPal} onChange={v => set({ iconPal: v as Pal })} options={PAL_OPTS} />
            <p className="pk-note">Se usan igual en el inicio, en la barra de cada app y en las fotos de Mejores amigos.</p>
          </>
        )}
        {setTab === "interfaz" && (
          <>
            <div className="pk-section">Modo</div>
            <Choice value={look.theme} onChange={v => set({ theme: v as "dark" | "light" })} options={[["dark", "Oscuro"], ["light", "Claro"]]} />
            <div className="pk-section">Mi color <em>acento y «Mi color»</em></div>
            <Swatches value={look.accent} onChange={v => set({ accent: v })} />
            <div className="pk-section">Color del texto</div>
            <div className="pk-swatches" role="radiogroup" aria-label="Color del texto">
              <button type="button" role="radio" aria-checked={!look.ink} className="pk-sw-auto" onClick={() => set({ ink: undefined })}>Auto</button>
              {["#F5F5F7", "#17151c", "#E9FFE0", "#FFE1EE", "#9ED8FF"].map(c => <button key={c} type="button" role="radio" aria-checked={look.ink === c} aria-label={c} style={{ background: c }} onClick={() => set({ ink: c })} />)}
            </div>
            <div className="pk-section">Letra</div>
            <Choice value={look.font} onChange={v => set({ font: v as Font })} options={[["sans", "myLand"], ["round", "Redonda"], ["mono", "Terminal"], ["serif", "Clásica"]]} />
            <div className="pk-section">Esquinas <em>{look.radius} px</em></div>
            <input className="pk-range" type="range" min={0} max={24} value={look.radius} onChange={e => set({ radius: Number(e.target.value) })} aria-label="Redondez de las esquinas" />
            <div className="pk-section">Barra de abajo</div>
            <Choice value={look.nav} onChange={v => set({ nav: v as Nav })} options={[["pearl", "Perla"], ["keys", "Teclas"], ["bar", "Mínima"]]} />
          </>
        )}
        {setTab === "visitas" && (
          <>
            <label className="pk-switch"><span>Mostrar mi celular<em>apagado: la card no tiene botón para dar vuelta</em></span>
              <input type="checkbox" checked={prefs.wallOn} onChange={e => setPrefs({ wallOn: e.target.checked })} /><i aria-hidden="true" /></label>
            <div className="pk-section">Quién puede escribir en el muro</div>
            <Choice value={prefs.whoWrites} onChange={v => setPrefs({ whoWrites: v as "all" | "me" })} options={[["all", "Todos"], ["me", "Solo yo"]]} />
            <label className="pk-switch"><span>Mostrar mis recursos</span>
              <input type="checkbox" checked={prefs.resources} onChange={e => setPrefs({ resources: e.target.checked })} /><i aria-hidden="true" /></label>
            {prefs.resources && <><div className="pk-section">Permitir descargas</div>
              <Choice value={prefs.downloads ? "all" : "none"} onChange={v => setPrefs({ downloads: v === "all" })} options={[["all", "Todas"], ["none", "Ninguna"]]} /></>}
            <div className="pk-section">Apps que ven las visitas</div>
            {APPS.filter(a => !a.owner && !a.fixed).map(a => (
              <label key={a.id} className="pk-switch pk-switch--tight"><span>{a.label}</span>
                <input type="checkbox" checked={!prefs.hidden.includes(a.id)} onChange={e => setPrefs({ hidden: e.target.checked ? prefs.hidden.filter(x => x !== a.id) : [...prefs.hidden, a.id] })} /><i aria-hidden="true" /></label>
            ))}
            <p className="pk-note"><Icon n="lock" s={12} w={2} /> Personalizar nunca aparece para las visitas. Estos ajustes los aplica la base: una visita no puede cambiarlos ni verlos.</p>
          </>
        )}
      </div>
    </div>
  );
}

/** A theme's mini home, drawn from its own values (cheap: no phone is mounted for it). */
function ThemeCard({ id, label, active, onPick }: { id: string; label: string; active: boolean; onPick: () => void }) {
  const l = resolve({ theme: id, over: {} });
  return (
    <button type="button" role="radio" aria-checked={active} className="pk-themecard" onClick={onPick}>
      <span className={`pk-themecard__art pk-ts-${l.tileStyle} pk-ic-${l.iconStyle} pk-t-${l.theme}`} style={{ ...lookVars(l), background: wallCss(l) }}>
        <i className="pk-tile" style={{ ...cVars(palColor(l, l.tilePal, "wall")), gridColumn: "1 / -1" }} />
        <i className="pk-tile" style={cVars(palColor(l, l.tilePal, "mp3"))} />
        <i className="pk-tile" style={cVars(palColor(l, l.tilePal, "friends"))} />
        <span className="pk-themecard__icons">{(["wall", "friends", "mp3", "frags"] as AppId[]).map(a => <i key={a} className="pk-app__icon" style={cVars(palColor(l, l.iconPal, a))} />)}</span>
      </span>
      <span className="pk-themecard__label">{active && <Icon n="check" s={13} w={2.6} />}{label}</span>
    </button>
  );
}

function Choice({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="pk-choice" role="radiogroup">
      {options.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}>{label}</button>)}
    </div>
  );
}
function Swatches({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="pk-swatches" role="radiogroup" aria-label="Color">
      {ACCENTS.map(c => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} style={{ background: c }} onClick={() => onChange(c)} />)}
      <label className="pk-sw-custom" aria-label="Otro color"><input type="color" value={value} onChange={e => onChange(e.target.value)} /></label>
    </div>
  );
}

// ── Migración: a wall customized today, and the same card in Pocket OS ────────────────────────────────────────────
function Migration() {
  const noop = () => {};
  const look = resolve({ theme: "myland", over: fromLegacy(LEGACY_BOX, LEGACY_WALLFX) });
  const base: Omit<PhoneProps, "screen"> = { look, cfg: { theme: "myland", over: {} }, set: noop, applyTheme: noop, resetOver: noop, undo: null, onUndo: noop,
    prefs: DEFAULT_PREFS, setPrefs: noop, owner: false, open: noop, back: noop, home: noop, flip: noop, player: { i: 0, playing: false, t: 38, track: TRACKS[0], toggle: noop, go: noop },
    friendsMode: "view", setFriendsMode: noop, setTab: "temas", onSetTab: noop };
  const rows: [string, string, string][] = [
    ["commentsBox.bgMode + wallEffects.bg", "own · #10261d", "Fondo › Color (el mismo)"],
    ["commentsBox.fxMode", "none", "Fondo › Efectos: Ninguno"],
    ["commentsBox.font", "Space Mono", "Interfaz › Letra (todo el celular)"],
    ["commentsBox.color", "#E9FFE0", "Interfaz › Color del texto"],
    ["commentsBox.accent", "#C6FF3A", "Interfaz › Mi color"],
    ["commentsBox.radius", "6", "Interfaz › Esquinas"],
    ["commentsBox.button", "Globo", "Sigue en Tarjeta (es un bloque de la card)"],
    ["commentsBox.hidden · comments_off · recursos", "—", "Muro y visitas (mismos campos)"],
  ];
  return (
    <div className="pk-migra">
      <p className="pk-migra__lead">Una de las ~5.800 cards con el muro personalizado. No se reescribe nada: Pocket OS lee los mismos campos.</p>
      <div className="pk-migra__cols">
        <figure><LegacyWall /><figcaption>Hoy: dorso con muro personalizado</figcaption></figure>
        <figure><div className="pk-migra__phone"><Phone {...base} screen="home" /></div><figcaption>Pocket OS · Inicio (tema myLand + su estilo)</figcaption></figure>
        <figure><div className="pk-migra__phone"><Phone {...base} screen="wall" /></div><figcaption>Pocket OS · app Muro</figcaption></figure>
      </div>
      <table className="pk-migra__table">
        <thead><tr><th>Campo de hoy</th><th>Valor</th><th>Dónde queda</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r[0]}><td><code>{r[0]}</code></td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
function LegacyWall() {
  return (
    <div className="pk-legacy" style={{ background: LEGACY_WALLFX.bg.color, color: LEGACY_BOX.color, borderRadius: LEGACY_BOX.radius, fontFamily: "var(--font-mono), monospace" }}>
      <div className="pk-legacy__top"><span className="on">Wall</span><span>Fragments</span><i><Icon n="flip" s={14} /></i></div>
      {POSTS.slice(0, 4).map(post => (
        <div key={post.id} className="pk-legacy__post">
          <Avatar who={post.who} size={30} radius="8px" />
          <div><div className="pk-legacy__meta" style={{ color: LEGACY_BOX.accent }}>@{post.who.handle} <span>{post.at}</span></div>
            <div className="pk-legacy__bubble" style={post.bubble ? { background: post.bubble, color: post.ink } : undefined}>{post.body}</div>
            <div className="pk-legacy__acts" style={{ color: LEGACY_BOX.accent }}><Icon n="heart" s={12} /> {post.likes}</div></div>
        </div>
      ))}
      <div className="pk-legacy__compose">Escribe en el muro de @lunita.exe</div>
    </div>
  );
}

// ── Social › Avisos (phone) ───────────────────────────────────────────────────────────────────────────────────────
function SocialAvisos() {
  const [filter, setFilter] = useState("todo");
  const kinds: Record<string, IconName> = { like: "heart", post: "wall", favorite: "star", reply: "reply", repost: "repost" };
  const items = useMemo(() => NOTICES.filter(n => filter === "todo" || (filter === "muro" ? n.kind === "post" || n.kind === "reply" : filter === "likes" ? n.kind === "like" || n.kind === "repost" : n.kind === "favorite")), [filter]);
  return (
    <div className="pk-socialphone ml">
      <div className="pk-sbar">
        <div className="pk-sseg" role="tablist" aria-label="Social">
          <button type="button" role="tab" aria-selected={false}><Icon n="feed" s={15} />Feed</button>
          <button type="button" role="tab" aria-selected={false}><Icon n="explore" s={15} />Explorar</button>
          <button type="button" role="tab" aria-selected={false}><Icon n="rooms" s={15} />Salas</button>
        </div>
        <button type="button" className="pk-bell pk-bell--on" aria-pressed="true" aria-label="Avisos, 3 nuevos"><Icon n="bell" s={19} /><span>3</span></button>
      </div>
      <div className="pk-avisos">
        <div className="pk-avisos__head"><h2>Avisos</h2><button type="button" className="pk-chipbtn">Marcar como vistos</button></div>
        <div className="pk-avisos__chips" role="tablist" aria-label="Filtrar avisos">
          {[["todo", "Todo"], ["muro", "Muro y respuestas"], ["likes", "Likes"], ["favs", "Favoritos"]].map(([id, l]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{l}</button>
          ))}
        </div>
        <div className="pk-avisos__list">
          {items.map((n, k) => (
            <div key={k} className={`pk-aviso${k < 3 && filter === "todo" ? " pk-aviso--new" : ""}`}>
              <span className="pk-aviso__av"><Avatar who={n.who} size={40} /><span className={`pk-aviso__kind pk-k-${n.kind}`}><Icon n={kinds[n.kind]} s={11} w={2.4} /></span></span>
              <span className="pk-aviso__txt"><b>@{n.who.handle}</b> {n.body}</span>
              {n.kind === "favorite" ? <button type="button" className="pk-chipbtn pk-chipbtn--pri">Agregar</button> : <span className="pk-aviso__at">{n.at}</span>}
            </div>
          ))}
        </div>
      </div>
      <nav className="pk-pdock" aria-label="Secciones">
        {([["home", "Inicio"], ["friends", "Social"], ["plus", "Post"], ["edit", "Editar"], ["settings", "Vos"]] as [IconName, string][]).map(([ic, l]) => (
          <span key={l} className={l === "Social" ? "on" : ""}><Icon n={ic} s={22} />{l}{l === "Social" && <i>3</i>}</span>
        ))}
      </nav>
    </div>
  );
}
