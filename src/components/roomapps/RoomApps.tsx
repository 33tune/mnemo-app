"use client";
/**
 * Widgets en la sala (2026-12-21, v2; src/lib/roomApps.ts). Cada widget es la app REAL, no un dibujo:
 *  - Muro, MyBoard y Amigos = las mismas apps del dorso (PocketSolo) con el tema de Pocket OS de la dueña.
 *  - Note it = la misma pila y la misma ventana de notitas del dorso.
 *  - Reproductor = el MP3 del dorso (PocketMp3Solo: iPod, WMP, BlackBerry, Minimal, con el look de Pocket OS de la
 *    dueña; datos en card.proPlayer); las manijas cambian su `scale` sin deformarlo.
 *
 * Visita: usa cada widget como en el dorso (lee y escribe en el muro, abre boards, toca un amigo, deja una notita, da
 * play). Dueña en el editor: tocar selecciona (manijas en esquinas y bordes, medida en vivo, Shift = sin deformar) y
 * abre el menú (Abrir, Fijar, Al frente, Tamaño original, las opciones de cada uno, Quitar); arrastrar mueve.
 *
 * Consumo: el muro se lee una vez por visita (sin canal en vivo); boards, amigos y notitas usan las mismas lecturas con
 * caché de 3 min que el dorso. Nada se lee si el widget no está puesto.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@/styles/room-apps.css";
import { Icon } from "@/components/pocket/pocketUi";
import { PocketMp3Solo, PocketSolo } from "@/components/pocket/PocketOS";
import { MP3_SKINS, mp3SkinOf } from "@/lib/pocket";
import { NotePile, PocketNotesWindow, usePocketNotes } from "@/components/pocket/PocketNotes";
import { useWall } from "@/hooks/useWall";
import { loadMyBoardCached, type Board } from "@/lib/myBoard";
import { HANDLES, LIMITS, NOTE_BACKS, NOTE_TONES, PLAYER_SCALE, clampApp, patchApp, raiseApp, removeApp, resizeBox,
  type Box, type Handle, type NoteBack, type NoteTone, type RoomApp, type RoomAppId, type WidgetKey, insideOf, widgetLayers, widgetPaintZ } from "@/lib/roomApps";
import type { ProfileCardData, ProPlayer } from "@/types";
import { SELECTION_Z_BOOST } from "@/lib/canvasZIndex";

export const APP_LABEL: Record<RoomAppId, string> = { wall: "Muro", board: "MyBoard", friends: "Amigos", notes: "Note it", shelf: "Intereses" };
export const TONE_CSS: Record<NoteTone, string> = { yellow: "#FFE98A", pink: "#FFC9DE", blue: "#C6E4FF", green: "#CFF5C4" };
const TONE_LABEL: Record<NoteTone, string> = { yellow: "Amarillo", pink: "Rosa", blue: "Celeste", green: "Verde" };
const BACK_LABEL: Record<NoteBack, string> = { none: "Sin fondo", cork: "Corcho", card: "Tarjeta" };
/** The room's MP3: the dorso's phone screen (380 × 600, every model is laid out for it), drawn at `scale` (0.8 unset). */
const MP3_NAT = { w: 380, h: 600 };
export const MP3_SCALE = 0.8;

// ── The context menu (Mac OS X: white translucent, blue highlighted row) ───────────────────────────────────────
export interface MenuAction { label: string; onPick: () => void; danger?: boolean; on?: boolean; disabled?: boolean; raw?: boolean }
export interface MenuGroup { head?: string; items: MenuAction[] }
export function AquaMenu({ x, y, title, groups, onClose }: { x: number; y: number; title?: string; groups: MenuGroup[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
  }, [x, y, groups.length]);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
      const k = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(k + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      e.preventDefault();
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, [onClose]);
  return createPortal(
    <div ref={ref} className="ra-menu" role="menu" aria-label={title} data-mnemo-ui="" data-export-skip="" data-rw-menu="" style={{ left: pos.x, top: pos.y }}
      onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      {title && <div className="ra-menu__title">{title}</div>}
      {groups.filter(g => g.items.length).map((g, i) => (
        <React.Fragment key={i}>
          {i > 0 && <hr />}
          {g.head && <div className="ra-menu__head">{g.head}</div>}
          {g.items.map(a => (
            <button key={a.label} type="button" role={a.on === undefined ? "menuitem" : "menuitemradio"} aria-checked={a.on} disabled={a.disabled}
              className={`ra-menu__item${a.danger ? " ra-menu__item--danger" : ""}`} onClick={() => { a.onPick(); onClose(); }}>
              <span className="ra-menu__check" aria-hidden="true">{a.on ? <Icon n="check" s={12} w={2.6} /> : null}</span>
              <span className="ra-menu__label" data-no-i18n={a.raw ? "" : undefined}>{a.label}</span>
            </button>
          ))}
        </React.Fragment>
      ))}
    </div>,
    document.body,
  );
}

