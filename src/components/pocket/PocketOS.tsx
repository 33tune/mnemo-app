"use client";
/**
 * Pocket OS (2026-12-14): the back of the card as its owner's phone — the approved prototype on real data.
 * Inicio (live tiles + apps), Muro (the real wall: same useWall as the tile), Amigos (card.bestFriends), MP3 (the room's
 * Pro player, one audio engine with the room), Fragmentos (the real Recursos) and, for the owner in the editor,
 * Personalizar.
 *
 * Plans (src/lib/pocket.ts):
 *  - Theme and icons: Premium. Wallpaper and the rest: free.
 *  - MP3 player: Pro / Fundador (as today); uploading songs: a second check (LIMITS songs).
 * The owner without the plan can explore and TRY everything: it shows here only («Probando»), is never saved, and
 * «Aplicar» asks the paywall; closing it without buying throws the try away and the phone is as it was saved.
 * What a visit sees is decided by the OWNER's plan read from the database (never from the card's JSON), and the
 * database strips the paid keys from what is published (_canvas_pocket_guard).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import "@/styles/pocket.css";
import "@/styles/pocket-mp3.css";
import type { ProfileCardData, ProPlayer } from "@/types";
import type { WallState } from "@/hooks/useWall";
import type { Resource } from "@/lib/resources";
import type { PostAuthor } from "@/lib/wall";
import { WALLPAPERS, appsFor, playerChangeNeedsPlan, cleanBestFriends, cleanPocket, isHouseWallpaper, mp3LookOf, mp3SkinOf, playerAllowed, resolvePocketLook,
  songLimits, themeOf, type Mp3Skin, type PocketApp, type PocketLook, type PocketPrefs } from "@/lib/pocket";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { askPaywall, openPaywall } from "@/components/pro/Paywall";
import { roomAudio, useRoomAudio } from "@/lib/roomAudio";
import { wallAuthors } from "@/lib/wallAuthors";
import { createClient } from "@/lib/supabase/client";
import { WallBody, Avatar } from "@/components/wall/WallParts";
import { ResourcesTab } from "@/components/wall/Resources";
import { timeAgo } from "@/lib/comments";
import Mp3App, { type Music, type PlayerCfg, type Song } from "./PocketMp3";
import { Icon, cVars, palColor, lookVars, phoneClass, type IconName } from "./pocketUi";

const PocketSettings = dynamic(() => import("./PocketSettings"), { ssr: false });

type Screen = "home" | PocketApp | "notices";
export type PocketPatch = Partial<Pick<ProfileCardData, "pocket" | "commentsBox" | "wallEffects" | "proPlayer" | "bestFriends">>;

export interface PocketOSProps {
  card: ProfileCardData;
  ownerUserId: string;
  ownerHandle: string;
  /** The viewer is the owner (useWall's isOwner). */
  own: boolean;
  /** The owner's plan, from the database (own: my store; visit: premium_list / pro_members). */
  ownerPremium: boolean;
  ownerPlayer: boolean;
  w: WallState;
  count: number;
  /** today's wall colors (resolveWallLook): posts keep them. */
  wallInk: string; wallBg: string; wallAccent: string;
  /** The back's background is light (for the automatic light / dark of the phone). */
  backLight: boolean;
  newTab?: boolean;
  resources: Resource[];
  onDeleteResource?: (key: string) => void;
  /** Editor only: save on the card (through the editor's enqueueOp: its plan checks apply). */
  onPatch?: (patch: PocketPatch) => void;
  onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
  /** Back to the front. */
  onFlip: () => void;
  startApp?: PocketApp;
  /** Avisos (owner): the bell, the menus and Alt+2 still open them on the back, as a screen of the phone. */
  notices?: React.ReactNode;
  startNotices?: boolean;
  /** The look actually shown (with the owner's try): WallPanel draws the back's layers from it. */
  onLook?: (look: PocketLook, trying: boolean) => void;
}

/** What the owner is trying without the plan. Never saved; «Aplicar» asks the paywall. */
type Trial = { kind: "premium"; patch: Pick<ProfileCardData, "pocket" | "commentsBox"> } | null;

