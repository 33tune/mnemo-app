"use client";
/**
 * Pocket OS — prototipo (Fase 1, 2026-12-14). El reverso de la card como un celular propio: inicio con mosaicos vivos
 * (Muro desplazable, MP3, Mejores amigos) e íconos de apps; apps Muro, Mejores amigos, MP3, Fragmentos y Personalizar;
 * Avisos movidos a Social. Datos ficticios (data.ts). Mide lo mismo que el dorso real (WALL_W × WALL_H = 380 × 600).
 *
 * Parámetros para capturas: ?s=front|home|wall|friends|friendsEdit|friendsAdd|mp3|frags|settings
 *   &skin=ipod|stick|cassette|disc  &tab=fondo|mosaicos|iconos|interfaz  &visit=1  &social=1  &look=<preset>
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./pocket.css";
import { WALL_W, WALL_H } from "@/lib/wall";
import { SHELL_ICON } from "@/components/os/shellLogic";
import { OWNER, FRIENDS, POSTS, TRACKS, NOTICES, FRAGMENTS, SEARCH_RESULTS, type Person, type Post } from "./data";

type Screen = "home" | "wall" | "friends" | "mp3" | "frags" | "settings";
type Skin = "ipod" | "stick" | "cassette" | "disc";
type TileStyle = "solid" | "glass" | "outline";
type Palette = "multi" | "accent" | "mono";
type IconStyle = "gel" | "flat" | "pixel";
type SetTab = "fondo" | "mosaicos" | "iconos" | "interfaz";

export interface Look {
  wallpaper: string; tileStyle: TileStyle; palette: Palette; iconStyle: IconStyle;
  accent: string; theme: "dark" | "light"; live: boolean; radius: number; font: "sans" | "mono" | "serif"; skin: Skin;
}

const WALLPAPERS: Record<string, { label: string; css: string; light?: boolean }> = {
  card: { label: "Como la card", css: "radial-gradient(120% 80% at 30% 0%, #ffd6f0 0%, #b98bff 38%, #3b2a6b 72%, #160f2a 100%)" },
  nube: { label: "Nube", css: "radial-gradient(90% 60% at 70% 20%, #ffffff 0%, #dfe6ef 40%, #aeb9c8 100%)", light: true },
  noche: { label: "Noche", css: "radial-gradient(2px 2px at 20% 30%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 70% 60%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 40% 80%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 85% 15%, #fff 50%, transparent 51%), linear-gradient(180deg, #0b1030 0%, #1b1446 60%, #3a1d52 100%)" },
  lima: { label: "Lima", css: "linear-gradient(160deg, #e9ff9b 0%, #c6ff3a 45%, #4f8a10 100%)", light: true },
  y2k: { label: "Cromo Y2K", css: "linear-gradient(170deg, #f4f7fb 0%, #9fb3c8 30%, #e8eef5 50%, #6d84a0 75%, #dfe7f0 100%)", light: true },
  vhs: { label: "VHS", css: "repeating-linear-gradient(0deg, rgba(255,255,255,.04) 0 2px, transparent 2px 4px), linear-gradient(135deg, #ff3d7f 0%, #7a2cff 50%, #00d4ff 100%)" },
  grafito: { label: "Grafito", css: "linear-gradient(180deg, #2b2a30 0%, #151418 100%)" },
};
const ACCENTS = ["#FF5C9A", "#C6FF3A", "#9ED8FF", "#FFB43B", "#B98BFF", "#F5F5F7", "#FF3B30", "#34C759"];
const APP_COLOR: Record<string, string> = { wall: "#E8338A", friends: "#1BA1E2", mp3: "#F09609", frags: "#8CBF26", settings: "#6D6D78" };
const PRESETS: Record<string, Partial<Look>> = {
  aero: { wallpaper: "nube", tileStyle: "glass", palette: "multi", iconStyle: "gel", theme: "light", accent: "#1BA1E2" },
  lumia: { wallpaper: "grafito", tileStyle: "solid", palette: "multi", iconStyle: "flat", radius: 2 },
  pixel: { wallpaper: "vhs", tileStyle: "outline", palette: "accent", iconStyle: "pixel", accent: "#C6FF3A", font: "mono", radius: 4 },
};
export const DEFAULT_LOOK: Look = { wallpaper: "card", tileStyle: "glass", palette: "multi", iconStyle: "gel", accent: "#FF5C9A", theme: "dark", live: true, radius: 14, font: "sans", skin: "ipod" };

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
const tileColor = (look: Look, app: string) => (look.palette === "multi" ? APP_COLOR[app] : look.palette === "accent" ? look.accent : "#3a3940");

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

// ── The stage ─────────────────────────────────────────────────────────────────────────────────────────────────────
export default function PocketProto() {
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [owner, setOwner] = useState(true);
  const [side, setSide] = useState<"front" | "out" | "back" | "in">("front");
  const [stack, setStack] = useState<Screen[]>(["home"]);
  const [friendsMode, setFriendsMode] = useState<"view" | "edit" | "add">("view");
  const [setTab, setSetTab] = useState<SetTab>("fondo");
  const [social, setSocial] = useState(false);
  const [scale, setScale] = useState(1);
  const player = usePlayer();

  // Screenshot / deep-link parameters.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const s = q.get("s");
    const next: Partial<Look> = {};
    const skin = q.get("skin"); if (skin && ["ipod", "stick", "cassette", "disc"].includes(skin)) next.skin = skin as Skin;
    const preset = q.get("look"); if (preset && PRESETS[preset]) Object.assign(next, PRESETS[preset]);
    setLook(l => ({ ...l, ...next }));
    if (q.get("visit") === "1") setOwner(false);
    if (q.get("social") === "1") setSocial(true);
    const tab = q.get("tab"); if (tab) setSetTab(tab as SetTab);
    if (s && s !== "front") {
      setSide("back");
      if (s === "friendsEdit") { setStack(["home", "friends"]); setFriendsMode("edit"); }
      else if (s === "friendsAdd") { setStack(["home", "friends"]); setFriendsMode("add"); }
      else if (s !== "home") setStack(["home", s as Screen]);
    }
  }, []);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerWidth - 24) / WALL_W, (window.innerHeight - 140) / WALL_H));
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
  const open = (sc: Screen) => { setFriendsMode("view"); setStack(st => [...st, sc]); };
  const back = () => { if (friendsMode !== "view") { setFriendsMode("view"); return; } setStack(st => (st.length > 1 ? st.slice(0, -1) : st)); };
  const home = () => { setFriendsMode("view"); setStack(["home"]); };

  return (
    <div className="pk-stage">
      <header className="pk-proto-bar" data-no-i18n="">
        <span className="pk-proto-title">Pocket OS · prototipo</span>
        <div className="pk-seg" role="tablist" aria-label="Ver como">
          <button type="button" role="tab" aria-selected={owner} onClick={() => setOwner(true)}>Dueña</button>
          <button type="button" role="tab" aria-selected={!owner} onClick={() => { setOwner(false); if (stack.at(-1) === "settings") home(); }}>Visita</button>
        </div>
        <div className="pk-seg" role="tablist" aria-label="Pantalla">
          <button type="button" role="tab" aria-selected={!social} onClick={() => setSocial(false)}>Perfil</button>
          <button type="button" role="tab" aria-selected={social} onClick={() => setSocial(true)}>Social › Avisos</button>
        </div>
        <button type="button" className="pk-proto-btn" onClick={() => { setLook(DEFAULT_LOOK); home(); setSide("front"); setSocial(false); setOwner(true); }}>Reiniciar</button>
      </header>

      {social ? <SocialAvisos /> : (
        <div className="pk-room">
          <div className="pk-turn" data-side={side} style={{ width: WALL_W * scale, height: WALL_H * scale }}>
            {(side === "front" || side === "out") && <CardFront onFlip={flip} leaving={side === "out"} scale={scale} />}
            {(side === "back" || side === "in") && (
              <div className={`pk-backwrap${side === "in" ? " pk-leaving" : ""}`} style={{ transform: `scale(${scale})` }}>
                <Phone look={look} setLook={setLook} owner={owner} screen={stack.at(-1) ?? "home"} open={open} back={back} home={home} flip={flip}
                  player={player} friendsMode={friendsMode} setFriendsMode={setFriendsMode} setTab={setTab} onSetTab={setSetTab} />
              </div>
            )}
          </div>
          {side === "front" && <p className="pk-hint">Toca «Muro» en la card para darla vuelta</p>}
        </div>
      )}
    </div>
  );
}

// ── The front (a stand-in for ProfileCard) ────────────────────────────────────────────────────────────────────────
function CardFront({ onFlip, leaving, scale }: { onFlip: () => void; leaving: boolean; scale: number }) {
  return (
    <div className={`pk-front${leaving ? " pk-leaving" : ""}`} style={{ transform: `scale(${scale})` }}>
      <div className="pk-front__photo"><Avatar who={OWNER} size={132} /></div>
      <div className="pk-front__name">lunita.exe</div>
      <div className="pk-front__handle">@lunita.exe</div>
      <div className="pk-front__status">coleccionando brillitos desde 2004</div>
      <div className="pk-front__stats"><span><b>1,2 k</b> visitas</span><span><b>214</b> favoritos</span><span><b>32</b> posts</span></div>
      <button type="button" className="pk-front__wall" onClick={onFlip} aria-label="Abrir el muro (dar vuelta la card)"><Icon n="wall" s={22} /></button>
    </div>
  );
}

// ── The phone ─────────────────────────────────────────────────────────────────────────────────────────────────────
interface PhoneProps {
  look: Look; setLook: React.Dispatch<React.SetStateAction<Look>>; owner: boolean; screen: Screen;
  open: (s: Screen) => void; back: () => void; home: () => void; flip: () => void; player: Player;
  friendsMode: "view" | "edit" | "add"; setFriendsMode: (m: "view" | "edit" | "add") => void; setTab: SetTab; onSetTab: (t: SetTab) => void;
  preview?: boolean;
}
function lookVars(look: Look): React.CSSProperties {
  const wp = WALLPAPERS[look.wallpaper] ?? WALLPAPERS.card;
  const light = look.theme === "light";
  return {
    ["--pk-wall" as string]: wp.css, ["--pk-accent" as string]: look.accent, ["--pk-r" as string]: `${look.radius}px`,
    ["--pk-ink" as string]: light ? "#17151c" : "#F5F5F7", ["--pk-ink2" as string]: light ? "rgba(23,21,28,.62)" : "rgba(245,245,247,.66)",
    ["--pk-panel" as string]: light ? "rgba(255,255,255,.72)" : "rgba(18,16,21,.62)", ["--pk-line" as string]: light ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.12)",
    ["--pk-font" as string]: look.font === "mono" ? "var(--font-mono), ui-monospace, monospace" : look.font === "serif" ? "Georgia, 'Times New Roman', serif" : "var(--font-sans), system-ui, sans-serif",
  };
}

function Phone(p: PhoneProps) {
  const { look, screen } = p;
  return (
    <div className={`pk-phone pk-t-${look.theme} pk-ts-${look.tileStyle} pk-ic-${look.iconStyle}${look.live ? " pk-live" : ""}`} style={lookVars(look)}
      role={p.preview ? undefined : "dialog"} aria-label={p.preview ? undefined : "Muro de @lunita.exe"} aria-hidden={p.preview || undefined}>
      <div className="pk-wallpaper" aria-hidden="true" />
      <StatusBar />
      <div className="pk-screen" key={screen}>
        {screen === "home" && <Home {...p} />}
        {screen === "wall" && <WallApp {...p} />}
        {screen === "friends" && <FriendsApp {...p} />}
        {screen === "mp3" && <Mp3App {...p} />}
        {screen === "frags" && <FragsApp {...p} />}
        {screen === "settings" && <SettingsApp {...p} />}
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

function NavBar({ screen, back, home, flip, preview }: PhoneProps) {
  return (
    <nav className="pk-nav" aria-label="Navegación del celular">
      <button type="button" onClick={back} disabled={screen === "home" || preview} aria-label="Atrás"><Icon n="back" s={20} /></button>
      <button type="button" className="pk-nav__pearl" onClick={home} disabled={preview} aria-label="Inicio"><span /></button>
      <button type="button" onClick={flip} disabled={preview} aria-label="Volver al frente"><Icon n="flip" s={20} /></button>
    </nav>
  );
}

// ── Home ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const APPS: { id: Screen; label: string; icon: IconName; owner?: boolean }[] = [
  { id: "wall", label: "Muro", icon: "wall" }, { id: "friends", label: "Amigos", icon: "friends" }, { id: "mp3", label: "MP3", icon: "mp3" },
  { id: "frags", label: "Fragmentos", icon: "frags" }, { id: "settings", label: "Personalizar", icon: "settings", owner: true },
];

function Home(p: PhoneProps) {
  const { look, open, owner } = p;
  return (
    <div className="pk-home">
      <div className="pk-home__head">
        <Avatar who={OWNER} size={26} />
        <span className="pk-home__who">@lunita.exe</span>
        <span className="pk-home__date">dom 14 dic</span>
      </div>
      <WallTile {...p} />
      <div className="pk-home__row">
        <Mp3Tile {...p} />
        <FriendsTile {...p} />
      </div>
      <div className="pk-apps" role="list" aria-label="Aplicaciones">
        {APPS.filter(a => !a.owner || owner).map(a => (
          <div role="listitem" key={a.id}>
            <button type="button" className="pk-app" onClick={() => open(a.id)} disabled={p.preview}>
              <span className="pk-app__icon" style={{ ["--pk-c" as string]: tileColor(look, a.id) }}><Icon n={a.icon} s={24} w={2} /></span>
              <span className="pk-app__label">{a.label}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Tile({ app, look, className = "", children, onOpen, label, preview }: { app: string; look: Look; className?: string; children: React.ReactNode; onOpen: () => void; label: string; preview?: boolean }) {
  return (
    <section className={`pk-tile ${className}`} style={{ ["--pk-c" as string]: tileColor(look, app) }} aria-label={label}>
      {children}
      <button type="button" className="pk-tile__open" onClick={onOpen} disabled={preview} aria-label={`Abrir ${label}`} />
    </section>
  );
}

function WallTile({ look, open, preview }: PhoneProps) {
  // Same posts the wall app shows (in the real thing: one useWall per back, shared by the tile and the app).
  return (
    <section className="pk-tile pk-tile--wall" style={{ ["--pk-c" as string]: tileColor(look, "wall") }} aria-label="Muro: posts recientes">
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
function AppBar({ title, icon, app, look, right }: { title: string; icon: IconName; app: string; look: Look; right?: React.ReactNode }) {
  return (
    <div className="pk-appbar" style={{ ["--pk-c" as string]: tileColor(look, app) }}>
      <span className="pk-appbar__icon"><Icon n={icon} s={16} w={2} /></span>
      <h2 className="pk-appbar__title">{title}</h2>
      {right}
    </div>
  );
}

function WallApp({ look, owner }: PhoneProps) {
  return (
    <div className="pk-appview">
      <AppBar title="Muro" icon="wall" app="wall" look={look} right={<span className="pk-appbar__meta">32 posts</span>} />
      <div className="pk-scroll pk-wall">
        {POSTS.map(post => <WallPost key={post.id} post={post} />)}
      </div>
      <div className="pk-composer">{owner ? "Escribe algo en tu muro" : "Escribe en el muro de @lunita.exe"}<Icon n="edit" s={16} /></div>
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
function Mp3App({ look, setLook, owner, player }: PhoneProps) {
  return (
    <div className="pk-appview">
      <AppBar title="MP3" icon="mp3" app="mp3" look={look} />
      {owner && (
        <div className="pk-skins" role="radiogroup" aria-label="Estilo del reproductor">
          {SKINS.map(s => <button key={s.id} type="button" role="radio" aria-checked={look.skin === s.id} onClick={() => setLook(l => ({ ...l, skin: s.id }))}>{s.label}</button>)}
        </div>
      )}
      <div className="pk-device-wrap"><Device skin={look.skin} player={player} /></div>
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

// ── Personalizar ──────────────────────────────────────────────────────────────────────────────────────────────────
function SettingsApp(p: PhoneProps) {
  const { look, setLook, setTab, onSetTab } = p;
  const set = (patch: Partial<Look>) => setLook(l => ({ ...l, ...patch }));
  const tabs: { id: SetTab; label: string }[] = [{ id: "fondo", label: "Fondo" }, { id: "mosaicos", label: "Mosaicos" }, { id: "iconos", label: "Íconos" }, { id: "interfaz", label: "Interfaz" }];
  return (
    <div className="pk-appview">
      <AppBar title="Personalizar" icon="settings" app="settings" look={look} />
      <div className="pk-preview" aria-label="Vista previa del inicio">
        <div className="pk-preview__inner"><Phone {...p} screen="home" preview /></div>
      </div>
      <div className="pk-tabs" role="tablist" aria-label="Qué personalizar">
        {tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={setTab === t.id} onClick={() => onSetTab(t.id)}>{t.label}</button>)}
      </div>
      <div className="pk-scroll pk-set">
        {setTab === "fondo" && (
          <>
            <div className="pk-section">Fondo de pantalla</div>
            <div className="pk-wps" role="radiogroup" aria-label="Fondo de pantalla">
              {Object.entries(WALLPAPERS).map(([id, w]) => (
                <button key={id} type="button" role="radio" aria-checked={look.wallpaper === id} onClick={() => set({ wallpaper: id, theme: w.light ? "light" : look.theme === "light" ? "dark" : look.theme })}>
                  <span style={{ background: w.css }} />{w.label}
                </button>
              ))}
              <button type="button" className="pk-wps__up"><span><Icon n="plus" s={18} /></span>Tu imagen</button>
            </div>
            <p className="pk-note">Es el fondo de todo el celular: se mantiene en cada app. «Como la card» usa el fondo de tu card.</p>
          </>
        )}
        {setTab === "mosaicos" && (
          <>
            <div className="pk-section">Estilo</div>
            <Choice value={look.tileStyle} onChange={v => set({ tileStyle: v as TileStyle })} options={[["solid", "Sólido"], ["glass", "Vidrio"], ["outline", "Contorno"]]} />
            <div className="pk-section">Colores</div>
            <Choice value={look.palette} onChange={v => set({ palette: v as Palette })} options={[["multi", "Uno por app"], ["accent", "Mi color"], ["mono", "Grafito"]]} />
            <div className="pk-section">Mi color</div>
            <Swatches value={look.accent} onChange={v => set({ accent: v, palette: look.palette === "mono" ? "accent" : look.palette })} />
            <label className="pk-switch"><span>Mosaicos vivos<em>se mueven y muestran lo nuevo</em></span>
              <input type="checkbox" checked={look.live} onChange={e => set({ live: e.target.checked })} /><i aria-hidden="true" /></label>
          </>
        )}
        {setTab === "iconos" && (
          <>
            <div className="pk-section">Estilo de íconos</div>
            <Choice value={look.iconStyle} onChange={v => set({ iconStyle: v as IconStyle })} options={[["gel", "Gel"], ["flat", "Plano"], ["pixel", "Pixel"]]} />
            <div className="pk-section">Color de íconos</div>
            <Choice value={look.palette} onChange={v => set({ palette: v as Palette })} options={[["multi", "Uno por app"], ["accent", "Mi color"], ["mono", "Grafito"]]} />
            <Swatches value={look.accent} onChange={v => set({ accent: v })} />
          </>
        )}
        {setTab === "interfaz" && (
          <>
            <div className="pk-section">Tema</div>
            <Choice value={look.theme} onChange={v => set({ theme: v as "dark" | "light" })} options={[["dark", "Oscuro"], ["light", "Claro"]]} />
            <div className="pk-section">Letra</div>
            <Choice value={look.font} onChange={v => set({ font: v as Look["font"] })} options={[["sans", "myLand"], ["mono", "Terminal"], ["serif", "Clásica"]]} />
            <div className="pk-section">Esquinas <em>{look.radius} px</em></div>
            <input className="pk-range" type="range" min={0} max={24} value={look.radius} onChange={e => set({ radius: Number(e.target.value) })} aria-label="Redondez de las esquinas" />
            <div className="pk-section">Estilos listos</div>
            <Choice value="" onChange={v => set(PRESETS[v])} options={[["aero", "Aero"], ["lumia", "Mosaico"], ["pixel", "Pixel"]]} />
          </>
        )}
      </div>
    </div>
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