// ── The shell: where a widget sits, its selection, handles and drag ─────────────────────────────────────────────
interface ShellProps {
  id: string; label: string; box: Box; z: number; room: Box; scale: () => number;
  min: [number, number]; max: [number, number];
  /** The owner in the editor (selection, handles, gear, drag). */
  own: boolean; pinned?: boolean; selected: boolean;
  /** Owner, second click: the widget is used right there (no cover, no handles, scroll and type) until a click outside. */
  using?: boolean;
  /** Keep the proportion always (the player) and show only the corners. */
  ratio?: boolean;
  /** Owner: a cover over the content (the app isn't used while arranging it). The player keeps its buttons. */
  cover?: boolean;
  onSelect: () => void;
  /** A click on the widget already selected (or a double click): use it. */
  onUse?: () => void;
  /** The gear (or Enter): the widget's menu, at that screen point. */
  onMenu: (at: { x: number; y: number }) => void;
  onCommit: (b: Box) => void;
  children: (b: Box) => React.ReactNode;
}
/**
 * Moving and resizing never re-render React: while the pointer is down only `transform` changes (translate3d for the
 * place, scale for the size, one write per animation frame) and the outline is sized directly in the DOM. On release
 * the new box is saved once; the transform goes away when the saved box arrives (no jump back).
 */