export default function PocketOS(p: PocketOSProps) {
  const editable = p.own && !!p.onPatch;
  const [stack, setStack] = useState<Screen[]>(() => (p.startNotices && p.notices ? ["home", "notices"] : p.startApp ? ["home", p.startApp] : ["home"]));
  const screen = stack[stack.length - 1];
  const [trial, setTrial] = useState<Trial>(null);
  const shown: ProfileCardData = trial ? { ...p.card, ...trial.patch } : p.card;
  const prefs = useMemo(() => cleanPocket(shown.pocket), [shown.pocket]);
  // Only an entitled owner (or the owner trying) sees a theme / icons; a visit, only if the owner's plan has them.
  const premiumRender = p.ownerPremium || !!trial;
  const look = useMemo(() => {
    const l = resolvePocketLook(shown, premiumRender);
    // Light or dark by the wallpaper when nothing chose it (today's back adapts its text to the card's background).
    const themed = premiumRender && !!themeOf(prefs.t).look.theme;
    if (!prefs.th && !themed) l.theme = isHouseWallpaper(l.wallpaper) ? (WALLPAPERS[l.wallpaper].light ? "light" : "dark") : p.backLight ? "light" : "dark";
    if (!l.ink && !isHouseWallpaper(l.wallpaper) && !shown.commentsBox?.color && !prefs.th) l.ink = p.wallInk;
    return l;
  }, [shown, premiumRender, prefs, p.backLight, p.wallInk]);
  const { onLook } = p;
  useEffect(() => { onLook?.(look, !!trial); }, [look, trial, onLook]);

  const mp3 = usePocketMp3({ saved: p.card.proPlayer, owner: editable, onPatch: p.onPatch, onUploadSong: p.onUploadSong, ownerHandle: p.ownerHandle });
  const tracks = mp3.music.songs.length;
  const apps = appsFor({ owner: p.own, hidden: prefs.hide ?? [], ownerPlayer: p.ownerPlayer, playerOn: !!p.card.proPlayer?.on, tracks: p.card.proPlayer?.tracks.length ?? 0 })
    .filter(a => a !== "settings" || editable);
  const friends = useFriends(cleanBestFriends(shown.bestFriends, p.ownerUserId));

  const open = (s: Screen) => { if (s === "notices" ? !p.notices : s !== "home" && !apps.includes(s)) return; setStack(st => [...st, s]); };
  // The bell / Alt+2 while the phone is already open: go to Avisos.
  useEffect(() => { if (p.startNotices && p.notices) setStack(st => (st[st.length - 1] === "notices" ? st : ["home", "notices"])); },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [p.startNotices]);
  const back = () => setStack(st => (st.length > 1 ? st.slice(0, -1) : st));
  const home = () => setStack(["home"]);

  /** Free changes save at once; Premium ones save at once with the plan, else they become a try. */
  const save = useCallback((patch: Pick<ProfileCardData, "pocket" | "commentsBox"> & PocketPatch, premium: boolean) => {
    if (!p.onPatch) return;
    if (!premium || myPremiumNow()) { p.onPatch(patch); if (trial && premium) setTrial(null); return; }
    setTrial({ kind: "premium", patch: { pocket: patch.pocket ?? shown.pocket, commentsBox: "commentsBox" in patch ? patch.commentsBox : shown.commentsBox } });
  }, [p, trial, shown.pocket, shown.commentsBox]);
  /** A free change while trying: only what this change touched is saved, over the SAVED card (never the tried theme,
   * icons or the style the try set aside), and the try keeps showing it too. */
  const saveFree = useCallback((patch: PocketPatch) => {
    if (!p.onPatch) return;
    if (!trial) { p.onPatch(patch); return; }
    const real: PocketPatch = { ...patch };
    if ("pocket" in patch) real.pocket = overDiff(cleanPocket(p.card.pocket), cleanPocket(shown.pocket), cleanPocket(patch.pocket), FREE_KEYS) as PocketPrefs | undefined;
    if ("commentsBox" in patch) real.commentsBox = overDiff(p.card.commentsBox ?? {}, shown.commentsBox ?? {}, patch.commentsBox ?? {});
    p.onPatch(real);
    setTrial(t => (t ? { ...t, patch: { ...t.patch, ...("pocket" in patch ? { pocket: patch.pocket } : {}), ...("commentsBox" in patch ? { commentsBox: patch.commentsBox } : {}) } } : t));
  }, [p, trial, shown.pocket, shown.commentsBox]);
  const applyTrial = useCallback(async () => {
    if (!trial) return;
    const t = trial;
    if (!myPremiumNow()) await askPaywall("pocket");
    // Bought (the store is refreshed by the purchase) → saved; else nothing changes: the try goes away.
    if (myPremiumNow() && p.onPatch) p.onPatch(t.patch);
    setTrial(null);
  }, [trial, p]);

  const full = screen === "mp3";
  const phoneProps = { look, prefs, open, apps, own: p.own };
  return (
    <div className={`${phoneClass(look)} pk-phone--back`} style={lookVars(look)} role="group" aria-label={`Celular de @${p.ownerHandle}`}>
      <div className="pk-wallpaper" aria-hidden="true" />
      {!full && <StatusBar />}
      <div className={`pk-screen${full ? " pk-screen--full" : ""}`} key={screen}>
        {screen === "home" && (
          <Home {...phoneProps} handle={p.ownerHandle} photo={p.card.photo} w={p.w} count={p.count} music={mp3.music} tracks={tracks}
            friends={friends.list} friendsCount={friends.ids.length} />
        )}
        {screen === "wall" && (
          <div className="pk-appview">
            <AppBar title="Muro" icon="wall" app="wall" look={look} right={p.count > 0 ? <span className="pk-appbar__meta">{p.count} posts</span> : undefined} />
            <div className="pk-wallbody">
              <WallBody w={p.w} ink={look.ink ?? p.wallInk} accent={look.accent} wallBg={p.wallBg} ownerHandle={p.ownerHandle} newTab={p.newTab}
                loginHref={`/login?next=${typeof location !== "undefined" ? encodeURIComponent(location.pathname + "?muro=1") : "/"}`} />
            </div>
          </div>
        )}
        {screen === "friends" && <FriendsApp look={look} owner={editable} friends={friends} ownerUserId={p.ownerUserId}
          onSave={ids => saveFree({ bestFriends: ids.length ? ids : undefined })} />}
        {screen === "frags" && (
          <div className="pk-appview">
            <AppBar title="Fragmentos" icon="frags" app="frags" look={look} />
            <div className="pk-wallbody">
              <ResourcesTab ownerId={p.ownerUserId} ownerHandle={p.ownerHandle} resources={p.resources} ink={look.ink ?? p.wallInk} accent={look.accent}
                own={p.own} newTab={p.newTab} onDeleteResource={p.onDeleteResource} />
            </div>
          </div>
        )}
        {screen === "notices" && p.notices && (
          <div className="pk-appview">
            <div className="pk-appbar" style={cVars(look.accent)}><span className="pk-appbar__icon"><Icon n="bell" s={16} w={2} /></span><h2 className="pk-appbar__title">Avisos</h2></div>
            <div className="pk-wallbody">{p.notices}</div>
          </div>
        )}
        {screen === "mp3" && <Mp3App music={mp3.music} owner={editable} onHome={home} />}
        {screen === "settings" && editable && (
          <PocketSettings card={shown} saved={p.card} look={look} premium={p.ownerPremium} trying={!!trial} onSave={save} onSaveFree={saveFree}
            preview={<HomePreview {...phoneProps} handle={p.ownerHandle} photo={p.card.photo} />} />
        )}
      </div>
      {trial && <TryBar what="Premium" onApply={applyTrial} onDiscard={() => setTrial(null)} />}
      {screen === "mp3" && mp3.trying && <TryBar what="Pro" onApply={mp3.apply} onDiscard={mp3.discard} />}
      {!full && <NavBar look={look} screen={screen} back={back} home={home} flip={p.onFlip} />}
    </div>
  );
}

