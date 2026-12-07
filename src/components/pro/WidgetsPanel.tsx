"use client";
/**
 * Widgets (v6 · 4f/4g, 2026-12-07): what lives in the room, each with its own menu.
 *  - EN TU SALA: the widgets that are on; a row opens its menu.
 *  - AGREGAR A TU SALA: Reproductor · Mascotas · Notitas · Contador · Escuchando.
 * A registry (WIDGETS) says, for each widget, its name, its line, whether it is on and its menu — adding one is adding
 * an entry. Everyone can open it and look; only Pro / Founder turn them on (the rest see a lock → /pro).
 */
import React, { useEffect, useRef, useState } from "react";
import { useDragWindow } from "@/lib/useDragWindow";
import { useMyPro, saveMyProPrefs, limitsOf, roomPetsOf, type ProPrefs } from "@/lib/pro";
import { COUNTER_STYLES, type RoomWidgets } from "@/lib/proCore";
import type { ProPlayer } from "@/types";
import { PETS, MAX_ROOM_PETS } from "@/lib/pets";
import { NavBar, BackButton, BarButton, Group, Cell, Switch, Segmented, Slider, GEL, GelIcon } from "@/components/v6/ui";
import { V6Icon, type V6IconName } from "@/components/v6/icons";
import RetroPlayer from "./RetroPlayer";
import { PLAYER_SKINS, SKIN_COLOR } from "./PlayerSkins";
import { CounterView, ListeningView, COUNTER_LABEL } from "./RoomWidgets";
import { NotePaper, NotesBoard } from "./Notitas";
import { useViewerId } from "@/lib/viewer";
import { useMe } from "@/hooks/useWall";

export const WIDGETS_PANEL_ID = "mnemo-widgets";
export const WIDGETS_DOCK_W = 440;

type WidgetId = "player" | "pets" | "notes" | "counter" | "listening";
interface Ctx {
  prefs: ProPrefs; change: (p: ProPrefs) => void; locked: boolean; pl: ProPlayer;
  setPlayer?: (p: ProPlayer | undefined) => void; onUploadSong?: (f: File) => Promise<{ src: string; title: string } | null>;
  songs: number; songMb: number; handle: string;
}
interface WidgetDef {
  id: WidgetId; name: string; sub: string; icon: V6IconName; bg: string; isNew?: boolean;
  on: (c: Ctx) => boolean; line: (c: Ctx) => string; turnOn: (c: Ctx) => void; Menu: (p: { c: Ctx }) => React.ReactElement;
}

const widgetsOf = (p: ProPrefs): RoomWidgets => p.widgets ?? {};
const setW = (c: Ctx, patch: Partial<RoomWidgets>) => c.change({ ...c.prefs, widgets: { ...widgetsOf(c.prefs), ...patch } });

const WIDGETS: WidgetDef[] = [
  { id: "player", name: "Reproductor", sub: `${PLAYER_SKINS.length} estilos`, icon: "music", bg: GEL.blue,
    on: c => c.pl.on, line: c => `${PLAYER_SKINS.find(s => s.id === c.pl.skin)?.label ?? "WMP 2003"} · ${c.pl.tracks.length === 1 ? "1 canción" : `${c.pl.tracks.length} canciones`}`,
    turnOn: c => c.setPlayer?.({ ...c.pl, on: true }), Menu: PlayerMenu },
  { id: "pets", name: "Mascotas", sub: `${PETS.length} personajes`, icon: "sparkles", bg: GEL.orange,
    on: c => roomPetsOf(c.prefs).length > 0, line: c => roomPetsOf(c.prefs).map(k => PETS.find(p => p.id === k)?.label ?? k).join(" · "),
    turnOn: () => {}, Menu: PetsMenu },
  { id: "notes", name: "Notitas", sub: "Dibujos de visitas", icon: "paint", bg: GEL.yellow, isNew: true,
    on: c => !!widgetsOf(c.prefs).notes?.on, line: c => (widgetsOf(c.prefs).notes?.who === "favorites" ? "Solo tus favoritos" : "Cuentas verificadas"),
    turnOn: c => setW(c, { notes: { who: "verified", approve: false, max: 12, ...widgetsOf(c.prefs).notes, on: true } }), Menu: NotesMenu },
  { id: "counter", name: "Contador", sub: "Visitas a la vista", icon: "eye", bg: GEL.gray, isNew: true,
    on: c => !!widgetsOf(c.prefs).counter?.on, line: c => COUNTER_LABEL[widgetsOf(c.prefs).counter?.style ?? "odometer"],
    turnOn: c => setW(c, { counter: { style: "odometer", ...widgetsOf(c.prefs).counter, on: true } }), Menu: CounterMenu },
  { id: "listening", name: "Escuchando", sub: "Qué estás oyendo", icon: "wave", bg: GEL.green, isNew: true,
    on: c => !!widgetsOf(c.prefs).listening?.on, line: c => widgetsOf(c.prefs).listening?.text || "Sin texto",
    turnOn: c => setW(c, { listening: { text: "", ...widgetsOf(c.prefs).listening, on: true } }), Menu: ListeningMenu },
];