function Shell(p: ShellProps) {
  const root = useRef<HTMLDivElement>(null);
  const fx = useRef<HTMLDivElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const pending = useRef<number | null>(null);
  const clear = () => {
    const r = root.current;
    if (pending.current) { clearTimeout(pending.current); pending.current = null; }
    if (!r) return;
    r.style.transform = ""; r.style.zIndex = ""; r.classList.remove("rw--move", "rw--size");
    if (fx.current) fx.current.style.transform = "";
    if (ui.current) { ui.current.style.width = ""; ui.current.style.height = ""; }
  };
  const { x, y, w, h } = p.box;
  useLayoutEffect(() => { if (pending.current) clear(); }, [x, y, w, h]); // the saved box is here: drop the preview
  useEffect(() => () => { if (pending.current) clearTimeout(pending.current); }, []);

  const press = (e: React.PointerEvent, hd?: Handle) => {
    if (e.button !== 0 || !p.own) return;
    e.stopPropagation();
    if ((e.target as Element).closest?.("button, a, input, textarea") === null || hd) e.preventDefault();
    const sx = e.clientX, sy = e.clientY, k = p.scale() || 1, b0 = p.box;
    let moved = false, last = b0, frame = 0;
    const paint = () => {
      frame = 0;
      const r = root.current;
      if (!r) return;
      r.style.transform = `translate3d(${last.x - b0.x}px, ${last.y - b0.y}px, 0)`;
      if (hd) {
        if (fx.current) fx.current.style.transform = `scale(${last.w / b0.w}, ${last.h / b0.h})`;
        if (ui.current) { ui.current.style.width = `${last.w}px`; ui.current.style.height = `${last.h}px`; }
      }
      if (badge.current) badge.current.textContent = hd ? `${last.w} × ${last.h}` : `${last.x}, ${last.y}`;
    };
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      if (p.pinned) return;
      if (!moved) {
        moved = true;
        const r = root.current;
        if (r) { r.classList.add(hd ? "rw--size" : "rw--move"); r.style.zIndex = String(SELECTION_Z_BOOST + 400); }
      }
      const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
      last = hd
        ? resizeBox(b0, hd, dx, dy, p.min, p.max, p.room, p.ratio || ev.shiftKey)
        : { ...b0, x: Math.round(Math.max(p.room.x, Math.min(p.room.x + p.room.w - b0.w, b0.x + dx))), y: Math.round(Math.max(p.room.y, Math.min(p.room.y + p.room.h - b0.h, b0.y + dy))) };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      if (frame) { cancelAnimationFrame(frame); paint(); }
      if (!moved) { if (!hd) { if (p.selected && p.onUse) p.onUse(); else p.onSelect(); } return; }
      if (last.x === b0.x && last.y === b0.y && last.w === b0.w && last.h === b0.h) { clear(); return; }
      // Keep the preview until the saved box comes back (or give up after a moment: e.g. the paywall said no).
      pending.current = window.setTimeout(clear, 900);
      p.onCommit(last);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
  const gearAt = () => {
    const r = ui.current?.querySelector(".rw__gear")?.getBoundingClientRect() ?? root.current?.getBoundingClientRect();
    return r ? { x: r.right - 4, y: r.bottom + 6 } : { x: 0, y: 0 };
  };
  const keys = (e: React.KeyboardEvent) => {
    if (!p.own || e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ContextMenu") {
      e.preventDefault(); e.stopPropagation();
      p.onSelect();
      const r = e.currentTarget.getBoundingClientRect();
      p.onMenu({ x: r.left + 16, y: r.top + 16 });
      return;
    }
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!d || p.pinned) return;
    e.preventDefault(); e.stopPropagation();
    const n = e.shiftKey ? 10 : 1;
    p.onCommit({ ...p.box, x: p.box.x + d[0] * n, y: p.box.y + d[1] * n });
  };
  const handles = p.ratio ? HANDLES.filter(hh => hh.length === 2) : HANDLES;
  const use = p.own && p.using;
  return (
    <div ref={root} data-room-el="" data-rw-id={p.id} className={`rw${p.selected ? " rw--sel" : ""}${p.own ? " rw--own" : ""}${p.pinned ? " rw--pin" : ""}${use ? " rw--use" : ""}`}
      style={{ left: x, top: y, width: w, height: h, zIndex: p.selected && !use ? SELECTION_Z_BOOST + 300 : p.z }}
      onPointerDown={p.own && !p.cover && !use ? e => press(e) : e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}
      onDoubleClick={p.own && !use && p.onUse ? e => { e.stopPropagation(); p.onUse!(); } : undefined}
      onWheel={e => e.stopPropagation()} onKeyDown={keys}
      tabIndex={p.own ? 0 : undefined} role={p.own ? "button" : undefined} aria-haspopup={p.own ? "menu" : undefined}
      aria-label={p.own ? `${p.label}: opciones` : undefined}>
      <div ref={fx} className="rw__fx">{p.children(p.box)}</div>
      {p.own && p.cover && !use && <div className={`rw__cover rw__cover--${p.id}`} onPointerDown={e => press(e)} aria-hidden="true" />}
      {use && <span className="rw__usetag" aria-hidden="true">Usando · clic afuera para terminar</span>}
      {p.own && !use && (
        <div ref={ui} className="rw__ui">
          {p.selected && (
            <>
              <span className="rw__frame" aria-hidden="true" />
              {!p.pinned && handles.map(hh => <span key={hh} className={`rw__h rw__h--${hh}`} onPointerDown={e => press(e, hh)} aria-hidden="true" />)}
              <button type="button" className="rw__gear" aria-label={`Opciones de ${p.label}`} title="Opciones" aria-haspopup="menu"
                onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()}
                onClick={e => { e.stopPropagation(); p.onMenu(gearAt()); }}>
                <Icon n="settings" s={15} w={2} />
              </button>
              {p.pinned && <span className="rw__pin" aria-hidden="true"><Icon n="pin" s={12} w={2.4} /></span>}
            </>
          )}
          <span ref={badge} className="rw__size" aria-hidden="true" data-no-i18n="" />
        </div>
      )}
    </div>
  );
}