const FREE_KEYS: readonly string[] = ["wp", "dim", "fx", "tile", "tp", "live", "th", "nav", "hide"];
/** `saved` plus only the keys that went from `shown` to `next` (limited to `only`); undefined if it ends empty. */
function overDiff<T extends object>(saved: T, shown: T, next: T, only?: readonly string[]): T | undefined {
  const o = { ...saved } as Record<string, unknown>;
  const a = shown as Record<string, unknown>, b = next as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (only && !only.includes(k)) continue;
    if (JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
    if (b[k] === undefined) delete o[k]; else o[k] = b[k];
  }
  return Object.keys(o).length ? (o as T) : undefined;
}

function TryBar({ what, onApply, onDiscard }: { what: "Premium" | "Pro"; onApply: () => void; onDiscard: () => void }) {
  return (
    <div className="pk-trybar" role="status">
      <span><Icon n="lock" s={13} w={2.2} />{what === "Premium" ? "Estás probando cosas Premium" : "Estás probando el reproductor (Pro)"}</span>
      <button type="button" className="pk-trybar__no" onClick={onDiscard}>Descartar</button>
      <button type="button" className="pk-trybar__go" onClick={onApply}>Aplicar</button>
    </div>
  );
}

function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const iv = window.setInterval(() => setNow(new Date()), 30_000); return () => window.clearInterval(iv); }, []);
  return (
    <div className="pk-status" aria-hidden="true">
      <span className="pk-status__carrier">myLand</span>
      <span className="pk-status__time">{now.getHours()}:{String(now.getMinutes()).padStart(2, "0")}</span>
      <span className="pk-status__right">
        <svg width="16" height="11" viewBox="0 0 16 11">{[0, 1, 2, 3].map(k => <rect key={k} x={k * 4} y={8 - k * 2.5} width="3" height={3 + k * 2.5} rx=".6" fill="currentColor" opacity={k === 3 ? 0.35 : 1} />)}</svg>
        <svg width="22" height="11" viewBox="0 0 22 11"><rect x=".5" y=".5" width="18" height="10" rx="2.5" fill="none" stroke="currentColor" opacity=".6" /><rect x="2" y="2" width="12" height="7" rx="1.2" fill="currentColor" /><rect x="19.6" y="3.5" width="1.8" height="4" rx=".8" fill="currentColor" opacity=".6" /></svg>
      </span>
    </div>
  );
}

