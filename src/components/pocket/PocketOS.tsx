"use client";
/**
 * Pocket OS (2026-12-14): the back of the card as its owner's phone — the approved prototype on real data.
 * Inicio (live tiles + apps), Muro (the real wall: same useWall as the tile), Amigos (card.bestFriends), MP3 (the room's
 * Pro player, one audio engine with the room), MyBoard (con el álbum Reposts, ex Fragmentos) and, for the owner in the editor,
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
import "@/styles/pocket-os.css";
import { ShelfApp } from "./Shelf";
import { cleanShelf } from "@/lib/shelf";
import type { ProfileCardData, ProPlayer } from "@/types";
import type { WallState } from "@/hooks/useWall";
import type { Resource } from "@/lib/resources";
import { readableOn, resolveWallLook, type PostAuthor } from "@/lib/wall";
import { WALLPAPERS, appsFor, layoutOf, pocketPremiumChange, playerChangeNeedsPlan, cleanBestFriends, cleanPocket, isHouseWallpaper, mp3LookOf, mp3SkinOf, playerAllowed, resolvePocketLook,
  songLimits, themeOf, type Mp3Skin, type PocketApp, type PocketLook, type PocketPrefs } from "@/lib/pocket";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { askPaywall, openPaywall } from "@/components/pro/Paywall";
import { roomAudio, useRoomAudio } from "@/lib/roomAudio";
import { wallAuthors } from "@/lib/wallAuthors";
import { createClient } from "@/lib/supabase/client";
import { WallBody, Avatar } from "@/components/wall/WallParts";
import { timeAgo } from "@/lib/comments";
import Mp3App, { type Music, type PlayerCfg, type Song } from "./PocketMp3";
import { Icon, cVars, palColor, lookVars, phoneClass, wallCss, type IconName } from "./pocketUi";
import { HOME_SLOTS, WIDGETS, orderFor, resolveOs, type OsLayout, type PocketWidget } from "@/lib/pocketOs";
import { useFavorite } from "@/hooks/useFavorite";
import { FRAMES, HOMES, WIDGET_NAME, bareTile, WidgetBody, frameInkOf, useThemeFonts, type OsHomeData } from "./PocketThemes";
import type { SecId } from "./PocketLookShell";
import { takePocketWidgets } from "./pocketStart";
import { PocketDock } from "./PocketDock";
import { Stage, type FreeCtl, type FreeSel, type Tile } from "./PocketFree";
import { NEW_PILE, addCell, ownDeco, pileFromCell, seedLay, visibleLay, type Deco, type PocketLay } from "@/lib/pocketFree";
import { NotePile, PocketNotesWindow, usePocketNotes } from "./PocketNotes";
import { useFirstBoard } from "./MyBoard";
import { noteBoardChanged, setNoteShown, type NoteBoard } from "@/lib/noteIt";

const MyBoardApp = dynamic(() => import("./MyBoard"), { ssr: false });

const PocketFreeBar = dynamic(() => import("./PocketFreeBar"), { ssr: false });
const PocketSettings = dynamic(() => import("./PocketSettings"), { ssr: false });

type Screen = "home" | PocketApp;
export type PocketPatch = Partial<Pick<ProfileCardData, "pocket" | "commentsBox" | "wallEffects" | "proPlayer" | "bestFriends" | "shelf">>;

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
  /** A visit leaves a note or a sticker on this back (only when its owner turned it on). */
  onLeave?: (what: "note" | "sticker") => void;
  startApp?: PocketApp;
  /** A new value = go to startApp again (the editor's «Muro» while the phone is open). */
  startKey?: number;
  /** The look actually shown (with the owner's try): WallPanel draws the back's layers from it. */
  onLook?: (look: PocketLook, trying: boolean) => void;
  /** Dev testbed only: Note it without the database. */
  demoNotes?: NoteBoard;
}