// ── Each widget's inside ─────────────────────────────────────────────────────────────────────────────────────────
function WallSolo(p: { card: ProfileCardData; ownerUserId: string; ownerHandle: string }) {
  const w = useWall(p.ownerUserId, true, false);
  return <PocketSolo app="wall" w={w} card={p.card} ownerUserId={p.ownerUserId} ownerHandle={p.ownerHandle} ownerPremium />;
}
/** What a widget shows inside its box (also the Widgets gallery's previews). */
export function AppInside({ app, card, ownerUserId, ownerHandle, own, box, onOpenNotes }: {
  app: RoomApp; card: ProfileCardData; ownerUserId: string; ownerHandle: string; own: boolean; box: { w: number; h: number }; onOpenNotes?: () => void;
}) {
  if (app.id === "wall") return <WallSolo card={card} ownerUserId={ownerUserId} ownerHandle={ownerHandle} />;
  if (app.id === "notes") return <NotesInside app={app} ownerUserId={ownerUserId} own={own} box={box} onOpen={onOpenNotes} />;
  if (app.id === "board") return <BoardSolo app={app} card={card} ownerUserId={ownerUserId} ownerHandle={ownerHandle} />;
  return <PocketSolo app={app.id} card={card} ownerUserId={ownerUserId} ownerHandle={ownerHandle} ownerPremium />;
}
/** MyBoard: los álbumes (Reposts + boards, pestañas Mis Boards / Suscriptos) o, si la dueña eligió uno, ese board. */
function BoardSolo({ app, card, ownerUserId, ownerHandle }: { app: RoomApp; card: ProfileCardData; ownerUserId: string; ownerHandle: string }) {
  return <PocketSolo app="board" card={card} ownerUserId={ownerUserId} ownerHandle={ownerHandle} ownerPremium startBoard={app.board === "list" ? undefined : app.board} />;
}

export function NotesInside({ app, ownerUserId, own, box, onOpen, demo }: {
  app: Pick<RoomApp, "tone" | "back">; ownerUserId: string; own: boolean; box: { w: number; h: number }; onOpen?: () => void;
  demo?: Parameters<typeof usePocketNotes>[2];
}) {
  const n = usePocketNotes(ownerUserId, own, demo);
  const back = app.back ?? "card";
  const pad = back === "none" ? 0.14 : 0.21;
  const s = Math.round(Math.min(box.w, box.h) * (1 - pad * 2));
  const off = !n.on;
  if (off && !own) return null;
  return (
    <button type="button" className={`rw-notes rw-notes--${back}${off ? " rw-notes--off" : ""}`} onClick={onOpen} disabled={!onOpen || off}
      aria-label={off ? "Note it está apagado" : `Note it: ${n.count} notitas. Abrir`} tabIndex={own ? -1 : undefined}>
      <NotePile notes={n.board?.notes ?? []} x={Math.round((box.w - s) / 2)} y={Math.round((box.h - s) / 2 + s * 0.02)} s={s}
        count={n.count || undefined} blank={TONE_CSS[app.tone ?? "yellow"]} />
      {off && own && <span className="rw-notes__off">Note it está apagado: préndelo en Widgets</span>}
    </button>
  );
}

/** The owner's boards, for «Board que muestra» (one read, kept 3 min). */
const boardsCache = new Map<string, { at: number; list: Board[] }>();
function useOwnerBoards(owner: string, on: boolean): Board[] | undefined {
  const hit = boardsCache.get(owner);
  const [list, setList] = useState<Board[] | undefined>(hit && Date.now() - hit.at < 180_000 ? hit.list : undefined);
  useEffect(() => {
    if (!on) return;
    const c = boardsCache.get(owner);
    if (c && Date.now() - c.at < 180_000) { setList(c.list); return; }
    let live = true;
    loadMyBoardCached(owner).then(d => { const l = d?.boards ?? []; boardsCache.set(owner, { at: Date.now(), list: l }); if (live) setList(l); }, () => { if (live) setList([]); });
    return () => { live = false; };
  }, [owner, on]);
  return list;
}

/** The natural (unscaled) size of an element, kept up to date. */
export function useNaturalSize(ref: React.RefObject<HTMLElement | null>, key: string) {
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => { const w = el.offsetWidth, h = el.offsetHeight; if (w && h) setNat(n => (n && n.w === w && n.h === h ? n : { w, h })); };
    read();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(read) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [ref, key]);
  return nat;
}