function NavBar({ look, screen, back, home, flip }: { look: PocketLook; screen: Screen; back: () => void; home: () => void; flip: () => void }) {
  return (
    <nav className="pk-nav" aria-label="Navegación del celular">
      <button type="button" onClick={back} disabled={screen === "home"} aria-label="Atrás"><Icon n="back" s={20} /></button>
      <button type="button" className="pk-nav__pearl" onClick={home} aria-label="Inicio">{look.nav === "keys" ? <Icon n="home" s={20} /> : <span />}</button>
      <button type="button" onClick={flip} aria-label="Volver al frente"><Icon n="flip" s={20} /></button>
    </nav>
  );
}

// ── Home ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const APP_META: Record<PocketApp, { label: string; icon: IconName }> = {
  wall: { label: "Muro", icon: "wall" }, friends: { label: "Amigos", icon: "friends" }, mp3: { label: "MP3", icon: "mp3" },
  frags: { label: "Fragmentos", icon: "frags" }, settings: { label: "Personalizar", icon: "settings" },
};
const photoOf = (photo: unknown) => (typeof photo === "string" && /^https?:\/\//.test(photo) ? photo : null);
const today = () => new Date().toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");

interface HomeBase { look: PocketLook; prefs: PocketPrefs; open: (s: Screen) => void; apps: PocketApp[]; own: boolean; handle: string; photo: unknown; preview?: boolean }
function Home(p: HomeBase & { w: WallState; count: number; music: Music; tracks: number; friends: PostAuthor[]; friendsCount: number }) {
  const { look, apps } = p;
  const showMp3 = apps.includes("mp3"), showFriends = apps.includes("friends");
  return (
    <div className="pk-home">
      <HomeHead handle={p.handle} photo={p.photo} />
      <WallTile look={look} open={p.open} w={p.w} count={p.count} preview={p.preview} />
      {(showMp3 || showFriends) && (
        <div className="pk-home__row" style={{ gridTemplateColumns: showMp3 && showFriends ? "1fr 1fr" : "1fr" }}>
          {showMp3 && <Mp3Tile look={look} open={p.open} m={p.music} preview={p.preview} />}
          {showFriends && <FriendsTile look={look} open={p.open} friends={p.friends} count={p.friendsCount} preview={p.preview} />}
        </div>
      )}
      <AppIcons {...p} />
    </div>
  );
}
function HomeHead({ handle, photo }: { handle: string; photo: unknown }) {
  const ph = photoOf(photo);
  return (
    <div className="pk-home__head">
      <span className="pk-av" style={{ width: 26, height: 26, borderRadius: "50%", fontSize: 11, background: "rgba(255,255,255,.2)", overflow: "hidden" }} aria-hidden="true">
        {ph ? <img src={ph} alt="" width={26} height={26} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : handle.slice(0, 1).toUpperCase()}
      </span>
      <span className="pk-home__who">@{handle}</span>
      <span className="pk-home__date">{today()}</span>
    </div>
  );
}
function AppIcons({ look, apps, open, own, prefs, preview }: HomeBase) {
  return (
    <div className="pk-apps" role="list" aria-label="Aplicaciones" style={{ gridTemplateColumns: `repeat(${apps.length}, minmax(0, 1fr))` }}>
      {apps.map(a => (
        <div role="listitem" key={a}>
          <button type="button" className="pk-app" onClick={() => open(a)} disabled={preview} tabIndex={preview ? -1 : undefined}>
            <span className="pk-app__icon" style={cVars(palColor(look, look.iconPal, a))}><Icon n={APP_META[a].icon} s={24} w={2} /></span>
            <span className="pk-app__label">{APP_META[a].label}</span>
            {own && prefs.hide?.includes(a) && <span className="pk-app__hidden" title="Oculta para las visitas"><Icon n="eyeOff" s={11} w={2.4} /></span>}
          </button>
        </div>
      ))}
    </div>
  );
}
/** Personalizar's live preview: the home with the look being chosen, no data needed. */
function HomePreview(p: HomeBase) {
  const { look } = p;
  return (
    <div className={phoneClass(look)} style={{ ...lookVars(look) }} aria-hidden="true">
      <div className="pk-wallpaper" />
      <StatusBar />
      <div className="pk-screen">
        <div className="pk-home">
          <HomeHead handle={p.handle} photo={p.photo} />
          <section className="pk-tile pk-tile--wall" style={cVars(palColor(look, look.tilePal, "wall"))}>
            <div className="pk-tile__head"><Icon n="wall" s={16} w={2} /><span>Muro</span></div>
          </section>
          <div className="pk-home__row" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <section className="pk-tile pk-tile--mp3" style={cVars(palColor(look, look.tilePal, "mp3"))}><div className="pk-tile__label"><Icon n="mp3" s={14} w={2} />MP3</div></section>
            <section className="pk-tile pk-tile--friends" style={cVars(palColor(look, look.tilePal, "friends"))}><div className="pk-tile__label pk-tile__label--bottom"><Icon n="friends" s={14} w={2} />Amigos</div></section>
          </div>
          <AppIcons {...p} apps={["wall", "friends", "mp3", "frags", "settings"]} preview />
        </div>
      </div>
      <nav className="pk-nav"><button type="button" disabled tabIndex={-1}><Icon n="back" s={20} /></button><button type="button" className="pk-nav__pearl" disabled tabIndex={-1}>{look.nav === "keys" ? <Icon n="home" s={20} /> : <span />}</button><button type="button" disabled tabIndex={-1}><Icon n="flip" s={20} /></button></nav>
    </div>
  );
}

function WallTile({ look, open, w, count, preview }: { look: PocketLook; open: (s: Screen) => void; w: WallState; count: number; preview?: boolean }) {
  const posts = w.posts.slice(0, 6);
  return (
    <section className="pk-tile pk-tile--wall" style={cVars(palColor(look, look.tilePal, "wall"))} aria-label="Muro: posts recientes">
      <button type="button" className="pk-tile__head" onClick={() => open("wall")} disabled={preview}>
        <Icon n="wall" s={16} w={2} /><span>Muro</span>{count > 0 && <span className="pk-tile__count">{count}</span>}<span className="pk-tile__more">Ver todo</span>
      </button>
      <div className="pk-wallfeed" tabIndex={0} aria-label="Posts recientes (desliza)" onWheel={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()}>
        {posts.map(post => (
          <button type="button" key={`${post.id}-${post.repost?.id ?? ""}`} className="pk-mini" onClick={() => open("wall")}>
            <Avatar a={post.author} size={24} />
            <span className="pk-mini__body">
              <span className="pk-mini__meta">@{post.author.handle} · {timeAgo(post.createdAt)}{post.pinned && <span className="pk-mini__pin"><Icon n="pin" s={10} w={2.2} /></span>}</span>
              <span className="pk-mini__text" data-no-i18n="">{post.body}</span>
            </span>
            <span className="pk-mini__likes"><Icon n="heart" s={11} w={2.2} />{post.likes}</span>
          </button>
        ))}
        {w.loaded && !posts.length && <div className="pk-mini__end">Todavía no hay posts</div>}
        {posts.length > 0 && <div className="pk-mini__end">Toca para ver el muro completo</div>}
      </div>
    </section>
  );
}

function Mp3Tile({ look, open, m, preview }: { look: PocketLook; open: (s: Screen) => void; m: Music; preview?: boolean }) {
  return (
    <section className="pk-tile pk-tile--mp3" style={cVars(palColor(look, look.tilePal, "mp3"))} aria-label="MP3">
      <div className="pk-tile__label"><Icon n="mp3" s={14} w={2} />MP3</div>
      <div className={`pk-eq${m.playing ? " pk-eq--on" : ""}`} aria-hidden="true">{[0, 1, 2, 3, 4].map(k => <i key={k} style={{ animationDelay: `${k * 0.13}s` }} />)}</div>
      <div className="pk-tile__title" data-no-i18n={m.track ? "" : undefined}>{m.track?.title ?? "Sin canciones"}</div>
      <div className="pk-tile__sub">{m.track ? `${m.playing ? "Sonando" : "En pausa"} · ${m.i + 1} de ${m.songs.length}` : "Toca para abrir"}</div>
      {m.track && (
        <button type="button" className="pk-tile__play" onClick={e => { e.stopPropagation(); m.toggle(); }} disabled={preview} aria-label={m.playing ? "Pausar" : "Reproducir"}>
          <Icon n={m.playing ? "pause" : "play"} s={14} fill />
        </button>
      )}
      <button type="button" className="pk-tile__open" onClick={() => open("mp3")} disabled={preview} aria-label="Abrir MP3" />
    </section>
  );
}

function FriendsTile({ look, open, friends, count, preview }: { look: PocketLook; open: (s: Screen) => void; friends: PostAuthor[]; count: number; preview?: boolean }) {
  return (
    <section className="pk-tile pk-tile--friends" style={cVars(palColor(look, look.tilePal, "friends"))} aria-label="Mejores amigos">
      <div className="pk-flipper">
        <div className="pk-flipper__a">{friends.slice(0, 9).map(f => <Avatar key={f.id} a={{ ...f, pfpRadius: "var(--pk-av-r)" }} size={28} />)}</div>
        <div className="pk-flipper__b"><b>{count}</b><span>{count === 1 ? "mejor amigo" : "mejores amigos"}</span></div>
      </div>
      <div className="pk-tile__label pk-tile__label--bottom"><Icon n="friends" s={14} w={2} />Amigos</div>
      <button type="button" className="pk-tile__open" onClick={() => open("friends")} disabled={preview} aria-label="Abrir Mejores amigos" />
    </section>
  );
}

function AppBar({ title, icon, app, look, right }: { title: string; icon: IconName; app: PocketApp; look: PocketLook; right?: React.ReactNode }) {
  return (
    <div className="pk-appbar" style={cVars(palColor(look, look.iconPal, app))}>
      <span className="pk-appbar__icon"><Icon n={icon} s={16} w={2} /></span>
      <h2 className="pk-appbar__title">{title}</h2>
      {right}
    </div>
  );
}

// ── Mejores amigos ───────────────────────────────────────────────────────────────────────────────────────────────
function useFriends(ids: string[]) {
  const key = ids.join(",");
  const [list, setList] = useState<PostAuthor[]>([]);
  useEffect(() => {
    if (!ids.length) { setList([]); return; }
    let live = true;
    // author_rooms (cached 3 min in the browser): handle, photo, colors of each one.
    wallAuthors(createClient(), ids).then(m => { if (live) setList(ids.map(id => m.get(id)).filter((a): a is PostAuthor => !!a && !!a.handle)); }, () => {});
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for ids
  }, [key]);
  return { ids, list };
}

function FriendsApp({ look, owner, friends, ownerUserId, onSave }: {
  look: PocketLook; owner: boolean; friends: { ids: string[]; list: PostAuthor[] }; ownerUserId: string; onSave: (ids: string[]) => void;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "add">("view");
  const [draft, setDraft] = useState<PostAuthor[] | null>(null);
  const list = draft ?? friends.list;
  const editing = owner && mode !== "view";
  const done = () => { if (draft) onSave(draft.map(f => f.id)); setDraft(null); setMode("view"); };
  if (owner && mode === "add") {
    return <FriendsAdd look={look} have={list} ownerUserId={ownerUserId} onBack={() => setMode("edit")}
      onAdd={who => { setDraft(d => { const cur = d ?? friends.list; return cur.length < 9 && !cur.some(x => x.id === who.id) ? [...cur, who] : cur; }); setMode("edit"); }} />;
  }
  return (
    <div className="pk-appview">
      <AppBar title="Mejores amigos" icon="friends" app="friends" look={look}
        right={owner ? <button type="button" className="pk-chipbtn" onClick={() => (editing ? done() : setMode("edit"))}>{editing ? "Listo" : "Editar"}</button> : <span className="pk-appbar__meta">{list.length} de 9</span>} />
      <div className={`pk-friends${editing ? " pk-friends--edit" : ""}`} role="list">
        {list.map(f => (
          <div key={f.id} role="listitem" className="pk-friend">
            <a href={editing ? undefined : `/${f.handle}`} className="pk-friend__link" aria-label={`Ir al perfil de @${f.handle}`}>
              <span className="pk-friend__icon"><Avatar a={{ ...f, pfpRadius: "var(--pk-av-r)" }} size={64} /></span>
              <span className="pk-friend__name" data-no-i18n="">{f.handle}</span>
            </a>
            {editing && <button type="button" className="pk-friend__x" aria-label={`Quitar a @${f.handle}`} onClick={() => setDraft(list.filter(x => x.id !== f.id))}><Icon n="close" s={12} w={2.6} /></button>}
          </div>
        ))}
        {editing && list.length < 9 && (
          <div role="listitem" className="pk-friend">
            <button type="button" className="pk-friend__link pk-friend__add" onClick={() => setMode("add")}>
              <span className="pk-friend__icon"><Icon n="plus" s={26} w={2} /></span><span className="pk-friend__name">Agregar</span>
            </button>
          </div>
        )}
      </div>
      {!list.length && !editing && <p className="pk-foot">{owner ? "Toca «Editar» para elegir hasta 9 mejores amigos." : "Todavía no eligió a sus mejores amigos."}</p>}
      {editing && <p className="pk-foot">{list.length} de 9 · toca la X para quitar. Los cambios se guardan juntos al tocar «Listo».</p>}
    </div>
  );
}

function FriendsAdd({ look, have, ownerUserId, onAdd, onBack }: { look: PocketLook; have: PostAuthor[]; ownerUserId: string; onAdd: (p: PostAuthor) => void; onBack: () => void }) {
  const [q, setQ] = useState("");
  const [favs, setFavs] = useState<PostAuthor[]>([]);
  const [found, setFound] = useState<PostAuthor[]>([]);
  useEffect(() => {
    let live = true;
    const sb = createClient();
    sb.from("favorites").select("target_user_id").eq("user_id", ownerUserId).order("created_at", { ascending: false }).limit(30)
      .then(async ({ data }) => {
        const ids = ((data ?? []) as { target_user_id: string }[]).map(r => r.target_user_id);
        const m = await wallAuthors(sb, ids);
        if (live) setFavs(ids.map(id => m.get(id)).filter((a): a is PostAuthor => !!a && !!a.handle));
      }, () => {});
    return () => { live = false; };
  }, [ownerUserId]);
  useEffect(() => {
    const h = q.trim().replace(/^@/, "").toLowerCase();
    if (h.length < 2 || !/^[a-z0-9._-]+$/.test(h)) { setFound([]); return; }
    let live = true;
    const t = window.setTimeout(() => {
      const sb = createClient();
      sb.from("profiles").select("user_id").ilike("handle", `${h}%`).limit(8).then(async ({ data }) => {
        const ids = ((data ?? []) as { user_id: string }[]).map(r => r.user_id).filter(id => id !== ownerUserId);
        const m = await wallAuthors(sb, ids);
        if (live) setFound(ids.map(id => m.get(id)).filter((a): a is PostAuthor => !!a && !!a.handle));
      }, () => {});
    }, 250);
    return () => { live = false; window.clearTimeout(t); };
  }, [q, ownerUserId]);
  const rows = q.trim().length >= 2 ? found : favs;
  const full = have.length >= 9;
  return (
    <div className="pk-appview">
      <AppBar title="Agregar amigo" icon="friends" app="friends" look={look}
        right={<button type="button" className="pk-chipbtn" onClick={onBack}>Volver</button>} />
      <label className="pk-search"><Icon n="search" s={16} /><input placeholder="Buscar por @" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar por @" /></label>
      <div className="pk-scroll">
        <div className="pk-section">{q.trim().length >= 2 ? "Resultados" : "De tus favoritos"}</div>
        {rows.map(f => {
          const inList = have.some(x => x.id === f.id);
          return (
            <div key={f.id} className="pk-row">
              <Avatar a={{ ...f, pfpRadius: "10px" }} size={36} />
              <span className="pk-row__name" data-no-i18n="">@{f.handle}</span>
              <button type="button" className="pk-chipbtn pk-chipbtn--pri" onClick={() => onAdd(f)} disabled={full || inList}>{inList ? "Agregado" : "Agregar"}</button>
            </div>
          );
        })}
        {!rows.length && <p className="pk-foot">{q.trim().length >= 2 ? "Nadie con ese @." : "Busca a alguien por su @."}</p>}
      </div>
    </div>
  );
}

// ── MP3: the card's player on the shared engine ──────────────────────────────────────────────────────────────────
const EMPTY_PLAYER: ProPlayer = { on: false, skin: "ipod", tracks: [] };

function usePocketMp3({ saved, owner, onPatch, onUploadSong, ownerHandle }: {
  saved: ProPlayer | undefined; owner: boolean; onPatch?: (p: PocketPatch) => void;
  onUploadSong?: (f: File) => Promise<{ src: string; title: string } | null>; ownerHandle: string;
}) {
  const [staged, setStaged] = useState<ProPlayer | null>(null);
  const base: ProPlayer = staged ?? saved ?? EMPTY_PLAYER;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const st = useRoomAudio();
  // Two checks of the existing plans: using the player (Pro / Fundador) and uploading songs (LIMITS).
  const tier = myProNow()?.tier ?? null;
  const lim = songLimits(tier);
  const entitled = playerAllowed(tier);

  // The same engine as the room's player: the list follows the card; the audio lives while someone shows it.
  const key = base.tracks.map(t => `${t.src}\u0000${t.title}`).join("\u0001");
  useEffect(() => { roomAudio.setTracks(base.tracks, { loop: base.loop ?? "list", shuffle: !!base.shuffle }); },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for the list
  [key, base.loop, base.shuffle]);
  useEffect(() => roomAudio.retain(), []);

  const baseRef = useRef(base); baseRef.current = base;
  const commit = useCallback((next: ProPlayer) => {
    if (!owner || !onPatch) return;
    // With the plan, or a change that needs none (turning it off, taking songs out): saved at once.
    if (playerAllowed(myProNow()?.tier ?? null) || !playerChangeNeedsPlan(saved, next)) { onPatch({ proPlayer: next }); setStaged(null); return; }
    setStaged(next);
    // Turning it on IS the paid act: ask right away.
    if (next.on && !saved?.on) window.setTimeout(() => { void applyRef.current(); }, 0);
  }, [owner, onPatch, saved]);
  const apply = useCallback(async () => {
    const next = baseRef.current;
    if (!playerAllowed(myProNow()?.tier ?? null)) await askPaywall("music");
    if (playerAllowed(myProNow()?.tier ?? null) && onPatch) onPatch({ proPlayer: next });
    setStaged(null);
  }, [onPatch]);
  const applyRef = useRef(apply); applyRef.current = apply;

  const set = (patch: Partial<ProPlayer>) => commit({ ...baseRef.current, ...patch });
  const songs: Song[] = st.tracks.length && st.tracks.every((t, k) => t.src === base.tracks.filter(x => x.src)[k]?.src)
    ? st.tracks.map((t, k) => ({ id: t.src, title: t.title, artist: ownerHandle, dur: k === st.i ? st.dur : 0 }))
    : base.tracks.filter(t => t.src).map(t => ({ id: t.src, title: t.title, artist: ownerHandle, dur: 0 }));
  const k = Math.min(st.i, Math.max(0, songs.length - 1));
  const cfg: PlayerCfg = { on: base.on, skin: mp3SkinOf(base.skin), look: base.look ?? {}, loop: base.loop ?? "list", shuffle: !!base.shuffle, phone: base.phone ?? "bottom" };

  const music: Music = {
    plan: lim.songs > 0 ? "pro" : "free", songs, cfg, max: lim.songs, songMb: lim.songMb, busy, err, clearErr: () => setErr(null),
    setCfg: patch => set(patch as Partial<ProPlayer>),
    setLook: (skin: Mp3Skin, patch) => set({ look: { ...(baseRef.current.look ?? {}), [skin]: { ...mp3LookOf(baseRef.current, skin), ...(baseRef.current.look?.[skin] ?? {}), ...patch } } }),
    lookOf: (skin: Mp3Skin) => mp3LookOf(base, skin),
    i: k, track: songs[k], playing: st.playing, t: st.t,
    toggle: () => roomAudio.toggle(), go: d => roomAudio.go(d), playAt: n => roomAudio.playAt(n), seek: s => roomAudio.seek(s),
    // Same checks, same order as PlayerSection.add (+ uploadToStorage's own type check). Uploading is its own
    // permission (LIMITS songs): without it, the paywall, and nothing is uploaded.
    add: f => {
      if (!f || !owner) return;
      setErr(null);
      if (lim.songs <= 0) { openPaywall("music"); return; }
      if (baseRef.current.tracks.length >= lim.songs) return;
      if (f.size > lim.songMb * 1024 * 1024) { setErr(`Cada canción puede pesar hasta ${lim.songMb} MB.`); return; }
      if (!onUploadSong) return;
      setBusy(true);
      onUploadSong(f).then(r => {
        setBusy(false);
        if (!r) { setErr("No se pudo subir la canción."); return; }
        const cur = baseRef.current;
        commit({ ...cur, on: true, tracks: [...cur.tracks, { src: r.src, title: r.title }].slice(0, lim.songs) });
      }, () => { setBusy(false); setErr("No se pudo subir la canción."); });
    },
    rename: (id, title) => set({ tracks: baseRef.current.tracks.map(t => (t.src === id ? { ...t, title: title.slice(0, 60) } : t)) }),
    remove: id => set({ tracks: baseRef.current.tracks.filter(t => t.src !== id) }),
  };
  return { music, trying: !!staged && !entitled, apply, discard: () => setStaged(null) };
}
