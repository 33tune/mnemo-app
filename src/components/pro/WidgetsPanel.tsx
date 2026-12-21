"use client";
/**
 * Widgets (2026-12-01, pedido del usuario): the things that live in the room — the music player (WMP / iPod / Cassette)
 * and the room pets — out of Estudio Pro, in their own menu next to Explorar · Feed. Everyone can open it and see them;
 * only Pro / Founder can turn them on.
 */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TileFace } from "@/components/roomapps/RoomApps";
import { Icon, type IconName } from "@/components/pocket/pocketUi";
import { isRoomApp, type RoomApp, type RoomAppId, type TileSize } from "@/lib/roomApps";
import { useDragWindow } from "@/lib/useDragWindow";
import { useMyPro, saveMyProPrefs, limitsOf, roomPetsOf, type ProPrefs } from "@/lib/pro";
import type { ProPlayer } from "@/types";
import { PETS, MAX_ROOM_PETS } from "@/lib/pets";
import { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PlayerSection } from "./ProPanel";
import { Tile } from "./Maker";
import { MlSwitch } from "@/ui/os/MlSwitch";
import { useViewerId } from "@/lib/viewer";
import { openPaywall, type PaywallReason } from "./Paywall";
import { loadNoteBoard, setNoteShown, noteBoardChanged, trialDaysLeft, type NoteBoard } from "@/lib/noteIt";

/** Note it en Widgets: el interruptor (gratis con prueba de 3 días, Pro siempre). */
function NoteItSection() {
  const me = useViewerId();
  const [b, setB] = useState<NoteBoard | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (me) loadNoteBoard(me).then(setB, () => setB(null)); }, [me]);
  if (!me || b === undefined) return null;
  if (b === null) return null;
  const days = trialDaysLeft(b.trialEnd);
  const flip = async (on: boolean) => {
    if (on && b.locked) { openPaywall("notes"); return; }
    setErr(null); setB({ ...b, shown: on });
    const r = await setNoteShown(on);
    if (r === "locked") { setB({ ...b, shown: false, locked: true }); openPaywall("notes"); return; }
    if (r) { setB(b); setErr("No se pudo guardar. Prueba de nuevo."); return; }
    loadNoteBoard(me).then(x => { if (x) setB(x); });
    noteBoardChanged();
  };
  const note = b.locked
    ? "Terminó tu prueba de 3 días: Note it es de Pro."
    : b.pro ? "Notitas y dibujos que te dejan en tu pocket (el dorso de tu card)."
      : days ? (days === 1 ? "Prueba gratis: te queda 1 día." : `Prueba gratis: te quedan ${days} días.`)
        : "Pruébalo gratis 3 días. Aparece en tu pocket (el dorso de tu card).";
  return (
    <div className="gf-group" style={{ padding: 6 }}>
      <MlSwitch checked={!!b.shown && !b.locked} onChange={v => void flip(v)} label="Note it" description={note} />
      {b.locked && (
        <div style={{ padding: "4px 8px 8px" }}>
          <button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={() => openPaywall("notes")}>Hazte Pro</button>
        </div>
      )}
      {err && <p role="status" style={{ margin: "0 8px 8px", font: `600 12.5px ${font}`, color: "var(--ml-red-ink)" }}>{err}</p>}
    </div>
  );
}

export const WIDGETS_PANEL_ID = "mnemo-widgets";
export const WIDGETS_DOCK_W = 440;
const font = "var(--gf-font)";

