"use client";
/**
 * Widgets (2026-12-01, pedido del usuario): the things that live in the room — the music player (WMP / iPod / Cassette)
 * and the room pets — out of Estudio Pro, in their own menu next to Explorar · Feed. Everyone can open it and see them;
 * only Pro / Founder can turn them on.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@/styles/room-apps.css";
import { AppInside } from "@/components/roomapps/RoomApps";
import { PocketMp3Solo } from "@/components/pocket/PocketOS";
import { Icon } from "@/components/pocket/pocketUi";
import { isRoomApp, type RoomApp, type RoomAppId } from "@/lib/roomApps";
import { useDragWindow } from "@/lib/useDragWindow";
import { useMyPro, saveMyProPrefs, limitsOf, roomPetsOf, type ProPrefs } from "@/lib/pro";
import type { ProfileCardData, ProPlayer } from "@/types";
import { PETS, MAX_ROOM_PETS } from "@/lib/pets";
import { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PlayerSection } from "./ProPanel";
import { Tile } from "./Maker";
import { MlSwitch } from "@/ui/os/MlSwitch";
import { useViewerId } from "@/lib/viewer";
import { openPaywall, type PaywallReason } from "./Paywall";
import { loadNoteBoard, setNoteShown, noteBoardChanged, type NoteBoard } from "@/lib/noteIt";

/** Note it en Widgets: el interruptor (gratis para todas desde el 2026-12-22). */
function NoteItSection() {
  const me = useViewerId();
  const [b, setB] = useState<NoteBoard | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (me) loadNoteBoard(me).then(setB, () => setB(null)); }, [me]);
  if (!me || b === undefined) return null;
  if (b === null) return null;
  const flip = async (on: boolean) => {
    if (on && b.locked) { openPaywall("notes"); return; }
    setErr(null); setB({ ...b, shown: on });
    const r = await setNoteShown(on);
    if (r === "locked") { setB({ ...b, shown: false, locked: true }); openPaywall("notes"); return; }
    if (r) { setB(b); setErr("No se pudo guardar. Prueba de nuevo."); return; }
    loadNoteBoard(me).then(x => { if (x) setB(x); });
    noteBoardChanged();
  };
  // Gratis para todas desde el 2026-12-22 (la base ya no bloquea: _note_it_locked = false).
  const note = "Notitas y dibujos que te dejan en tu pocket (el dorso de tu card).";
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

/** La galería: cada widget con su vista previa real (el mismo componente que va a la sala, achicado y quieto). */
type Item = RoomAppId | "player" | "pets";
const ITEMS: { id: Item; name: string; desc: string; room?: true }[] = [
  { id: "wall", name: "Muro", desc: "Tus posts. Quien visita lee, da like y te escribe ahí mismo.", room: true },
  { id: "board", name: "MyBoard", desc: "Tus boards de imágenes, con su visor.", room: true },
  { id: "friends", name: "Amigos", desc: "Tus mejores amigos: un toque lleva a su perfil.", room: true },
  { id: "shelf", name: "Intereses", desc: "Tus juegos, películas, series, anime y libros favoritos.", room: true },
  { id: "player", name: "Reproductor", desc: "iPod, WMP o Cassette con tus canciones." },
  { id: "notes", name: "Note it", desc: "La pila de notitas que te dejan.", room: true },
  { id: "pets", name: "Mascotas", desc: "Caminan por tu sala y van a donde tocas." },
];
/** The size each preview is drawn at before it is scaled into its card (the apps reflow to it). */
const PREVIEW: Record<RoomAppId, [number, number]> = { wall: [300, 400], board: [320, 360], friends: [300, 330], notes: [230, 230], shelf: [320, 360] };

/** Scales its child (drawn at w × h) to fit the stage, centered. */
function Fit({ w, h, children }: { w: number; h: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.5);
  useLayoutEffect(() => {
    const st = ref.current?.parentElement;
    if (!st) return;
    const fit = () => setK(Math.min(1, (st.clientWidth - 22) / w, (st.clientHeight - 22) / h));
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(st);
    return () => ro?.disconnect();
  }, [w, h]);
  return <div ref={ref} className="wg-fit" aria-hidden="true" style={{ width: w, height: h, transform: `translate(-50%,-50%) scale(${k})` }}>{children}</div>;
}
/** The room's MP3 = the dorso's (same models), drawn small. */
function PlayerPreview({ player, owner, card }: { player: ProPlayer; owner: string; card?: ProfileCardData }) {
  return (
    <Fit w={380} h={600}>
      <div style={{ width: 380, height: 600 }}><PocketMp3Solo card={{ ...(card ?? ({} as ProfileCardData)), proPlayer: player }} ownerHandle={owner} ownerPremium /></div>
    </Fit>
  );
}
function PetsPreview({ ids }: { ids: string[] }) {
  const list = (ids.length ? ids : PETS.slice(0, 3).map(p => p.id)).map(id => PETS.find(p => p.id === id)).filter((p): p is (typeof PETS)[number] => !!p);
  return (
    <div className="wg-pets" aria-hidden="true">
      {list.map(pet => (
        <span key={pet.id} className="wg-pet" style={{ background: `url(${pet.sheet}) 0 ${-pet.anims.idle.row * 64}px / ${pet.cols * 64}px auto no-repeat` }} />
      ))}
    </div>
  );
}