// ── The layer in the room ────────────────────────────────────────────────────────────────────────────────────────
export function RoomAppsLayer({ apps, card, ownerUserId, ownerHandle, own, room, scale, onChange, onOpen, player, onPlayer, onFront, onUsing }: {
  apps: RoomApp[]; card: ProfileCardData; ownerUserId: string; ownerHandle: string;
  /** Capas: «Traer al frente» among the room's images too (CanvasBoard owns the stacking of everything). */
  onFront?: (key: WidgetKey) => void;
  /** A widget is being used (second click): the canvas lets clicks through its images meanwhile. */
  onUsing?: (on: boolean) => void;
  /** The owner in the editor: select, move, resize and the menu. */
  own: boolean; room: Box;
  /** Screen px per room px (the room can be drawn smaller than 1:1). */
  scale: () => number;
  onChange?: (next: RoomApp[]) => void;
  /** Open an app on the back of the card (the big version). */
  onOpen: (id: "wall" | "board" | "friends" | "shelf" | "mp3") => void;
  /** The room's player (null = not shown) and how to save it. */
  player: ProPlayer | null; onPlayer?: (next: ProPlayer) => void;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [using, setUsing] = useState<string | null>(null);
  useEffect(() => { onUsing?.(!!using); }, [using, onUsing]);
  useEffect(() => { if (!sel) setUsing(null); }, [sel]);
  // Each box paints at its Capas place (zIndex + layer × 100, like the images); default = just above the card.
  const zs = new Map(widgetLayers(apps, player, card).map(wl => [wl.key, widgetPaintZ(wl)] as const));
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const hasNotes = apps.some(a => a.id === "notes");
  const boards = useOwnerBoards(ownerUserId, own && menu?.id === "board");
  // A click anywhere else lets the selection go.
  useEffect(() => {
    if (!sel) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest?.(`[data-rw-id="${sel}"], [data-rw-menu]`)) return;
      setSel(null);
    };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, [sel]);
  const select = (id: string) => { setSel(id); setUsing(null); setMenu(null); };
  const useIt = (id: string) => { setSel(id); setUsing(id); setMenu(null); };
  const openMenu = (id: string, at: { x: number; y: number }) => { setSel(id); setMenu({ id, ...at }); };
  const set = (id: RoomAppId, patch: Partial<Omit<RoomApp, "id">>) => onChange?.(patchApp(apps, id, patch, room));

  // The player's box: the MP3's natural size × scale.
  const nat = MP3_NAT;
  const ps = player?.scale ?? MP3_SCALE;
  const px = player?.x ?? card.x + card.w + 40, py = player?.y ?? card.y;
  const pBox: Box = { x: px, y: py, w: Math.round(nat.w * ps), h: Math.round(nat.h * ps) };

  const m = menu;
  const mApp = m && apps.find(a => a.id === m.id);
  const groups = (): { title: string; groups: MenuGroup[] } | null => {
    if (!m) return null;
    if (m.id === "player") {
      if (!player || !onPlayer) return null;
      return {
        title: "Reproductor",
        groups: [
          { items: [{ label: "Canciones y estilo", onPick: () => onOpen("mp3") }] },
          { head: "Modelo (el mismo del dorso)", items: MP3_SKINS.map(k => ({ label: k.label, raw: true, on: mp3SkinOf(player.skin) === k.id, onPick: () => onPlayer({ ...player, skin: k.id }) })) },
          { items: [{ label: "Usar aquí (o doble clic)", onPick: () => useIt("player") }, { label: "Traer al frente", onPick: () => onFront?.("player") }] },
          { items: [{ label: "Tamaño original", disabled: ps === MP3_SCALE, onPick: () => { const n = { ...player }; delete n.scale; onPlayer(n); } }] },
          { items: [{ label: "Quitar de la sala", danger: true, onPick: () => { onPlayer({ ...player, on: false }); setSel(null); } }] },
        ],
      };
    }
    if (!mApp) return null;
    const id = mApp.id;
    const arrange: MenuGroup = { items: [
      { label: mApp.pin ? "Soltar" : "Fijar en su lugar", onPick: () => set(id, { pin: !mApp.pin }) },
      { label: "Usar aquí (o doble clic)", onPick: () => useIt(id) },
      { label: "Traer al frente", onPick: () => (onFront ? onFront(id) : onChange?.(raiseApp(apps, id))) },
      { label: "Tamaño original", disabled: mApp.w === LIMITS[id].def[0] && mApp.h === LIMITS[id].def[1], onPick: () => set(id, { w: LIMITS[id].def[0], h: LIMITS[id].def[1] }) },
    ] };
    const extra: MenuGroup[] = id === "board" ? [{
      head: "Qué muestra",
      items: boards === undefined ? [{ label: "Cargando…", disabled: true, onPick: () => {} }]
        : [{ label: "Todos los álbumes", on: !mApp.board || mApp.board === "list", onPick: () => set(id, { board: undefined }) },
          ...boards.map(b => ({ label: b.name, raw: true, on: mApp.board === b.id, onPick: () => set(id, { board: b.id }) }))],
    }] : id === "notes" ? [
      { head: "Color de la notita", items: NOTE_TONES.map(t => ({ label: TONE_LABEL[t], on: (mApp.tone ?? "yellow") === t, onPick: () => set(id, { tone: t === "yellow" ? undefined : t }) })) },
      { head: "Fondo", items: NOTE_BACKS.map(k => ({ label: BACK_LABEL[k], on: (mApp.back ?? "card") === k, onPick: () => set(id, { back: k === "card" ? undefined : k }) })) },
    ] : [];
    const openItem: MenuAction = id === "notes"
      ? { label: "Abrir Note it", onPick: () => setNotesOpen(true) }
      : { label: id === "friends" ? "Abrir y editar amigos" : id === "board" ? "Abrir MyBoard" : id === "shelf" ? "Abrir y editar intereses" : "Abrir el muro", onPick: () => onOpen(id) };
    return {
      title: APP_LABEL[id],
      groups: [{ items: [openItem] }, ...extra, arrange, { items: [{ label: "Quitar de la sala", danger: true, onPick: () => { onChange?.(removeApp(apps, id)); setSel(null); } }] }],
    };
  };
  const g = groups();

  return (
    <>
      {apps.map(a => {
        const lim = LIMITS[a.id];
        const box = clampApp(a, room);
        return (
          <Shell key={a.id} id={a.id} label={APP_LABEL[a.id]} box={box} z={zs.get(a.id) ?? 1} room={room} scale={scale} min={lim.min} max={lim.max}
            own={own} pinned={a.pin} selected={sel === a.id} using={using === a.id} cover
            onSelect={() => select(a.id)} onUse={() => useIt(a.id)} onMenu={at => openMenu(a.id, at)} onCommit={b => onChange?.(patchApp(apps, a.id, b, room))}>
            {b => {
              const io = insideOf(a.id, b.w, b.h);
              return (
                <div className="rw__zoom" style={{ width: io.w, height: io.h, transform: io.k < 1 ? `scale(${io.k})` : undefined }}>
                  <div className={`rw__body rw__body--${a.id}${a.id === "notes" ? ` rw__body--${a.back ?? "card"}` : ""}`}>
                    <AppInside app={a} card={card} ownerUserId={ownerUserId} ownerHandle={ownerHandle} own={own} box={{ w: io.w, h: io.h }} onOpenNotes={() => setNotesOpen(true)} />
                  </div>
                </div>
              );
            }}
          </Shell>
        );
      })}
      {player && (
        <Shell id="player" label="Reproductor" box={pBox} z={zs.get("player") ?? 1} room={room} scale={scale}
          min={[Math.round(nat.w * PLAYER_SCALE[0]), Math.round(nat.h * PLAYER_SCALE[0])]}
          max={[Math.round(nat.w * PLAYER_SCALE[1]), Math.round(nat.h * PLAYER_SCALE[1])]}
          own={own && !!onPlayer} selected={sel === "player"} using={using === "player"} ratio cover
          onSelect={() => select("player")} onUse={() => useIt("player")} onMenu={at => openMenu("player", at)}
          onCommit={b => {
            if (!onPlayer) return;
            const s = Math.round((b.w / nat.w) * 100) / 100;
            const n: ProPlayer = { ...player, x: b.x, y: b.y, scale: s };
            if (s === MP3_SCALE) delete n.scale;
            onPlayer(n);
          }}>
          {() => (
            <div className="rw__player rw__mp3" style={{ width: nat.w, height: nat.h, transform: `scale(${ps})` }}>
              <PocketMp3Solo card={card} ownerHandle={ownerHandle} ownerPremium />
            </div>
          )}
        </Shell>
      )}
      {g && m && <AquaMenu x={m.x} y={m.y} title={g.title} groups={g.groups} onClose={() => setMenu(null)} />}
      {notesOpen && hasNotes && <NotesWindow ownerUserId={ownerUserId} ownerHandle={ownerHandle} own={own} onClose={() => setNotesOpen(false)} />}
    </>
  );
}
function NotesWindow({ ownerUserId, ownerHandle, own, onClose }: { ownerUserId: string; ownerHandle: string; own: boolean; onClose: () => void }) {
  const notes = usePocketNotes(ownerUserId, own);
  if (typeof document === "undefined") return null;
  return createPortal(<PocketNotesWindow notes={notes} owner={ownerUserId} ownerHandle={ownerHandle} isOwner={own} onClose={onClose} />, document.body);
}