/** Cuentas gratis: el widget se ve, pero tocarlo abre el paywall de Pro. */
function Locked({ children, locked, reason }: { children: React.ReactNode; locked: boolean; reason: PaywallReason }) {
  if (!locked) return <>{children}</>;
  return (
    <div style={{ position: "relative" }}>
      <div aria-hidden style={{ opacity: .55, pointerEvents: "none", filter: "grayscale(.3)" }}>{children}</div>
      <button type="button" onClick={() => openPaywall(reason)} aria-label="Hazte Pro para activarlo"
        style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", border: "none", background: "none", cursor: "pointer", padding: 0 }}>
        <span className="ml-btn ml-btn--primary ml-btn--sm" style={{ boxShadow: "0 6px 18px rgba(0,0,0,.25)" }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          Hazte Pro para activarlo
        </span>
      </button>
    </div>
  );
}

/** Las celdas de la grilla: las apps de la sala, las mascotas y el reproductor clásico. */
type Cell = RoomAppId | "pets" | "player";
const CELLS: { id: Cell; size: TileSize; label: string }[] = [
  { id: "wall", size: "w", label: "Muro" }, { id: "board", size: "m", label: "MyBoard" }, { id: "friends", size: "m", label: "Amigos" },
  { id: "mp3", size: "m", label: "MP3" }, { id: "notes", size: "s", label: "Note it" }, { id: "pets", size: "s", label: "Mascotas" },
  { id: "player", size: "s", label: "Clásico" },
];
const CELL_ICON: Record<Cell, IconName> = { wall: "wall", board: "board", friends: "friends", mp3: "mp3", notes: "notes", pets: "heart", player: "play" };
const SIZE_NAME: Record<TileSize, string> = { s: "Chico", m: "Mediano", w: "Ancho" };

export default function WidgetsPanel({ mode, top, right, bottom, onClose, player, onPlayer, onUploadSong, roomApps, onPlace, onRoomApps }: {
  mode: "dock" | "screen"; top?: number; right?: number; bottom?: number; onClose?: () => void;
  player?: ProPlayer; onPlayer?: (next: ProPlayer | undefined) => void; onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
  /** Widgets en la sala (solo compu): las apps puestas, ponerlas (donde se soltó, o al lado de la card) y cambiarlas. */
  roomApps?: RoomApp[]; onPlace?: (id: RoomAppId, at?: { x: number; y: number }) => void; onRoomApps?: (next: RoomApp[]) => void;
}) {
  const pro = useMyPro();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [sel, setSel] = useState<Cell>("wall");
  const [ghost, setGhost] = useState<{ id: Cell; x: number; y: number; out: boolean } | null>(null);
  const timer = useRef<number | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  useEffect(() => { if (pro) setPrefs(pro.prefs); }, [pro]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const change = (next: ProPrefs) => {
    setPrefs(next); setSaved("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => { setSaved((await saveMyProPrefs(next)) ? "done" : "error"); }, 500);
  };
  const dock = mode === "dock";
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top: top ?? 14, right: right ?? 14, bottom: bottom ?? 14, width: `min(${WIDGETS_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom: bottom ?? 0, zIndex: 2147481050 };
  if (pro === undefined) return null;
  const locked = !pro;
  const lim = limitsOf(pro?.tier ?? "pro");
  const pets = roomPetsOf(prefs);
  const pl: ProPlayer = player ?? { on: false, skin: "wmp", tracks: [] };
  const roomOk = dock && !!onPlace;
  const placed = (id: Cell) => isRoomApp(id) && !!roomApps?.some(a => a.id === id);
  const isOn = (id: Cell) => (isRoomApp(id) ? placed(id) : id === "pets" ? !prefs.petsOff && pets.length > 0 : pl.on);
  const petsOn = () => { if (locked) { openPaywall("pets"); return; } change({ ...prefs, petsOff: undefined, roomPet: undefined, roomPets: pets.length ? pets : [PETS[0].id] }); };
  const place = (id: Cell, at?: { x: number; y: number }) => {
    if (id === "pets") { petsOn(); return; }
    if (id === "player") { if (locked) openPaywall("music"); else onPlayer?.({ ...pl, on: true }); return; }
    if (locked) { openPaywall("roomWidgets"); return; }
    onPlace?.(id, at);
  };

  /** Arrastrar una celda a la sala (compu): un fantasma sigue al puntero; soltado fuera del menú, se pone ahí. */
  const cellDown = (id: Cell, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const sx = e.clientX, sy = e.clientY;
    let moving = false;
    const outside = (x: number, y: number) => { const r = panelRef.current?.getBoundingClientRect(); return !r || x < r.left || x > r.right || y < r.top || y > r.bottom; };
    const move = (ev: PointerEvent) => {
      if (!roomOk || id === "player") return;
      if (!moving && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      moving = true;
      setGhost({ id, x: ev.clientX, y: ev.clientY, out: outside(ev.clientX, ev.clientY) });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      setGhost(null);
      if (!moving) { setSel(id); return; }
      if (outside(ev.clientX, ev.clientY)) place(id, { x: ev.clientX, y: ev.clientY });
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  /** Cada widget con su interruptor para ponerlo y sacarlo de la sala. */
  const Head = ({ title, on, note, onChange, reason }: { title: string; on: boolean; note: string; onChange?: (v: boolean) => void; reason: PaywallReason }) => (
    <div style={{ margin: "-8px -8px 6px" }}>
      <MlSwitch checked={on && !locked} disabled={!locked && !onChange} onChange={v => (locked ? openPaywall(reason) : onChange?.(v))} label={title} description={note} />
    </div>
  );
  const cur = isRoomApp(sel) ? roomApps?.find(a => a.id === sel) : undefined;
  const setSize = (s: TileSize) => { if (cur && onRoomApps) onRoomApps((roomApps ?? []).map(a => (a.id === cur.id ? { ...a, size: s } : a))); };
  const ghostCell = ghost && CELLS.find(c => c.id === ghost.id);

  return (
    <section ref={el => { panelRef.current = el; (drag.ref as React.MutableRefObject<HTMLElement | null>).current = el; }} id={WIDGETS_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Widgets" className="gf-win ml-glasswin"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className={dock ? "gf-head" : "gf-head gf-head--phone"} {...drag.headProps}>
        <h2 className="gf-title">Widgets</h2>
        <span style={{ font: `500 12px ${font}`, color: "var(--gf-ink3)" }} aria-live="polite">{saved === "saving" ? "Guardando…" : saved === "done" ? "Guardado" : saved === "error" ? "No se pudo guardar" : ""}</span>
        {onClose && <button type="button" className="ml-btn ml-btn--primary ml-pro__done" onClick={onClose} aria-label="Cerrar Widgets" title="Cerrar">Listo</button>}
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: `14px ${dock ? 16 : 12}px 28px`, overscrollBehavior: "contain", display: "grid", gap: 14, alignContent: "start" }}>
        <p style={{ margin: "0 2px", font: `500 12.5px/1.45 ${font}`, color: "var(--gf-ink2)" }}>
          {roomOk ? "Arrastra un widget a tu sala, o tócalo para ver sus opciones." : dock ? "Abre tu sala en el editor para ponerlos." : "Los widgets de la sala se ponen desde la compu. Aquí eliges Note it, la música y las mascotas."}
        </p>
        <div className="ra-grid" role="listbox" aria-label="Widgets" style={{ ["--ra-u" as string]: dock ? "84px" : "calc((100vw - 54px) / 4)" }}>
          {CELLS.map(c => (
            <button key={c.id} type="button" role="option" aria-selected={sel === c.id} aria-pressed={sel === c.id} className={`ra-cell ra-cell--${c.size}`}
              aria-label={`${c.label}${isOn(c.id) ? (isRoomApp(c.id) ? ", en tu sala" : ", activo") : ""}`}
              onPointerDown={e => cellDown(c.id, e)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(c.id); } }}>
              <TileFace id={c.id} size={c.size} label={c.label} preview>
                <span className="ra-mini"><Icon n={CELL_ICON[c.id]} s={c.size === "s" ? 28 : 40} w={1.9} /></span>
              </TileFace>
              {locked && c.id !== "notes" ? <span className="ra-cell__state ra-cell__state--lock" aria-hidden="true"><Icon n="lock" s={11} w={2.4} /></span>
                : isOn(c.id) && <span className="ra-cell__state" aria-hidden="true">{c.size === "s" ? <Icon n="check" s={11} w={2.8} /> : isRoomApp(c.id) ? "En tu sala" : "Activo"}</span>}
            </button>
          ))}
        </div>

        {isRoomApp(sel) && (
          <div className="gf-group ra-detail">
            <b style={{ font: `700 15px ${font}`, color: "var(--gf-ink)" }}>{`${CELLS.find(c => c.id === sel)?.label ?? ""} en tu sala`}</b>
            <p style={{ margin: 0, font: `500 12.5px/1.45 ${font}`, color: "var(--gf-ink2)" }}>
              {sel === "notes" ? "La pila de notitas, para que te dejen una sin dar vuelta tu card." : sel === "mp3" ? "Tus canciones con play y siguiente; usa la lista del reproductor (Clásico)." : "Quien la toca la abre en el dorso de tu card."}
              {" "}Tócalo en la sala para moverlo, fijarlo, cambiarle el tamaño o quitarlo.
            </p>
            {!roomOk ? null : locked ? (
              <div><button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={() => openPaywall("roomWidgets")}>Hazte Pro para ponerlo</button></div>
            ) : cur ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <span className="ra-sizes" role="group" aria-label="Tamaño">
                  {(["s", "m", "w"] as TileSize[]).map(s => <button key={s} type="button" aria-pressed={cur.size === s} onClick={() => setSize(s)}>{SIZE_NAME[s]}</button>)}
                </span>
                <button type="button" className="ml-btn ml-btn--sm" onClick={() => onRoomApps?.((roomApps ?? []).filter(a => a.id !== cur.id))}>Quitar de la sala</button>
              </div>
            ) : (
              <div><button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={() => place(sel)}>Poner en la sala</button></div>
            )}
          </div>
        )}
        {sel === "notes" && <NoteItSection />}
        {sel === "player" && (
          <div className="gf-group" style={{ padding: 14 }}>
            <Head title="Reproductor clásico" on={pl.on} note="WMP, iPod o Cassette en tu sala, con tus canciones. El MP3 usa esta misma lista."
              onChange={onPlayer ? v => onPlayer({ ...pl, on: v }) : undefined} reason="music" />
            <Locked locked={locked} reason="music">
              {onPlayer ? (
                <PlayerSection player={pl} onPlayer={onPlayer} onUploadSong={onUploadSong} maxSongs={lim.songs} songMb={lim.songMb} />
              ) : <p style={{ margin: 0, font: `500 13px ${font}`, color: "var(--gf-ink2)" }}>Ábrelo desde el editor de tu sala para cambiarlo.</p>}
            </Locked>
          </div>
        )}
        {sel === "pets" && (
          <div className="gf-group" style={{ padding: 14 }}>
            <Head title="Mascotas en tu sala" on={!prefs.petsOff && pets.length > 0} note={`Hasta ${MAX_ROOM_PETS}. Caminan por tu sala y van a donde tocas.`}
              onChange={v => change({ ...prefs, petsOff: v ? undefined : true, roomPet: undefined, roomPets: v && pets.length === 0 ? [PETS[0].id] : pets })} reason="pets" />
            <Locked locked={locked} reason="pets">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {PETS.map(pet => {
                  const on = pets.includes(pet.id);
                  const full = !on && pets.length >= MAX_ROOM_PETS;
                  return (
                    <Tile key={pet.id} on={on} label={pet.label}
                      onClick={() => { if (full || locked) return; change({ ...prefs, petsOff: undefined, roomPet: undefined, roomPets: on ? pets.filter(k => k !== pet.id) : [...pets, pet.id] }); }}>
                      <span aria-hidden style={{ width: 32, height: 32, display: "block", opacity: full ? 0.35 : 1, imageRendering: "pixelated",
                        background: `url(${pet.sheet}) 0 ${-pet.anims.idle.row * 32}px / ${pet.cols * 32}px auto no-repeat` }} />
                    </Tile>
                  );
                })}
              </div>
            </Locked>
            <p style={{ margin: "8px 0 0", font: `500 12px/1.45 ${font}`, color: "var(--gf-ink3)" }}>Las mascotas de tus posts siguen en Estudio Pro › Mascota.</p>
          </div>
        )}
      </div>
      {ghost && ghostCell && typeof document !== "undefined" && createPortal(
        <div className={`ra-ghost${ghost.out ? " ra-ghost--out" : ""}`} style={{ left: ghost.x, top: ghost.y, width: ghostCell.size === "w" ? 300 : ghostCell.size === "m" ? 150 : 76, height: ghostCell.size === "s" ? 76 : 150, borderRadius: 18 }}>
          <TileFace id={ghostCell.id} size={ghostCell.size} label={ghostCell.label}>
            <span className="ra-mini"><Icon n={CELL_ICON[ghostCell.id]} s={ghostCell.size === "s" ? 28 : 40} w={1.9} /></span>
          </TileFace>
        </div>,
        document.body,
      )}
    </section>
  );
}

/** The pill next to Explorar · Feed (computer) / a round button on a phone. */
export function WidgetsButton({ open, onToggle, compact }: { open: boolean; onToggle: () => void; compact?: boolean }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={WIDGETS_PANEL_ID} data-mnemo-ui="" data-export-skip="" className="gf-glass"
      style={{ display: "flex", alignItems: "center", gap: 8, height: compact ? 44 : 50, padding: compact ? "0 14px" : "0 18px", borderRadius: 999, border: "none", cursor: "pointer",
        font: `600 15px ${font}`, color: "var(--gf-ink)", boxShadow: open ? "0 0 0 2px var(--ml-focus, #f5f5f7), 0 8px 22px rgba(0,0,0,.25)" : undefined }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg>
      Widgets
    </button>
  );
}