/** The look Pocket OS draws for a card (theme, wallpaper, ink that reads), shared by the back and the room's widgets. */
export function useOsLook(shown: ProfileCardData, premiumRender: boolean, backLight: boolean, wallInk: string, wallBg: string) {
  const prefs = useMemo(() => cleanPocket(shown.pocket), [shown.pocket]);
  // Pocket OS 2: the theme (Dock = today's pocket). A visit sees it only with the owner's Premium.
  const layout = layoutOf(prefs, premiumRender);
  const os = useMemo(() => (layout === "dock" ? null : resolveOs(layout, prefs.os?.[layout])), [layout, prefs.os]);
  useThemeFonts(os ? (layout as OsLayout) : null);
  // «Tu foto»: the theme over the card's own background (WallPanel draws it under the phone).
  const photo = !!os && (layout === "mosaico" ? os.wp >= 2 : os.wp >= 3);
  const look = useMemo(() => {
    const l = resolvePocketLook(shown, premiumRender);
    if (os) {
      // The theme draws its own wallpaper; the back's layers show the card only for «Tu foto».
      // Contraste (2026-12-21): Personalizar y el MP3 se dibujan sobre ese fondo (negro, o la card con «Tu foto»): la letra
      // se elige contra lo que hay detrás y el claro/oscuro de las cajas la sigue (antes, modo claro = letra negra sobre negro).
      const under = photo ? (backLight ? "#eeeeee" : "#151517") : "#000000";
      const ink = readableOn(os.dark ? "#F5F5F7" : "#17151c", under);
      return { ...l, wallpaper: photo ? "card" : "negro", fx: photo ? "card" : "none", dim: 0, theme: isLightHex(ink) ? "dark" : "light", accent: os.accHex, ink: undefined } as PocketLook;
    }
    // Light or dark by the wallpaper when nothing chose it (today's back adapts its text to the card's background).
    const themed = !!themeOf(prefs.t).look.theme;
    if (!prefs.th && !themed) l.theme = isHouseWallpaper(l.wallpaper) ? (WALLPAPERS[l.wallpaper].light ? "light" : "dark") : backLight ? "light" : "dark";
    if (!l.ink && !isHouseWallpaper(l.wallpaper) && !shown.commentsBox?.color && !prefs.th) l.ink = wallInk;
    // The text never melts into the wallpaper: a text color (or a forced light/dark) that does not read on what is
    // behind turns black or white. Behind = the house wallpaper, the owner's own color, or the card (light or dark);
    // a strong dim darkens any of them.
    const under = l.dim >= 50 ? "#18171c"
      : isHouseWallpaper(l.wallpaper) ? (WALLPAPERS[l.wallpaper].light ? "#eef0f4" : "#0c0c10")
      : l.wallpaper === "own" && /^#[0-9a-f]{6}$/i.test(wallBg) ? wallBg : backLight ? "#eeeeee" : "#151517";
    const want = l.ink ?? (l.theme === "light" ? "#17151c" : "#F5F5F7");
    const ok = readableOn(want, under);
    if (ok !== want) l.ink = ok;
    // The panels follow the ink (2026-12-21): light ink = dark panels and vice versa, so a text forced white on a black
    // wallpaper never sits on a white box (Personalizar, «Ordenar el inicio», the tabs).
    const fin = l.ink ?? want;
    if (/^#[0-9a-f]{6}$/i.test(fin)) l.theme = isLightHex(fin) ? "dark" : "light";
    return l;
  }, [shown, premiumRender, prefs, backLight, wallInk, os, photo]);
  return { prefs, layout, os, photo, look };
}

/** What the owner is trying without the plan. Never saved; «Aplicar» asks the paywall. */
type Trial = { kind: "premium"; patch: Pick<ProfileCardData, "pocket" | "commentsBox"> } | null;

export default function PocketOS(p: PocketOSProps) {
  const editable = p.own && !!p.onPatch;
  const [stack, setStack] = useState<Screen[]>(() => (p.startApp ? ["home", p.startApp] : ["home"]));
  const screen = stack[stack.length - 1];
  const [trial, setTrial] = useState<Trial>(null);
  const shown: ProfileCardData = trial ? { ...p.card, ...trial.patch } : p.card;
  // Only an entitled owner (or the owner trying) sees a theme / icons; a visit, only if the owner's plan has them.
  const premiumRender = p.ownerPremium || !!trial;
  const { prefs, layout, os, photo, look } = useOsLook(shown, premiumRender, p.backLight, p.wallInk, p.wallBg);
  const { onLook } = p;
  useEffect(() => { onLook?.(look, !!trial); }, [look, trial, onLook]);

  const mp3 = usePocketMp3({ saved: p.card.proPlayer, owner: editable, onPatch: p.onPatch, onUploadSong: p.onUploadSong, ownerHandle: p.ownerHandle });
  const tracks = mp3.music.songs.length;
  const notes = usePocketNotes(p.ownerUserId, p.own, p.demoNotes);
  const apps = appsFor({ owner: p.own, hidden: prefs.hide ?? [], ownerPlayer: p.ownerPlayer, playerOn: !!p.card.proPlayer?.on, tracks: p.card.proPlayer?.tracks.length ?? 0, notes: notes.on, shelf: cleanShelf(shown.shelf)?.items.length ?? 0 })
    .filter(a => a !== "settings" || editable);
  const friends = useFriends(cleanBestFriends(shown.bestFriends, p.ownerUserId));
  const board = useFirstBoard(p.ownerUserId, apps.includes("board") && screen === "home");
  const favorite = useFavorite(p.own ? undefined : p.ownerUserId);
  const fav = p.own ? undefined : {
    liked: favorite.liked,
    toggle: () => {
      if (favorite.signedOut) { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; return; }
      favorite.toggle();
    },
  };
  const [notesOpen, setNotesOpen] = useState(false);

  const avail = WIDGETS.filter(x => apps.includes(x));
  // The theme's own slots: what the owner took off the Inicio never takes one; the rest fills them in order.
  const order = orderFor(layout, prefs.ord, avail).filter(w => !prefs.off?.includes(w)).slice(0, HOME_SLOTS);
  // Note it off still shows in the widget lists (free): adding it there turns Note it on.
  const homeAvail = notes.board && !avail.includes("notes") ? [...avail, "notes" as PocketWidget] : avail;
  const notesOn = () => {
    if (avail.includes("notes") || !notes.board) return;
    notes.setBoard({ ...notes.board, shown: true });
    setNoteShown(true).then(r => { if (r) notes.reload(); else noteBoardChanged(); });
  };

  // ── Pocket libre (free): widgets anywhere and any size, stickers and notes (pocketFree.ts). Until the owner changes
  // something the theme's slots are drawn, and editing starts from them. ──
  const [editing, setEditing] = useState(false);
  /** The bar opens on its widgets (the Estudio's «Widgets»). */
  const [lookAt, setLookAt] = useState<SecId | null>(null);
  const [onWidgets, setOnWidgets] = useState(false);
  const [fsel, setFsel] = useState<FreeSel>(null);
  const savedPile = prefs.deco?.find(d => d.k === "p");
  const cells = useMemo(() => {
    if (!prefs.lay) return seedLay(layout, order);
    let l = visibleLay(prefs.lay, avail);
    // Available now and never taken off (Note it just turned on, the first song…): it comes in where there is room.
    for (const id of avail) if (!prefs.lay[id] && !(id === "notes" && savedPile) && !prefs.off?.includes(id)) l = addCell(l, id) ?? l;
    return l;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.lay, prefs.off, layout, order.join(), avail.join(), !!savedPile]);
  // Note it is not on the grid: a loose pile among the stickers (until it is moved, over the place the theme gives it).
  const { notes: noteCell, ...lay } = cells;
  const notesOk = avail.includes("notes");
  const deco: Deco[] = (prefs.deco ?? []).filter(d => d.k !== "p" || notesOk);
  if (notesOk && !savedPile && noteCell) deco.push(pileFromCell(noteCell, layout));
  type FreeState = Pick<PocketPrefs, "lay" | "off" | "deco" | "hide">;
  const [hist, setHist] = useState<FreeState[]>([]);
  const lastTag = useRef("");
  /** Save the arrangement (always the whole of it: cells, what is off, decoration) with one step to undo. */
  const writeNow = (f: { lay?: PocketLay; deco?: FreeState["deco"]; hide?: PocketApp[] }, tag = "") => {
    const next = f.lay ?? lay;
    if (!tag || tag !== lastTag.current) setHist(h => [...h.slice(-29), { lay: prefs.lay, off: prefs.off, deco: prefs.deco, hide: prefs.hide }]);
    lastTag.current = tag;
    // A widget that is not offered now (Note it off, no songs) keeps its saved place.
    const kept = Object.fromEntries(Object.entries(prefs.lay ?? {}).filter(([k]) => k !== "notes" && !avail.includes(k as PocketWidget)));
    const d = [...(f.deco ?? deco)];
    // Note it off for now: its place stays too.
    if (savedPile && !notesOk && !d.some(x => x.k === "p")) d.push(savedPile);
    const there = (w: PocketWidget) => (w === "notes" ? d.some(x => x.k === "p") : !!next[w]);
    const off = [...(prefs.off ?? []).filter(w => !avail.includes(w) && !there(w)), ...avail.filter(w => !there(w))];
    const hide = f.hide ?? prefs.hide;
    saveFree({ pocket: { ...cleanPocket(shown.pocket), lay: { ...kept, ...next }, off: off.length ? off : undefined, deco: d.length ? d : undefined, hide: hide?.length ? hide : undefined } });
  };
  // Always the last render's: an upload that ends later never writes over what was moved meanwhile.
  const writeRef = useRef(writeNow);
  useEffect(() => { writeRef.current = writeNow; });
  const free: FreeCtl = {
    lay, deco, pile: { notes: notes.board?.notes ?? [], pending: notes.pending, open: () => open("notes") },
    edit: editing ? {
      sel: fsel, select: setFsel,
      setLay: l => writeRef.current({ lay: l }),
      setDeco: d => {
        // Typing in a note is one step to undo, not one per letter.
        const typed = d.length === deco.length ? d.find((x, k) => x.k === "n" && deco[k].k === "n" && deco[k].id === x.id && deco[k].t !== x.t) : undefined;
        writeRef.current({ deco: d }, typed ? `t:${typed.id}` : "");
      },
    } : undefined,
  };
  const startEdit = () => { setStack(["home"]); setHist([]); lastTag.current = ""; setFsel(null); setOnWidgets(false); setEditing(true); };
  const endEdit = () => { setEditing(false); setFsel(null); };
  const undoEdit = () => {
    const last = hist[hist.length - 1];
    if (!last) return;
    lastTag.current = ""; setHist(h => h.slice(0, -1)); setFsel(null);
    saveFree({ pocket: { ...cleanPocket(shown.pocket), lay: last.lay, off: last.off, deco: last.deco, hide: last.hide } });
  };
  const resetEdit = () => {
    setHist(h => [...h.slice(-29), { lay: prefs.lay, off: prefs.off, deco: prefs.deco, hide: prefs.hide }]); lastTag.current = "";
    // What was taken away stays away: this is about the order.
    const seeds = orderFor(layout, prefs.ord, avail).filter(w => !prefs.hide?.includes(w)).slice(0, HOME_SLOTS);
    // The stickers and notes stay; with none left, the theme goes back to its own slots for good.
    const l = seedLay(layout, seeds), off = avail.filter(w => !l[w]), mine = ownDeco(deco);
    saveFree({ pocket: { ...cleanPocket(shown.pocket), deco: mine.length ? mine : undefined, lay: mine.length ? l : undefined, off: mine.length ? (off.length ? off : undefined) : avail.filter(w => prefs.hide?.includes(w)) } });
  };
  // Press and hold on the Inicio: edit it, like a phone.
  const hold = useRef<{ t: number; x: number; y: number } | null>(null);
  const holdOff = () => { if (hold.current) { window.clearTimeout(hold.current.t); hold.current = null; } };
  useEffect(() => holdOff, []);
  const holdProps = editable && !editing && screen === "home" ? {
    onPointerDown: (e: React.PointerEvent) => { holdOff(); if (e.button === 0) hold.current = { x: e.clientX, y: e.clientY, t: window.setTimeout(() => { hold.current = null; startEdit(); }, 520) }; },
    onPointerMove: (e: React.PointerEvent) => { const h = hold.current; if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8) holdOff(); },
    onPointerUp: holdOff, onPointerCancel: holdOff, onPointerLeave: holdOff,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  } : {};

  const list = orderFor(layout, prefs.ord, homeAvail).map(id => ({ id, label: APP_META[id].label, icon: APP_META[id].icon, desc: WIDGET_DESC[id] }));
  const open = (s: Screen) => {
    if (editing) return;
    if (s !== "home" && !apps.includes(s)) return;
    if (s === "notes") { setNotesOpen(true); return; }
    setStack(st => [...st, s]);
  };
  const firstKey = useRef(p.startKey);
  useEffect(() => {
    if (p.startKey === firstKey.current) return;
    firstKey.current = p.startKey;
    if (editable && takePocketWidgets()) { startEdit(); setOnWidgets(true); return; }
    endEdit(); setLookAt(null); setStack(p.startApp && apps.includes(p.startApp) ? ["home", p.startApp] : ["home"]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.startKey]);
  // The same ask when the phone was closed (it mounts now).
  useEffect(() => {
    if (editable && takePocketWidgets()) { startEdit(); setOnWidgets(true); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const back = () => setStack(st => (st.length > 1 ? st.slice(0, -1) : st));
  const home = () => setStack(["home"]);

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
  /** Free changes save at once; Premium ones save at once with the plan, else they become a try. */
  const save = useCallback((patch: Pick<ProfileCardData, "pocket" | "commentsBox"> & PocketPatch, premium: boolean) => {
    if (!p.onPatch) return;
    if (myPremiumNow()) { p.onPatch(patch); if (trial && premium) setTrial(null); return; }
    if (!premium) {
      if (!trial) { p.onPatch(patch); return; }
      // Without the plan while trying (e.g. back to Dock): only the free part is saved, never what is being tried;
      // when nothing paid is left in what is shown, the try ends.
      saveFree(patch);
      const next = { ...trial.patch, ...("pocket" in patch ? { pocket: patch.pocket } : {}), ...("commentsBox" in patch ? { commentsBox: patch.commentsBox } : {}) };
      if (!pocketPremiumChange(p.card.pocket, next.pocket) && JSON.stringify(next.commentsBox ?? {}) === JSON.stringify(p.card.commentsBox ?? {})) setTrial(null);
      return;
    }
    setTrial({ kind: "premium", patch: { pocket: patch.pocket ?? shown.pocket, commentsBox: "commentsBox" in patch ? patch.commentsBox : shown.commentsBox } });
  }, [p, trial, shown.pocket, shown.commentsBox, saveFree]);
  const applyTrial = useCallback(async () => {
    if (!trial) return;
    const t = trial;
    if (!myPremiumNow()) await askPaywall("pocket");
    // Bought (the store is refreshed by the purchase) → saved; else nothing changes: the try goes away.
    if (myPremiumNow() && p.onPatch) p.onPatch(t.patch);
    setTrial(null);
  }, [trial, p]);

  const full = screen === "mp3" || screen === "settings";
  // Personalizar shows every icon and widget style: the phone's own must not reach them.
  const phoneCls = screen === "settings" ? phoneClass(look).replace(/ pk-(ic|ts)-\w+/g, "") : phoneClass(look);
  const phoneProps = { look, prefs, open, apps, own: p.own };
  const notesWindow = notesOpen && <PocketNotesWindow notes={notes} owner={p.ownerUserId} ownerHandle={p.ownerHandle} isOwner={p.own} onClose={() => setNotesOpen(false)} />;
  // Inside a theme's frame, today's apps take the frame's ink (Dock: today's).
  const appInk = os ? frameInkOf(layout as OsLayout, os) : look.ink ?? p.wallInk;
  const editBar = editing && free && (
    <PocketFreeBar free={free} widgets={list} startPanel={onWidgets ? "widgets" : undefined} hidden={prefs.hide ?? []}
      onAddWidget={(id, l) => {
        if (id === "notes") notesOn();
        writeRef.current({ lay: l, hide: (prefs.hide ?? []).filter(x => x !== id), ...(id === "notes" && !deco.some(d => d.k === "p") ? { deco: [...deco, savedPile ?? NEW_PILE] } : {}) });
      }}
      onRemoveWidget={id => { const l = { ...lay }; delete l[id]; writeRef.current({ lay: l, ...(id === "notes" ? { deco: ownDeco(deco) } : {}), hide: id === "wall" ? undefined : [...new Set([...(prefs.hide ?? []), id])] }); }}
      onStyle={() => { endEdit(); setLookAt(null); setStack(["home", "settings"]); }} onUndo={hist.length ? undoEdit : undefined} onReset={resetEdit} onDone={endEdit} />
  );
  // The owner turned «Pueden dar vuelta tu card» off: only they get here, and they see it (2026-12-24, @joha).
  const closedBar = editable && !editing && !trial && screen === "home" && !!shown.commentsBox?.hidden && (
    <div className="pk-closed" role="status">
      <span>Tus visitas no pueden entrar aquí</span>
      <button type="button" onClick={() => { const box = { ...shown.commentsBox }; delete box.hidden; saveFree({ commentsBox: Object.keys(box).length ? box : undefined }); }}>Activar</button>
    </div>
  );
  const tryBars = <>
    {closedBar}
    {trial && <TryBar what="Premium" onApply={applyTrial} onDiscard={() => setTrial(null)} />}
    {screen === "mp3" && mp3.trying && <TryBar what="Pro" onApply={mp3.apply} onDiscard={mp3.discard} />}
  </>;
  const wallApp = (
    <div className="pk-wallbody">
      <WallBody w={p.w} ink={appInk} accent={look.accent} wallBg={p.wallBg} ownerHandle={p.ownerHandle} newTab={p.newTab}
        loginHref={`/login?next=${typeof location !== "undefined" ? encodeURIComponent(location.pathname + "?muro=1") : "/"}`} />
    </div>
  );
  const friendsApp = <FriendsApp look={look} owner={editable} friends={friends} ownerUserId={p.ownerUserId} onSave={ids => saveFree({ bestFriends: ids.length ? ids : undefined })} />;
  const boardApp = <MyBoardApp ownerUserId={p.ownerUserId} ownerHandle={p.ownerHandle} own={p.own} />;
  const shelfApp = <ShelfApp shelf={cleanShelf(shown.shelf)} owner={editable} onSave={s => saveFree({ shelf: s })} />;
  const appsList = <AppsList apps={apps} open={open} />;
  const data: OsHomeData = {
    r: os ?? resolveOs("mosaico", undefined), order, free, apps, hide: p.own ? prefs.hide : undefined, onLeave: p.onLeave, own: p.own, handle: p.ownerHandle, posts: p.w.posts, count: p.count, friends: friends.list, friendsCount: friends.ids.length,
    music: mp3.music, hasMp3: apps.includes("mp3"), notes: { on: apps.includes("notes"), list: notes.board?.notes ?? [], count: notes.count, pending: notes.pending },
    board: apps.includes("board") ? board : null, shelf: cleanShelf(shown.shelf), fav, open: s => open(s as Screen), onEdit: editable && !editing ? startEdit : undefined, onFlip: p.onFlip,
  };
  const OsHome = os ? HOMES[layout as OsLayout] : null;
  const settingsApp = editable && (
    <PocketSettings card={shown} saved={p.card} look={look} premium={p.ownerPremium} trying={!!trial} onSave={save} onSaveFree={saveFree}
      notes={notes} at={lookAt} setAt={setLookAt} onBack={startEdit} onDone={() => { endEdit(); home(); }}
      preview={OsHome && data
        ? <div className={`${phoneClass(look)} pk-os pk-os--${layout}`} style={lookVars(look)}><OsHome {...data} free={free && { ...free, edit: undefined }} open={() => {}} onEdit={undefined} /></div>
        : <div className={phoneClass(look)} style={lookVars(look)}>
            <div className="pk-wallpaper" aria-hidden="true" />
            <div className="pf-dock"><DockStage free={{ ...free, edit: undefined }} look={look} w={p.w} count={p.count} d={data} open={() => {}} /></div>
          </div>} />
  );

  // ── The 5 new themes: their own Inicio and their own frame around an open app ──
  if (os && data && OsHome) {
    const L = layout as OsLayout;
    const Frame = FRAMES[L];
    // MP3 and Personalizar keep their full screen (their own skins and preview), with today's bar to go back.
    const fullApp = screen === "mp3" || screen === "settings";
    const framed: Partial<Record<Screen, [string, React.ReactNode]>> = {
      wall: ["Muro", wallApp], friends: ["Amigos", friendsApp], board: ["MyBoard", boardApp], shelf: ["Intereses", shelfApp], apps: ["Todas las apps", appsList]
    };
    const f = framed[screen];
    return (
      <div className={`${phoneCls} pk-phone--back pk-os pk-os--${L}${photo ? " pk-os--photo" : ""}${editing ? " pk-arranging" : ""}`} style={lookVars(look)} role="group" aria-label={`Celular de @${p.ownerHandle}`} {...holdProps}>
        {!fullApp && <OsHome {...data} />}
        {f && <div className="os-frame-in" key={screen}><Frame r={os} title={f[0]} own={p.own} handle={p.ownerHandle} onClose={home} onFlip={p.onFlip}>{f[1]}</Frame></div>}
        {fullApp && (
          <>
            <div className="pk-wallpaper" aria-hidden="true" />
            {!full && <StatusBar />}
            <div className={`pk-screen${full ? " pk-screen--full" : ""}`} key={screen}>
              {screen === "mp3" && <Mp3App music={mp3.music} owner={editable} onHome={home} />}
              {screen === "settings" && settingsApp}
            </div>
            {!full && <NavBar look={look} screen={screen} back={back} home={home} apps={() => open("apps")} />}
          </>
        )}
        {editing ? editBar : tryBars}
        {notesWindow}
      </div>
    );
  }

  return (
    <div className={`${phoneCls} pk-phone--back${editing ? " pk-arranging" : ""}`} style={lookVars(look)} role="group" aria-label={`Celular de @${p.ownerHandle}`} {...holdProps}>
      <div className="pk-wallpaper" aria-hidden="true" />
      {screen === "home" ? (
        <div className="pf-dock">
          <DockStage free={free} look={look} w={p.w} count={p.count} d={data} open={open} />
          <PocketDock kind="dock" handle={p.ownerHandle} open={id => open(id as Screen)} onFlip={p.onFlip} onEdit={data.onEdit} fav={fav} onLeave={p.onLeave}
            vars={{ "--pd-ink": "var(--pk-ink)", "--pd-acc": "var(--pk-accent)", "--pd-bg": "var(--pk-dock-bg)", "--pd-soft": "var(--pk-dock-soft)", "--pd-sh": "0 0 0 1px var(--pk-dock-soft), 0 10px 30px rgba(0,0,0,.3)", "--pd-r": "28px" }}
            apps={apps.filter(a => a !== "apps" && a !== "settings").map(id => ({ id, label: APP_META[id].label, hid: p.own && !!prefs.hide?.includes(id), icon: <span className="pk-app__icon" style={cVars(palColor(look, look.iconPal, id))}><Icon n={APP_META[id].icon} s={24} w={2} /></span> }))} />
        </div>
      ) : <>
      {!full && <StatusBar />}
      <div className={`pk-screen${full ? " pk-screen--full" : ""}`} key={screen}>
        {screen === "wall" && (
          <div className="pk-appview">
            <AppBar title="Muro" icon="wall" app="wall" look={look} right={p.count > 0 ? <span className="pk-appbar__meta">{p.count} posts</span> : undefined} />
            {wallApp}
          </div>
        )}
        {screen === "friends" && friendsApp}
        {screen === "board" && <div className="pk-appview pk-appview--flush">{boardApp}</div>}
        {screen === "shelf" && (
          <div className="pk-appview">
            <AppBar title="Intereses" icon="shelf" app="shelf" look={look} />
            {shelfApp}
          </div>
        )}
        {screen === "apps" && (
          <div className="pk-appview">
            <AppBar title="Todas las apps" icon="apps" app="apps" look={look} />
            <div className="pk-scroll">{appsList}</div>
          </div>
        )}
        {screen === "mp3" && <Mp3App music={mp3.music} owner={editable} onHome={home} />}
        {screen === "settings" && settingsApp}
      </div>
      {!full && <NavBar look={look} screen={screen} back={back} home={home} apps={() => open("apps")} />}
      </>}
      {editing ? editBar : tryBars}
      {notesWindow}
    </div>
  );
}

/** Todas las apps (the design canvas's AppBody «apps»): every app of the pocket, Personalizar included. */
const APP_GRAD: Partial<Record<PocketApp, string>> = {
  wall: "linear-gradient(180deg,#FFB3D3,#E2367F)", friends: "linear-gradient(180deg,#9EE6C0,#2E9A63)", mp3: "linear-gradient(180deg,#FFE7A0,#E8963A)",
  board: "linear-gradient(180deg,#8FD3FF,#2A7FD1)", notes: "linear-gradient(180deg,#FFF1A6,#E8B21A)", frags: "linear-gradient(180deg,#D9F5A0,#6FA81E)",
  settings: "linear-gradient(180deg,#E3D2FF,#8A6BE8)",
};
function AppsList({ apps, open }: { apps: PocketApp[]; open: (s: Screen) => void }) {
  const list = apps.filter(a => a !== "apps");
  return (
    <div className="pk-allapps">
      <div className="pk-allapps__head">TODAS LAS APPS</div>
      <div className="pk-allapps__grid" role="list">
        {list.map(a => (
          <div role="listitem" key={a}>
            <button type="button" className="pk-allapps__app" onClick={() => open(a)}>
              <span className="pk-allapps__icon" style={{ background: APP_GRAD[a] }}><Icon n={APP_META[a].icon} s={26} w={2} /></span>
              <span>{APP_META[a].label}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const FREE_KEYS: readonly string[] = ["t", "ic", "ip", "wp", "dim", "fx", "tile", "tp", "live", "th", "nav", "hide", "ord", "off", "lay", "deco"];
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

function NavBar({ look, screen, back, home, apps }: { look: PocketLook; screen: Screen; back: () => void; home: () => void; apps: () => void }) {
  return (
    <nav className="pk-nav" aria-label="Navegación del celular">
      <button type="button" onClick={back} disabled={screen === "home"} aria-label="Atrás"><Icon n="back" s={20} /></button>
      <button type="button" className="pk-nav__pearl" onClick={home} aria-label="Inicio">{look.nav === "keys" ? <Icon n="home" s={20} /> : <span />}</button>
      <button type="button" onClick={apps} disabled={screen === "apps"} aria-label="Todas las apps"><Icon n="apps" s={20} /></button>
    </nav>
  );
}

// ── Home ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const APP_META: Record<PocketApp, { label: string; icon: IconName }> = {
  wall: { label: "Muro", icon: "wall" }, friends: { label: "Amigos", icon: "friends" }, mp3: { label: "MP3", icon: "mp3" },
  frags: { label: "Fragmentos", icon: "frags" }, settings: { label: "Personalizar", icon: "settings" },
  board: { label: "MyBoard", icon: "board" }, notes: { label: "Note it", icon: "notes" }, shelf: { label: "Intereses", icon: "shelf" }, apps: { label: "Apps", icon: "apps" },
};
/** The Dock's icons: Fragmentos and Personalizar live in «Todas las apps» (Personalizar also in the pencil). */
/** One line for each widget in Personalizar › Widgets › «En tu inicio». */
const WIDGET_DESC: Record<PocketWidget, string> = {
  wall: "Lo último de tu muro", friends: "Tus mejores amigos", mp3: "Tu reproductor de música", board: "Tus boards de imágenes",
  notes: "Las notitas que te dejan", shelf: "Juegos, pelis, series, anime y libros",
};
const DOCK_APPS: readonly PocketApp[] = ["wall", "friends", "mp3", "board", "notes", "apps"];
const photoOf = (photo: unknown) => (typeof photo === "string" && /^https?:\/\//.test(photo) ? photo : null);
const today = () => new Date().toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");

interface HomeBase { look: PocketLook; prefs: PocketPrefs; open: (s: Screen) => void; apps: PocketApp[]; own: boolean; handle: string; photo: unknown; preview?: boolean }
type HomeActs = { onEdit?: () => void; fav?: { liked: boolean; toggle: () => void }; onFlip?: () => void };
/** The Dock's Inicio: the first widget of the order takes the big slot, the next three the row (today's tiles where
 * there is one; a generic tile otherwise). */
function Home(p: HomeBase & HomeActs & { w: WallState; count: number; music: Music; tracks: number; friends: PostAuthor[]; friendsCount: number; notes: ReturnType<typeof usePocketNotes>; data: OsHomeData }) {
  const { look, apps, data } = p;
  const [big, ...rest] = data.order;
  const row = rest.slice(0, 3);
  const tile = (id: PocketWidget, isBig: boolean) =>
    id === "wall" && isBig ? <WallTile look={look} open={p.open} w={p.w} count={p.count} preview={p.preview} />
      : id === "mp3" && !isBig ? <Mp3Tile look={look} open={p.open} m={p.music} preview={p.preview} />
      : id === "friends" && !isBig ? <FriendsTile look={look} open={p.open} friends={p.friends} count={p.friendsCount} preview={p.preview} />
      : id === "notes" && !isBig ? <NotesTile look={look} open={p.open} notes={p.notes} />
      : <DockTile id={id} look={look} d={data} big={isBig} open={p.open} />;
  const slot = (id: PocketWidget, isBig: boolean) => <div key={id} className={`os-slot pk-slot${isBig ? " pk-slot--big" : ""}`} data-slot={id}>{tile(id, isBig)}</div>;
  return (
    <div className="pk-home">
      <HomeHead handle={p.handle} photo={p.photo} onEdit={p.onEdit} fav={p.fav} onFlip={p.onFlip} />
      {/* Pocket libre: the widgets are the DockStage's, over this gap. */}
      {data.free ? <span className="pf-gap" style={{ flex: 1 }} /> : big && slot(big, true)}
      {!data.free && row.length > 0 && (
        <div className="pk-home__row" style={{ gridTemplateColumns: row.map(id => (id === "notes" ? "124px" : "minmax(0,1fr)")).join(" ") }}>
          {row.map(id => slot(id, false))}
        </div>
      )}
      <AppIcons {...p} apps={DOCK_APPS.filter(a => apps.includes(a))} />
    </div>
  );
}
/** A Dock tile for a widget that has no tile of its own at that size (the same body as the themes'). */
function DockTile({ id, look, d, big, open, size }: { id: PocketWidget; look: PocketLook; d: OsHomeData; big: boolean; open: (s: Screen) => void; size?: [number, number] }) {
  const tok = { ink: "var(--pk-on, #fff)", acc: "var(--pk-on, #fff)", faceR: "var(--pk-av-r)", play: { background: "rgba(255,255,255,.24)", color: "var(--pk-on, #fff)", boxShadow: "inset 0 0 0 1.5px currentColor" } };
  return (
    <section className={`pk-tile pk-tile--gen${big ? " pk-tile--genbig" : ""}`} style={cVars(palColor(look, look.tilePal, id))} aria-label={APP_META[id].label}>
      <span className="pf-name">{WIDGET_NAME[id]}</span>
      <div className="pk-tile__body"><WidgetBody id={id} d={d} w={size ? size[0] : big ? 352 : 160} h={size ? size[1] - 14 : big ? 190 : 88} t={tok} /></div>
      <button type="button" className="pk-tile__open" onClick={() => open(id)} aria-label={`Abrir ${APP_META[id].label}`} />
    </section>
  );
}
/** Pocket libre on the Dock: today's tiles anywhere and any size; the smallest = the app's icon. */
function DockStage({ free, look, w: wall, count, d, open }: { free: FreeCtl; look: PocketLook; w: WallState; count: number; d: OsHomeData; open: (s: Screen) => void }) {
  const tile = (id: PocketWidget, w: number, h: number, icon: boolean): Tile => {
    if (icon) return { className: "pf-app", body: <>
      <span className="pk-app__icon" style={cVars(palColor(look, look.iconPal, id))}><Icon n={APP_META[id].icon} s={24} w={2} /></span>
      <span className="pk-app__label">{APP_META[id].label}</span></> };
    const small = w < 200 && h >= 104;
    return { live: true, body: id === "wall" && w >= 200 && h >= 110 ? <WallTile look={look} open={open} w={wall} count={count} />
      : id === "mp3" && small ? <Mp3Tile look={look} open={open} m={d.music} />
      : id === "friends" && small && d.friends.length ? <FriendsTile look={look} open={open} friends={d.friends} count={d.friendsCount} />
      : <DockTile id={id} look={look} d={d} big={false} open={open} size={[w, h]} /> };
  };
  return <Stage free={free} area={{ x: 10, y: 8, w: 360, h: 546 }} gap={8} tile={bareTile(d, tile, { named: true })} name={id => WIDGET_NAME[id]} open={id => open(id)} />;
}
function HomeHead({ handle, photo, onEdit, fav, onFlip }: { handle: string; photo: unknown } & HomeActs) {
  const ph = photoOf(photo);
  return (
    <div className="pk-home__head">
      <span className="pk-av" style={{ width: 26, height: 26, borderRadius: "50%", fontSize: 11, background: "rgba(255,255,255,.2)", overflow: "hidden" }} aria-hidden="true">
        {ph ? <img src={ph} alt="" width={26} height={26} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : handle.slice(0, 1).toUpperCase()}
      </span>
      <span className="pk-home__id"><span className="pk-home__who">@{handle}</span><span className="pk-home__date">{today()}</span></span>
      <span style={{ flex: 1 }} />
      {onEdit && <button type="button" className="pk-headbtn" onClick={onEdit} aria-label="Personalizar tu pocket"><Icon n="pencil" s={18} w={2} /></button>}
      {fav && <button type="button" className="pk-favbtn" onClick={fav.toggle} aria-pressed={fav.liked}>{fav.liked ? "Favorito" : "+ favorito"}</button>}
      {onFlip && <button type="button" className="pk-headbtn" onClick={onFlip} aria-label="Volver al frente de la card"><Icon n="flip" s={20} /></button>}
    </div>
  );
}
function NotesTile({ look, open, notes }: { look: PocketLook; open: (s: Screen) => void; notes: ReturnType<typeof usePocketNotes> }) {
  return (
    <button type="button" className="pk-tile pk-tile--notes" style={cVars(palColor(look, look.tilePal, "notes"))} onClick={() => open("notes")}
      aria-label={`Note it: ${notes.count} ${notes.count === 1 ? "notita" : "notitas"}`}>
      <NotePile notes={notes.board?.notes ?? []} x={22} y={10} s={80} />
      <span className="pk-tile__label pk-tile__label--bottom pk-tile__label--over">Note it · {notes.count}</span>
      {notes.pending > 0 && <span className="pk-tile__dot" aria-hidden="true" />}
    </button>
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
          <AppIcons {...p} apps={["wall", "friends", "mp3", "board", "apps"]} preview />
        </div>
      </div>
      <nav className="pk-nav"><button type="button" disabled tabIndex={-1}><Icon n="back" s={20} /></button><button type="button" className="pk-nav__pearl" disabled tabIndex={-1}>{look.nav === "keys" ? <Icon n="home" s={20} /> : <span />}</button><button type="button" disabled tabIndex={-1}><Icon n="apps" s={20} /></button></nav>
    </div>
  );
}

function WallTile({ look, open, w, count, preview }: { look: PocketLook; open: (s: Screen) => void; w: WallState; count: number; preview?: boolean }) {
  const posts = w.posts.slice(0, 6);
  return (
    <section className="pk-tile pk-tile--wall" style={cVars(palColor(look, look.tilePal, "wall"))} aria-label="Muro: posts recientes">
      <span className="pf-name">Muro</span>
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
        {w.loaded && !posts.length && <button type="button" className="pk-mini__end" onClick={() => open("wall")}>Todavía no hay posts</button>}
        {posts.length > 0 && <button type="button" className="pk-mini__end" onClick={() => open("wall")}>Ver el muro completo</button>}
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
      <span className="pf-name">Amigos</span>
      <div className="pk-flipper">
        <div className="pk-flipper__a">{friends.slice(0, 9).map(f => <Avatar key={f.id} a={{ ...f, pfpRadius: "var(--pk-av-r)" }} size={28} />)}</div>
        <div className="pk-flipper__b"><b>{count}</b><span>{count === 1 ? "mejor amigo" : "mejores amigos"}</span></div>
      </div>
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

// ── El reproductor de la sala (2026-12-21): el MP3 del dorso, con sus mismos modelos (iPod, WMP, BlackBerry, Minimal) ──
/**
 * La misma app MP3 del dorso (Mp3App, mismo motor de audio que la sala) en una pantallita con el look de Pocket OS de
 * la dueña. Solo reproduce: canciones, modelo y colores se eligen en el dorso (el modelo también en el menú del widget).
 */
export function PocketMp3Solo({ card, ownerHandle, ownerPremium }: { card: ProfileCardData; ownerHandle: string; ownerPremium: boolean }) {
  const wl = resolveWallLook(card);
  const { look } = useOsLook(card, ownerPremium, isLightHex(wl.bg), readableOn(wl.color, wl.bg), wl.bg);
  const mp3 = usePocketMp3({ saved: card.proPlayer, owner: false, ownerHandle });
  return (
    <div className={`${phoneClass(look)} pk-phone--back pk-solo pk-solo--mp3`} style={lookVars(look)} role="group" aria-label={`Reproductor de @${ownerHandle}`}>
      <div className="pk-wallpaper" aria-hidden="true" />
      <div className="pk-screen pk-screen--full"><Mp3App music={mp3.music} owner={false} onHome={() => {}} /></div>
    </div>
  );
}

// ── Una sola app, suelta (widgets de la sala, 2026-12-21) ─────────────────────────────────────────────────────────
export type SoloApp = "wall" | "friends" | "board" | "shelf";
const SOLO_TITLE: Record<SoloApp, string> = { wall: "Muro", friends: "Amigos", board: "MyBoard", shelf: "Intereses" };
const isLightHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c) && readableOn("#17151c", c) === "#17151c";
/**
 * La app real del dorso (Muro, Amigos, MyBoard), con el tema de Pocket OS de la dueña, del tamaño de su caja: en un
 * tema nuevo, su marco (Mosaico, Kawaii, Grilla, Fotoblog, Aero); en Dock, la barra de la app sobre su fondo. Lo de
 * adentro es el mismo componente que el dorso (no se copia nada). `w` = el muro (useWall de quien la dibuja).
 */
export function PocketSolo({ app, card, ownerUserId, ownerHandle, ownerPremium, w, startBoard }: {
  app: SoloApp; card: ProfileCardData; ownerUserId: string; ownerHandle: string; ownerPremium: boolean;
  w?: WallState; startBoard?: string;
}) {
  const wl = resolveWallLook(card);
  const wallInk = readableOn(wl.color, wl.bg);
  const { layout, os, look } = useOsLook(card, ownerPremium, isLightHex(wl.bg), wallInk, wl.bg);
  const friends = useFriends(app === "friends" ? cleanBestFriends(card.bestFriends, ownerUserId) : []);
  const appInk = os ? frameInkOf(layout as OsLayout, os) : look.ink ?? wallInk;
  const content = app === "wall" ? (w && (
    <div className="pk-wallbody">
      <WallBody w={w} ink={appInk} accent={look.accent} wallBg={wl.bg} ownerHandle={ownerHandle}
        loginHref={`/login?next=${typeof location !== "undefined" ? encodeURIComponent(location.pathname + "?muro=1") : "/"}`} />
    </div>
  )) : app === "friends"
    ? <FriendsApp look={look} owner={false} friends={friends} ownerUserId={ownerUserId} onSave={() => {}} />
    : app === "shelf" ? <ShelfApp shelf={cleanShelf(card.shelf)} owner={false} />
    : <MyBoardApp ownerUserId={ownerUserId} ownerHandle={ownerHandle} own={false} startBoard={startBoard} solo />;
  if (os) {
    const L = layout as OsLayout;
    const Frame = FRAMES[L];
    return (
      <div className={`${phoneClass(look)} pk-os pk-os--${L} pk-solo`} style={lookVars(look)} role="group" aria-label={`${SOLO_TITLE[app]} de @${ownerHandle}`}>
        <Frame r={os} title={SOLO_TITLE[app]} own={false} handle={ownerHandle} onClose={() => {}} onFlip={() => {}} solo>{content}</Frame>
      </div>
    );
  }
  // Dock: su fondo; «la card» (el fondo de la card que el dorso dibuja debajo) es aquí el color de la card.
  const wall = wallCss(look) === "transparent" ? (wl.bgImage ? `url("${wl.bgImage}") center / cover, ${wl.bg}` : wl.bg) : wallCss(look);
  return (
    <div className={`${phoneClass(look)} pk-phone--back pk-solo pk-solo--dock`} style={{ ...lookVars(look), ["--pk-wall" as string]: wall }} role="group" aria-label={`${SOLO_TITLE[app]} de @${ownerHandle}`}>
      <div className="pk-wallpaper" aria-hidden="true" />
      <div className="pk-screen">
        {app === "friends" ? content : (
          <div className="pk-appview">
            <AppBar title={SOLO_TITLE[app]} icon={app === "board" ? "board" : app === "shelf" ? "shelf" : "wall"} app={app} look={look} />
            {content}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Mejores amigos ───────────────────────────────────────────────────────────────────────────────────────────────
export function useFriends(ids: string[]) {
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