export default function WidgetsPanel({ mode, top, right, bottom, onClose, player, onPlayer, onUploadSong, roomApps, onPlace, onRoomApps, card, ownerUserId, ownerHandle }: {
  mode: "dock" | "screen"; top?: number; right?: number; bottom?: number; onClose?: () => void;
  player?: ProPlayer; onPlayer?: (next: ProPlayer | undefined) => void; onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
  /** Widgets en la sala (solo compu): las apps puestas, ponerlas (donde se soltó, o al lado de la card) y cambiarlas. */
  roomApps?: RoomApp[]; onPlace?: (id: RoomAppId, at?: { x: number; y: number }) => void; onRoomApps?: (next: RoomApp[]) => void;
  /** For the real previews: my card and who I am. */
  card?: ProfileCardData; ownerUserId?: string; ownerHandle?: string;
}) {
  const pro = useMyPro();
  const me = useViewerId();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
  const dock = mode === "dock";
  const roomOk = dock && !!onPlace;
  const [sel, setSel] = useState<Item>(roomOk ? "wall" : "player");
  const [ghost, setGhost] = useState<{ id: Item; x: number; y: number; out: boolean; node: Node } | null>(null);
  const timer = useRef<number | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (pro) setPrefs(pro.prefs); }, [pro]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const change = (next: ProPrefs) => {
    setPrefs(next); setSaved("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => { setSaved((await saveMyProPrefs(next)) ? "done" : "error"); }, 500);
  };
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top: top ?? 14, right: right ?? 14, bottom: bottom ?? 14, width: `min(${WIDGETS_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom: bottom ?? 0, zIndex: 2147481050 };
  if (pro === undefined) return null;
  const locked = !pro;
  const lim = limitsOf(pro?.tier ?? "pro");
  const pets = roomPetsOf(prefs);
  const pl: ProPlayer = player ?? { on: false, skin: "wmp", tracks: [] };
  const items = ITEMS.filter(i => roomOk || !i.room || i.id === "notes");
  const placed = (id: Item) => isRoomApp(id) && !!roomApps?.some(a => a.id === id);
  const isOn = (id: Item) => (isRoomApp(id) ? placed(id) : id === "pets" ? !prefs.petsOff && pets.length > 0 : pl.on);
  const petsOn = () => { if (locked) { openPaywall("pets"); return; } change({ ...prefs, petsOff: undefined, roomPet: undefined, roomPets: pets.length ? pets : [PETS[0].id] }); };
  const reasonOf = (id: Item): PaywallReason => (id === "player" ? "music" : id === "pets" ? "pets" : "roomWidgets");
  const place = (id: Item, at?: { x: number; y: number }) => {
    // Note it is free (2026-12-22): without room widgets (free account) the + turns it on in the dorso and shows its switch.
    if (id === "notes" && (locked || !roomOk)) {
      if (me) loadNoteBoard(me).then(b => (b && !b.shown ? setNoteShown(true).then(() => noteBoardChanged()) : undefined), () => {}).finally(() => pick("notes"));
      else pick("notes");
      return;
    }
    if (locked) { openPaywall(reasonOf(id)); return; }
    if (id === "pets") { petsOn(); return; }
    if (id === "player") { onPlayer?.({ ...pl, on: true }); return; }
    if (!roomOk) return;
    onPlace?.(id, at);
    // Note it in the room is the same Note it: placing it turns it on when it was off.
    if (id === "notes" && me) loadNoteBoard(me).then(b => { if (b && !b.shown && !b.locked) return setNoteShown(true).then(() => noteBoardChanged()); }, () => {});
  };
  const remove = (id: Item) => {
    if (isRoomApp(id)) onRoomApps?.((roomApps ?? []).filter(a => a.id !== id));
    else if (id === "player") onPlayer?.({ ...pl, on: false });
    else change({ ...prefs, petsOff: true });
  };
  const pick = (id: Item) => { setSel(id); window.setTimeout(() => detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30); };

  /** Drag a card's preview to the room (computer): a still copy of it follows the pointer; dropped outside the panel,
   * the widget goes there. */
  const stageDown = (id: Item, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const canDrag = roomOk && id !== "pets";
    const sx = e.clientX, sy = e.clientY;
    const node = e.currentTarget.cloneNode(true);
    let moving = false;
    const outside = (x: number, y: number) => { const r = panelRef.current?.getBoundingClientRect(); return !r || x < r.left || x > r.right || y < r.top || y > r.bottom; };
    const move = (ev: PointerEvent) => {
      if (!canDrag) return;
      if (!moving && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      moving = true;
      setGhost({ id, x: ev.clientX, y: ev.clientY, out: outside(ev.clientX, ev.clientY), node });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      setGhost(null);
      if (!moving) { pick(id); return; }
      if (outside(ev.clientX, ev.clientY)) place(id, id === "player" ? undefined : { x: ev.clientX, y: ev.clientY });
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const preview = (id: Item) => {
    if (id === "player") return <PlayerPreview player={{ ...pl, compact: false }} owner={ownerHandle ?? ""} card={card} />;
    if (id === "pets") return <PetsPreview ids={pets} />;
    if (!card || !ownerUserId) return null;
    const [w, h] = PREVIEW[id];
    const app = (roomApps ?? []).find(a => a.id === id) ?? { id, x: 0, y: 0, w, h };
    return (
      <Fit w={w} h={h}>
        <div className={`rw__body rw__body--${id}${id === "notes" ? ` rw__body--${app.back ?? "card"}` : ""}`}>
          <AppInside app={app} card={card} ownerUserId={ownerUserId} ownerHandle={ownerHandle ?? ""} own box={{ w, h }} />
        </div>
      </Fit>
    );
  };

  /** Cada widget con su interruptor para ponerlo y sacarlo de la sala. */
  const Head = ({ title, on, note, onChange, reason }: { title: string; on: boolean; note: string; onChange?: (v: boolean) => void; reason: PaywallReason }) => (
    <div style={{ margin: "-8px -8px 6px" }}>
      <MlSwitch checked={on && !locked} disabled={!locked && !onChange} onChange={v => (locked ? openPaywall(reason) : onChange?.(v))} label={title} description={note} />
    </div>
  );
  const selItem = ITEMS.find(i => i.id === sel)!;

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
        <p className="wg-intro">
          {roomOk ? "Arrastra un widget a tu sala o tócale el +. En la sala, agrándalo desde las esquinas y tócalo para sus opciones." : dock ? "Abre tu sala en el editor para ponerlos." : "El Muro, MyBoard y Amigos se ponen en la sala desde la compu. Aquí eliges Note it, la música y las mascotas."}
        </p>
        <div className="wg-grid" role="listbox" aria-label="Widgets">
          {items.map(it => {
            const on = isOn(it.id);
            const lockedHere = locked && it.id !== "notes";
            return (
              <div key={it.id} role="option" aria-selected={sel === it.id} tabIndex={0} className={`wg-card${roomOk && it.id !== "pets" ? " wg-card--grab" : ""}`}
                aria-label={`${it.name}${on ? (isRoomApp(it.id) ? ", en tu sala" : ", activo") : ""}`}
                onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(it.id); } }}>
                <div className="wg-stage" onPointerDown={e => stageDown(it.id, e)}>{preview(it.id)}</div>
                <button type="button" className={`wg-add${on ? " wg-add--on" : ""}`} aria-label={on ? `Quitar ${it.name}` : `Agregar ${it.name}`} title={on ? "Quitar" : "Agregar"}
                  onClick={() => (on ? remove(it.id) : place(it.id))}>
                  <Icon n={on ? "check" : "plus"} s={15} w={2.8} />
                </button>
                {lockedHere ? <span className="wg-tag wg-tag--pro"><Icon n="lock" s={10} w={2.6} />Pro</span> : on && isRoomApp(it.id) ? <span className="wg-tag">En tu sala</span> : null}
                <span className="wg-meta" onClick={() => pick(it.id)}>
                  <span className="wg-name">{it.name}</span>
                  <span className="wg-desc">{it.desc}</span>
                </span>
              </div>
            );
          })}
        </div>

        <div ref={detailRef} style={{ display: "grid", gap: 14 }}>
          {isRoomApp(sel) && (sel !== "notes" || roomOk) && (
            <div className="gf-group wg-detail">
              <div className="wg-detail__head">
                <b>{selItem.name}</b>
                {!roomOk ? null : locked ? (
                  <button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={() => openPaywall("roomWidgets")}>Hazte Pro para ponerlo</button>
                ) : placed(sel) ? (
                  <button type="button" className="ml-btn ml-btn--sm" onClick={() => remove(sel)}>Quitar de la sala</button>
                ) : (
                  <button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={() => place(sel)}>Agregar a la sala</button>
                )}
              </div>
              <p>
                {sel === "board" ? "En la sala, tócalo para elegir qué board muestra." : sel === "notes" ? "En la sala, tócalo para elegir el color de la notita y el fondo." : sel === "friends" ? "Los eliges en el dorso de tu card (Amigos › Editar)." : "Las visitas lo usan como en tu dorso."}
                {" "}Se agranda desde las esquinas y los bordes, y lo fijas para que no se mueva.
              </p>
            </div>
          )}
          {sel === "notes" && <NoteItSection />}
          {sel === "player" && (
            <div className="gf-group" style={{ padding: 14 }}>
              <Head title="Reproductor en tu sala" on={pl.on} note="WMP, iPod o Cassette con tus canciones. En la sala lo agrandas desde las esquinas."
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
      </div>
      {ghost && typeof document !== "undefined" && createPortal(
        <div className={`wg-ghost${ghost.out ? " wg-ghost--out" : ""}`} style={{ left: ghost.x, top: ghost.y }}
          ref={el => { if (el && !el.firstChild) el.appendChild(ghost.node); }} />,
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