export default function WidgetsPanel({ mode, top, right, bottom, onClose, player, onPlayer, onUploadSong }: {
  mode: "dock" | "screen"; top?: number; right?: number; bottom?: number; onClose?: () => void;
  player?: ProPlayer; onPlayer?: (next: ProPlayer | undefined) => void; onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
}) {
  const pro = useMyPro();
  const me = useMe();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [open, setOpen] = useState<WidgetId | null>(null);
  const timer = useRef<number | null>(null);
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
  const c: Ctx = { prefs, change, locked, pl: player ?? { on: false, skin: "wmp", tracks: [] }, setPlayer: onPlayer, onUploadSong, songs: lim.songs, songMb: lim.songMb, handle: me?.handle ?? "tu" };
  const def = open ? WIDGETS.find(w => w.id === open)! : null;
  const placed = WIDGETS.filter(w => !locked && w.on(c));
  const status = saved === "saving" ? "Guardando…" : saved === "done" ? "Guardado" : saved === "error" ? "No se pudo guardar" : undefined;

  const pick = (w: WidgetDef) => {
    if (locked) { window.location.href = "/pro"; return; }
    if (!w.on(c)) w.turnOn(c);
    setOpen(w.id);
  };

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={WIDGETS_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Widgets" className="v6 v6-widgets"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div {...drag.headProps}>
        <NavBar safe={!dock} title={def ? def.name : "Widgets"} sub={status}
          left={def ? <BackButton label="Widgets" onClick={() => setOpen(null)} /> : onClose ? <BackButton label="Editor" onClick={onClose} /> : undefined}
          right={onClose ? <BarButton primary onClick={() => (def ? setOpen(null) : onClose())}>Listo</BarButton> : undefined} />
      </div>
      <div className="v6-widgets__body">
        {def ? <def.Menu c={c} /> : <>
          {locked && (
            <div className="v6-widgets__pro">
              <b>Los widgets son de myLand Pro</b>
              <span>Mira cómo quedan. Para ponerlos en tu sala, hazte Pro.</span>
              <a className="v6-btn v6-gel v6-press" href="/pro">Hazte Pro</a>
            </div>
          )}
          {placed.length > 0 && (
            <Group label={`En tu sala · ${placed.length}`}>
              {placed.map(w => (
                <Cell key={w.id} label={<span className="v6-widgets__cell"><b>{w.name}</b><small data-no-i18n={w.id === "listening" || undefined}>{w.line(c)}</small></span>}
                  right={<GelIcon bg={w.bg} icon={w.icon} size={34} radius={9} iconSize={18} />} chevron onClick={() => setOpen(w.id)} />
              ))}
            </Group>
          )}
          <span className="v6-label">Agregar a tu sala</span>
          <div className="v6-widgets__grid">
            {WIDGETS.map(w => (
              <button key={w.id} type="button" className="v6-widgets__tile v6-press" onClick={() => pick(w)} aria-label={`${w.name}${locked ? " (Pro)" : ""}`}>
                {w.isNew && <span className="v6-widgets__new">NUEVO</span>}
                <span className="v6-widgets__art"><TileArt id={w.id} c={c} />{locked && <span className="v6-dstrip__lock" aria-hidden><V6Icon name="lock" size={11} stroke={2.6} /></span>}</span>
                <b>{w.name}</b><small>{w.sub}</small>
              </button>
            ))}
          </div>
        </>}
      </div>
    </section>
  );
}

function TileArt({ id, c }: { id: WidgetId; c: Ctx }) {
  if (id === "player") return <span className="v6-widgets__mini"><span style={{ transform: "scale(.27)", transformOrigin: "center" }}><RetroPlayer player={{ ...c.pl, skin: "wmp", compact: false, tracks: [] }} /></span></span>;
  if (id === "pets") { const p = PETS[0]; return <span aria-hidden style={{ width: 40, height: 40, imageRendering: "pixelated", background: `url(${p.sheet}) 0 ${-p.anims.idle.row * 40}px / ${p.cols * 40}px auto no-repeat` }} />; }
  if (id === "notes") return <NotePaper paper="yellow" body="hola!" strokes={[]} size={44} tilt={-4} />;
  if (id === "counter") return <span style={{ transform: "scale(.62)" }}><CounterView value={128} style="odometer" /></span>;
  return <span style={{ transform: "scale(.42)", whiteSpace: "nowrap" }}><ListeningView handle={c.handle} text="Mazzy Star" /></span>;
}

/** The menu's live preview, over a room-like background. */
function Preview({ children }: { children: React.ReactNode }) {
  return <div className="v6-widgets__preview">{children}</div>;
}

function PlayerMenu({ c }: { c: Ctx }) {
  const pl = c.pl;
  const set = (patch: Partial<ProPlayer>) => c.setPlayer?.({ ...pl, ...patch });
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  if (!c.setPlayer) return <p className="v6-widgets__note">Ábrelo desde el editor de tu sala para cambiarlo.</p>;
  const add = async (f: File | undefined) => {
    if (!f || !c.onUploadSong) return;
    setErr(null);
    if (f.size > c.songMb * 1024 * 1024) { setErr(`Cada canción puede pesar hasta ${c.songMb} MB.`); return; }
    setBusy(true);
    const r = await c.onUploadSong(f);
    setBusy(false);
    if (!r) { setErr("No se pudo subir la canción."); return; }
    set({ on: true, tracks: [...pl.tracks, { src: r.src, title: r.title }].slice(0, c.songs) });
  };
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= pl.tracks.length) return;
    const t = [...pl.tracks]; const [x] = t.splice(from, 1); t.splice(to, 0, x);
    set({ tracks: t });
  };
  return <>
    <Preview><span style={{ pointerEvents: "none" }}><RetroPlayer player={{ ...pl, compact: false, scale: 1 }} owner={c.handle} /></span></Preview>
    <span className="v6-label">Estilo</span>
    <div className="v6-dstrip__row">
      {PLAYER_SKINS.map(s => (
        <button key={s.id} type="button" className="v6-dstrip__tile v6-press" aria-pressed={pl.skin === s.id} onClick={() => set({ skin: s.id, color: undefined })}>
          {s.isNew && <span className="v6-widgets__new">NUEVO</span>}
          <span className="v6-dstrip__img v6-widgets__skin"><span style={{ transform: "scale(.24)" }}><RetroPlayer player={{ ...pl, skin: s.id, compact: false, color: undefined, tracks: pl.tracks.slice(0, 1) }} owner={c.handle} /></span></span>
          <span className="v6-dstrip__name">{s.label}</span>
        </button>
      ))}
    </div>
    <Group label={`Canciones · ${pl.tracks.length} de ${c.songs}`} footer={err ?? "Arrastra para cambiar el orden. Si tu sala tiene música, se pausa cuando alguien le da play."}>
      {pl.tracks.map((t, i) => (
        <div key={t.src} className="v6-cell v6-widgets__song" draggable onDragStart={() => setDrag(i)} onDragOver={e => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}>
          <button type="button" className="v6-widgets__minus" aria-label={`Quitar ${t.title}`} onClick={() => set({ tracks: pl.tracks.filter((_, j) => j !== i) })}><V6Icon name="minus" size={14} stroke={3} /></button>
          <input value={t.title} maxLength={60} aria-label={`Nombre de la canción ${i + 1}`} onChange={e => set({ tracks: pl.tracks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
          <span className="v6-widgets__order">
            <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => move(i, i - 1)}>▲</button>
            <button type="button" aria-label="Bajar" disabled={i === pl.tracks.length - 1} onClick={() => move(i, i + 1)}>▼</button>
          </span>
        </div>
      ))}
      {pl.tracks.length < c.songs && (
        <button type="button" className="v6-cell v6-widgets__addsong" disabled={busy} onClick={() => fileRef.current?.click()}>
          <span className="v6-widgets__plus"><V6Icon name="plus" size={14} stroke={3} /></span>{busy ? "Subiendo…" : "Subir canción"}
        </button>
      )}
      <input ref={fileRef} type="file" accept="audio/mpeg,.mp3" hidden onChange={e => { void add(e.target.files?.[0]); e.target.value = ""; }} />
    </Group>
    <Group label="Opciones">
      <Cell label="Mostrar en mi sala" right={<Switch label="Mostrar en mi sala" on={pl.on} onChange={v => set({ on: v })} />} />
      <Cell label="En el celular" right={<Segmented label="En el celular" size="sm" value={pl.phone ?? "bottom"} onChange={v => set({ phone: v })}
        items={[{ id: "top", label: "Arriba" }, { id: "bottom", label: "Abajo" }]} />} />
    </Group>
    <Group label="Color">
      <div className="v6-widgets__colors">
        <button type="button" className="v6-chip v6-chip--sm" aria-pressed={!pl.color} onClick={() => set({ color: undefined })}>Original</button>
        {["#8da6cf", "#c9a6e8", "#8fd6a2", "#f3a3c7", "#2b2d33", "#f2f3f5", "#e0418c", "#f6c94b", SKIN_COLOR[pl.skin]].filter((v, k, a) => a.indexOf(v) === k).map(col => (
          <button key={col} type="button" aria-label={col} aria-pressed={pl.color === col} className="v6-widgets__sw" style={{ background: col }} onClick={() => set({ color: col })} />
        ))}
      </div>
    </Group>
    <Slider label="Tamaño" min={70} max={140} value={Math.round((pl.scale ?? 1) * 100)} onChange={v => set({ scale: v / 100 })} fmt={v => `${v}%`} />
  </>;
}

function PetsMenu({ c }: { c: Ctx }) {
  const pets = roomPetsOf(c.prefs);
  return <>
    <Preview>
      <span style={{ display: "flex", gap: 16 }}>{(pets.length ? pets : [PETS[0].id]).map(k => { const p = PETS.find(x => x.id === k)!; return <span key={k} aria-hidden style={{ width: 64, height: 64, imageRendering: "pixelated", opacity: pets.length ? 1 : 0.4, background: `url(${p.sheet}) 0 ${-p.anims.idle.row * 64}px / ${p.cols * 64}px auto no-repeat` }} />; })}</span>
    </Preview>
    <Group label={`Personajes · ${pets.length} de ${MAX_ROOM_PETS}`} footer="Caminan por tu sala; un toque en la sala manda una a ese lugar. Las mascotas de tus posts están en Estudio Pro › Mascota.">
      {PETS.map(pet => {
        const on = pets.includes(pet.id);
        const full = !on && pets.length >= MAX_ROOM_PETS;
        return (
          <Cell key={pet.id} label={pet.label}
            right={<span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span aria-hidden style={{ width: 32, height: 32, imageRendering: "pixelated", opacity: full ? 0.35 : 1, background: `url(${pet.sheet}) 0 ${-pet.anims.idle.row * 32}px / ${pet.cols * 32}px auto no-repeat` }} />
              <Switch label={pet.label} on={on} onChange={v => { if (v && full) return; c.change({ ...c.prefs, roomPet: undefined, roomPets: v ? [...pets, pet.id] : pets.filter(k => k !== pet.id) }); }} />
            </span>} />
        );
      })}
    </Group>
  </>;
}

function NotesMenu({ c }: { c: Ctx }) {
  const viewer = useViewerId();
  const n = widgetsOf(c.prefs).notes ?? { on: false, who: "verified" as const, approve: false, max: 12 as const };
  const set = (patch: Partial<typeof n>) => setW(c, { notes: { ...n, ...patch } });
  return <>
    <Preview>
      <span style={{ display: "flex", gap: 12 }}>
        <NotePaper paper="yellow" body="pasé a saludar!!" strokes={[]} size={78} tilt={-3} />
        <NotePaper paper="pink" body="" strokes={[{ c: "#ff2d7a", w: 10, p: [150, 320, 220, 250, 300, 300, 380, 250, 450, 320, 300, 470, 150, 320] }]} size={78} tilt={3} />
        <NotePaper paper="black" body="tu sala está hermosa" strokes={[]} size={78} tilt={-2} />
      </span>
    </Preview>
    <Group label="Opciones" footer="Cada visita deja una notita (un dibujo o un texto corto). Toca una notita en tu sala para aprobarla o quitarla.">
      <Cell label="Mostrar en mi sala" right={<Switch label="Mostrar en mi sala" on={n.on} onChange={v => set({ on: v })} />} />
      <Cell label="Aprobar antes de mostrar" right={<Switch label="Aprobar antes de mostrar" on={n.approve} onChange={v => set({ approve: v })} />} />
    </Group>
    <Group label="Quién puede dejar">
      <div style={{ padding: 10 }}><Segmented label="Quién puede dejar" fill value={n.who} onChange={v => set({ who: v })}
        items={[{ id: "verified", label: "Cuentas verificadas" }, { id: "favorites", label: "Mis favoritos" }]} /></div>
    </Group>
    <Group label="Cuántas se ven">
      <div style={{ padding: 10 }}><Segmented label="Cuántas se ven" fill value={String(n.max) as "6" | "12" | "24"} onChange={v => set({ max: Number(v) as 6 | 12 | 24 })}
        items={[{ id: "6", label: "6" }, { id: "12", label: "12" }, { id: "24", label: "24" }]} /></div>
    </Group>
    {n.on && !c.locked && viewer && (<>
      <span className="v6-label">Tus notitas</span>
      <div style={{ display: "grid", placeItems: "center", padding: "0 0 18px" }}>
        <NotesBoard key={JSON.stringify(n)} owner={viewer} ownerHandle={c.handle} isOwner compact />
      </div>
    </>)}
  </>;
}

function CounterMenu({ c }: { c: Ctx }) {
  const k = widgetsOf(c.prefs).counter ?? { on: false, style: "odometer" as const };
  const set = (patch: Partial<typeof k>) => setW(c, { counter: { ...k, ...patch } });
  return <>
    <Preview><CounterView value={1284} style={k.style} /></Preview>
    <span className="v6-label">Estilo de los números</span>
    <div className="v6-dstrip__row">
      {COUNTER_STYLES.map(s => (
        <button key={s} type="button" className="v6-dstrip__tile v6-press" aria-pressed={k.style === s} onClick={() => set({ style: s })}>
          <span className="v6-dstrip__img v6-widgets__skin"><span style={{ transform: "scale(.5)" }}><CounterView value={128} style={s} /></span></span>
          <span className="v6-dstrip__name">{COUNTER_LABEL[s]}</span>
        </button>
      ))}
    </div>
    <Group label="Opciones" footer="Cuenta las visitas de tu sala; sale debajo de tu card en la compu.">
      <Cell label="Mostrar en mi sala" right={<Switch label="Mostrar en mi sala" on={k.on} onChange={v => set({ on: v })} />} />
    </Group>
  </>;
}

function ListeningMenu({ c }: { c: Ctx }) {
  const l = widgetsOf(c.prefs).listening ?? { on: false, text: "" };
  const set = (patch: Partial<typeof l>) => setW(c, { listening: { ...l, ...patch } });
  return <>
    <Preview><ListeningView handle={c.handle} text={l.text} /></Preview>
    <Group label="Qué estás escuchando" footer="Como el estado de Messenger: sale arriba de tu card. Si tienes el reproductor, puedes usar el estilo «Escuchando» que muestra la canción que suena.">
      <div className="v6-cell"><input className="v6-widgets__input" value={l.text} maxLength={80} placeholder="Mazzy Star — Fade Into You" aria-label="Qué estás escuchando"
        onChange={e => set({ text: e.target.value })} data-no-i18n="" /></div>
      <Cell label="Mostrar en mi sala" right={<Switch label="Mostrar en mi sala" on={l.on} onChange={v => set({ on: v })} />} />
    </Group>
  </>;
}

/** The pill next to Explorar · Feed (computer) / a round button on a phone. */
export function WidgetsButton({ open, onToggle, compact }: { open: boolean; onToggle: () => void; compact?: boolean }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={WIDGETS_PANEL_ID} data-mnemo-ui="" data-export-skip="" className="gf-glass"
      style={{ display: "flex", alignItems: "center", gap: 8, height: compact ? 44 : 50, padding: compact ? "0 14px" : "0 18px", borderRadius: 999, border: "none", cursor: "pointer",
        font: "600 15px var(--gf-font)", color: "var(--gf-ink)", boxShadow: open ? "0 0 0 2px var(--v6-ring, #4AA8F5), 0 8px 22px rgba(0,0,0,.25)" : undefined }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg>
      Widgets
    </button>
  );
}
