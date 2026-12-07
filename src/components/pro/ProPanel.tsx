"use client";
/**
 * Menú Pro (2026-11-30): everything a Pro / Founder customizes, in one place — computer: a dock (like Feed), opened
 * from its own pill next to Explorar · Feed; phone: the "Pro" tab. Saves as you go (set_pro_prefs; the player lives on
 * the card, written by the editor).
 */
import React, { useEffect, useRef, useState } from "react";
import { useDragWindow } from "@/lib/useDragWindow";
import { roomPetsOf, postPetsOf, MAX_POST_PETS } from "@/lib/proCore";
import { useMyPro, saveMyProPrefs, limitsOf, FOUNDER_BADGE, PRO_BADGE, serialLabel, MAX_BOXES, MAX_BLINKIES, MAX_DECO, MAX_PRESETS, newId, lookIsEmpty,
  type AvatarRing, type PostBox as Box, type ProPrefs, type PostLook, type PostDeco, type Blinkie as BlinkieT, type BoxDesign } from "@/lib/pro";
import type { ProPlayer } from "@/types";
import { PostBox, RingAvatar, ProName } from "./ProBits";
import { useMe, usePostStyle } from "@/hooks/useWall";
import { cleanPostStyle, type PostStyle } from "@/lib/wall";
import { Avatar } from "@/components/wall/WallParts";
import GfThemeButton, { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PETS, MAX_ROOM_PETS } from "@/lib/pets";
import { LookFrame, DecoRow, lookInk, BOX_TEMPLATES } from "./Look";
import Blinkie, { BLINKIE_TEMPLATES } from "./Blinkie";
import BlinkieMaker, { fromTemplate } from "./BlinkieMaker";
import { Tile } from "./Maker";
import BoxMaker, { BoxSample, boxFromTemplate } from "./BoxMaker";
import { SamplePost, PRO_PERKS_SHORT } from "./ProShowcase";
import { priceLabel } from "@/lib/paddle";
import { MisSalas, type PresetActions } from "./MisSalas";
import { NavBar, BarButton } from "@/components/v6/ui";
import { POST_DESIGNS } from "./Look";
import { PLAYER_SKINS } from "./PlayerSkins";

export const PRO_PANEL_ID = "mnemo-pro-panel";
export const PRO_DOCK_W = 460;
const font = "var(--gf-font)";

const BG_SWATCHES = ["#16141c", "#000000", "#ffffff", "#2a0a3a", "#3a0a1a", "#0a2a3a", "#13300f", "#ffe1ee"];
const GRADIENTS: [string, string][] = [["#1b0b18", "#5a1550"], ["#0b1830", "#3a2a7a"], ["#1a1a1a", "#4a4a4a"], ["#ff5fd2", "#8a7bff"], ["#0f2a12", "#2f6b3a"], ["#3a1500", "#a8461a"]];
const FRAME_COLORS = ["#ff5fd2", "#c6f432", "#5fe1ff", "#ffffff", "#ffd24a", "#ff453a", "#8a7bff", "#000000"];
const FRAMES: { id: NonNullable<Box["frame"]>; label: string }[] = [
  { id: "none", label: "Ninguno" }, { id: "thin", label: "Fino" }, { id: "neon", label: "Neón" },
  { id: "glow", label: "Brillo" }, { id: "spin", label: "Degradé que gira" }, { id: "dashed", label: "Punteado" },
];
const FX: { id: "breathe" | "holo" | "shine"; label: string }[] = [{ id: "breathe", label: "Respirar" }, { id: "holo", label: "Holo suave" }, { id: "shine", label: "Destello" }];
const RINGS: { id: AvatarRing["style"]; label: string }[] = [{ id: "gradient", label: "Degradé" }, { id: "glow", label: "Brillo" }, { id: "neon", label: "Neón" }, { id: "gold", label: "Oro" }];
const SKINS: { id: ProPlayer["skin"]; label: string }[] = PLAYER_SKINS;
const PLAYER_COLORS = ["#8da6cf", "#c9a6e8", "#8fd6a2", "#f3a3c7", "#2b2d33", "#f2f3f5", "#e0418c", "#f6c94b"];

export interface ProPanelProps {
  mode: "dock" | "screen";
  top?: number; right?: number; bottom?: number;
  onClose?: () => void;
  /** The card's player (editor only) and how to change it. */
  player?: ProPlayer;
  onPlayer?: (next: ProPlayer | undefined) => void;
  onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
  /** Widgets (2026-12-01): the player and the room pets live in the Widgets menu instead of here. */
  widgetsOn?: boolean;
  /** Mis salas (2026-12-01): save / put a whole room (editor only). */
  presets?: PresetActions;
}

type Tab = "caja" | "globo" | "blinkies" | "mascota" | "presets" | "perfil" | "musica" | "salas";

export default function ProPanel(p: ProPanelProps) {
  const pro = useMyPro();
  const me = useMe();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [tab, setTab] = useState<Tab>("caja");
  // v6 (3e): «Cancelar» puts back what you had when the studio opened; «Usar» keeps it (it saves as you go).
  const [initial, setInitial] = useState<ProPrefs | null>(pro?.prefs ?? null);
  useEffect(() => { if (pro && !initial) setInitial(pro.prefs); }, [pro, initial]);
  const dirty = useRef(false);
  const [making, setMaking] = useState<{ b: BlinkieT; existing: boolean } | null>(null);
  const [boxing, setBoxing] = useState<{ b: BoxDesign; existing: boolean } | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => { if (pro) setPrefs(pro.prefs); }, [pro]);
  const change = (next: ProPrefs) => {
    dirty.current = true;
    setPrefs(next);
    setSaved("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => { setSaved((await saveMyProPrefs(next)) ? "done" : "error"); }, 500);
  };
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const dock = p.mode === "dock";
  const drag = useDragWindow(dock);
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top: p.top ?? 14, right: p.right ?? 14, bottom: p.bottom ?? 14, width: `min(${PRO_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom: p.bottom ?? 0, zIndex: 2147481050 };

  if (pro === undefined) return null;
  const founder = pro?.tier === "founder";
  const lim = limitsOf(pro?.tier);
  const look: PostLook = prefs.look ?? {};
  // Editing the design = new posts use it again ("sin diseño" off).
  const setLook = (patch: Partial<PostLook>) => change({ ...prefs, plain: undefined, look: dropEmpty({ ...look, ...patch }) });
  const box: Box = look.box ?? {};
  const ring = prefs.ring;
  const setRing = (r: Partial<AvatarRing> | null) => change({ ...prefs, ring: r === null ? undefined : { style: "gradient", ...ring, ...r } as AvatarRing });
  const library = prefs.blinkies ?? [];
  const deco: PostDeco = look.deco ?? { items: [], size: 1, place: "below" };
  const setDeco = (d: Partial<PostDeco>) => { const next = { ...deco, ...d }; setLook({ deco: next.items.length ? next : undefined }); };
  const inPost = (b: BlinkieT) => deco.items.some(x => x.id === b.id);

  const saveBlinkie = (b: BlinkieT) => {
    const lib = library.some(x => x.id === b.id) ? library.map(x => (x.id === b.id ? b : x)) : [b, ...library].slice(0, MAX_BLINKIES);
    const items = inPost(b) ? deco.items.map(x => (x.id === b.id ? b : x)) : deco.items.length < MAX_DECO ? [...deco.items, b] : deco.items;
    const nd = { ...deco, items };
    change({ ...prefs, plain: undefined, blinkies: lib, look: dropEmpty({ ...look, deco: nd }) });
    setMaking(null);
  };
  const boxes = prefs.boxes ?? [];
  const saveBox = (b: BoxDesign) => {
    const lib = boxes.some(x => x.id === b.id) ? boxes.map(x => (x.id === b.id ? b : x)) : [b, ...boxes].slice(0, MAX_BOXES);
    change({ ...prefs, plain: undefined, boxes: lib, look: dropEmpty({ ...look, frame: b, theme: undefined, card: undefined }) });
    setBoxing(null);
  };
  const deleteBox = (id: string) => {
    change({ ...prefs, boxes: boxes.filter(x => x.id !== id), look: look.frame?.id === id ? dropEmpty({ ...look, frame: undefined }) : look });
    setBoxing(null);
  };
  const deleteBlinkie = (id: string) => {
    const items = deco.items.filter(x => x.id !== id);
    change({ ...prefs, blinkies: library.filter(x => x.id !== id), look: dropEmpty({ ...look, deco: items.length ? { ...deco, items } : undefined }) });
    setMaking(null);
  };

  // v6 (3e): four fixed tabs for the post (Marco · Burbuja · Blinkies · Mascota); the rest as small chips under them.
  const MAIN: { id: Tab; label: string }[] = [
    { id: "caja", label: "Marco" }, { id: "globo", label: "Burbuja" }, { id: "blinkies", label: "Blinkies" }, { id: "mascota", label: "Mascota" },
  ];
  const EXTRA: { id: Tab; label: string }[] = [
    { id: "presets", label: "Mis diseños" },
    ...(p.widgetsOn ? [{ id: "salas" as Tab, label: "Mis salas" }] : []),
    { id: "perfil", label: "Insignia" },
    ...(p.onPlayer && !p.widgetsOn ? [{ id: "musica" as Tab, label: "Música" }] : []),
  ];
  const finish = async (keep: boolean) => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
    if (!keep && initial && dirty.current) { setSaved("saving"); await saveMyProPrefs(initial); }
    else if (dirty.current) { setSaved("saving"); await saveMyProPrefs(prefs); }
    dirty.current = false;
    p.onClose?.();
  };

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={PRO_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Estudio Pro" className="gf-win"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className="v6" {...drag.headProps}>
        <NavBar safe={!dock} title="Estudio Pro"
          sub={<span aria-live="polite">{saved === "saving" ? "Guardando…" : saved === "done" ? "Guardado" : saved === "error" ? "No se pudo guardar" : ""}</span>}
          left={p.onClose ? <BarButton onClick={() => void finish(false)} disabled={!pro}>Cancelar</BarButton> : <GfThemeButton />}
          right={p.onClose ? <BarButton primary onClick={() => void finish(true)}>{pro ? "Usar" : "Cerrar"}</BarButton> : undefined} />
      </div>

      {!pro ? <div style={{ padding: 16, overflowY: "auto" }}><NotPro />{p.widgetsOn && <div style={{ marginTop: 16 }}><Label>Mis salas</Label><MisSalas locked /></div>}</div> : <>
        {/* The post, live, always in view */}
        <div style={{ padding: `10px ${dock ? 16 : 12}px 0` }}>
          <div style={{ padding: "14px 12px", borderRadius: 16, background: "#16141c", maxHeight: 260, overflowY: "auto", display: making || boxing ? "none" : undefined }}>
            <LookFrame look={look} handle={me?.handle ?? "tu"} live>
              <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                <RingAvatar ring={founder ? ring : undefined} size={32}>{me ? <Avatar a={me} size={32} /> : <span style={{ width: 32, height: 32, display: "block", background: "#ccc" }} />}</RingAvatar>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ font: `650 12.5px ${font}`, color: lookInk(look) ?? "#f4f2f7", marginBottom: 4 }}>
                    {founder && prefs.nameFx && me ? <ProName text={`@${me.handle}`} look={me.nameStyle} fallback={{}} /> : `@${me?.handle ?? "tu"}`}
                  </div>
                  {deco.place === "above" && look.deco && <DecoRow deco={look.deco} live />}
                  <PostBox box={look.box} base={{ display: "inline-block", padding: "9px 13px", borderRadius: 16, borderTopLeftRadius: 5, background: "#2a2733", color: "#fff", font: `500 15px ${font}`, lineHeight: 1.35 }}>
                    Así se ve tu próximo post
                  </PostBox>
                  {deco.place !== "above" && look.deco && <DecoRow deco={look.deco} live />}
                </div>
              </div>
            </LookFrame>
          </div>
          {prefs.plain && <Note warn>Ahora publicas sin diseño. Elige un diseño en el escritor o toca cualquier opción para volver a usarlo.</Note>}
        </div>

        {/* Tools */}
        {!making && !boxing && (
          <div className="v6" style={{ padding: `10px ${dock ? 16 : 12}px 2px`, flex: "none", display: "grid", gap: 8 }}>
            <div role="tablist" aria-label="Diseño del post" className="v6-seg v6-seg--fill">
              {MAIN.map(t => (
                <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
              ))}
            </div>
            <div role="tablist" aria-label="Más" style={{ display: "flex", gap: 6, overflowX: "auto", scrollbarWidth: "none" }}>
              {EXTRA.map(t => (
                <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} className="v6-chip v6-chip--sm v6-press" onClick={() => setTab(t.id)}>{t.label}</button>
              ))}
            </div>
          </div>
        )}

        <div role={making || boxing ? undefined : "tabpanel"} style={{ flex: 1, overflowY: "auto", padding: `10px ${dock ? 16 : 12}px 28px`, overscrollBehavior: "contain" }}>
          {boxing ? (
            <BoxMaker key={boxing.b.id} start={boxing.b} handle={me?.handle ?? "tu"} onSave={saveBox} onCancel={() => setBoxing(null)}
              onDelete={boxing.existing ? () => deleteBox(boxing.b.id) : undefined} />
          ) : making ? (
            <BlinkieMaker key={making.b.id} start={making.b} onSave={saveBlinkie} onCancel={() => setMaking(null)}
              onDelete={making.existing ? () => deleteBlinkie(making.b.id) : undefined} />
          ) : tab === "caja" ? (
            <>
              <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" onClick={() => setBoxing({ b: look.frame ? { ...look.frame, id: newId() } : boxFromTemplate(0), existing: false })}
                style={{ width: "100%", height: 48, font: `700 15px ${font}` }}>+ Crear una caja</button>
              {boxes.length > 0 && <>
                <Label>Tus cajas · toca para usar · lápiz para editar</Label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                  {boxes.map(bx => (
                    <BoxTile key={bx.id} on={look.frame?.id === bx.id} label="" onClick={() => setLook({ frame: bx, theme: undefined, card: undefined })}
                      onEdit={() => setBoxing({ b: bx, existing: true })}><BoxSample box={bx} handle={me?.handle ?? "tu"} small /></BoxTile>
                  ))}
                </div>
              </>}
              <Label>Diseños nuevos · marco y burbuja</Label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                {POST_DESIGNS.map((d, i) => (
                  <BoxTile key={d.name} on={look.frame?.id === `d${i}`} label={d.name} onClick={() => setLook({ frame: d.look.frame, box: d.look.box, theme: undefined, card: undefined })}
                    onEdit={() => setBoxing({ b: { ...d.look.frame!, id: newId() }, existing: false })}><BoxSample box={d.look.frame!} handle={me?.handle ?? "tu"} small /></BoxTile>
                ))}
              </div>
              <Label>Para empezar · lápiz para hacerla tuya</Label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
                <BoxTile on={!look.frame && !look.theme && !look.card} label="Sin caja" onClick={() => setLook({ frame: undefined, theme: undefined, card: undefined })}>
                  <span style={{ display: "grid", placeItems: "center", height: 58, font: `600 22px ${font}`, color: "var(--gf-ink3)" }}>—</span>
                </BoxTile>
                {BOX_TEMPLATES.map((t, i) => {
                  const tb = { ...t, id: `t${i}` };
                  const on = !!look.frame && look.frame.id === `t${i}`;
                  return (
                    <BoxTile key={t.name} on={on} label={t.name} onClick={() => setLook({ frame: (({ name: _n, ...x }) => x)(tb), theme: undefined, card: undefined })}
                      onEdit={() => setBoxing({ b: boxFromTemplate(i), existing: false })}><BoxSample box={tb} handle={me?.handle ?? "tu"} small /></BoxTile>
                  );
                })}
              </div>
            </>
          ) : tab === "globo" ? (
            <>
              <BoxFields b={box} set={b2 => setLook({ box: { ...box, ...b2 } })} />
              <button type="button" className="gf-btn gf-btn--pill" style={{ marginTop: 14 }} onClick={() => setLook({ box: undefined })}>Globo normal</button>
            </>
          ) : tab === "blinkies" ? (
            <>
              <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" onClick={() => setMaking({ b: fromTemplate(BLINKIE_TEMPLATES[0]), existing: false })}
                style={{ width: "100%", height: 48, font: `700 15px ${font}` }}>+ Crear un blinkie</button>
              {deco.items.length > 0 && <>
                <Label>En tus posts ({deco.items.length}/{MAX_DECO}) · toca para sacar</Label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {deco.items.map((b, i) => (
                    <button key={b.id + i} type="button" aria-label={`Sacar ${b.text} de mis posts`} onClick={() => setDeco({ items: deco.items.filter((_, j) => j !== i) })}
                      style={{ position: "relative", border: "none", background: "none", padding: 2, cursor: "pointer" }}>
                      <Blinkie b={b} live />
                      <span aria-hidden style={{ position: "absolute", top: -4, right: -4, width: 16, height: 16, borderRadius: 8, background: "#e5484d", color: "#fff", font: "700 11px/16px system-ui", textAlign: "center" }}>×</span>
                    </button>
                  ))}
                </div>
                {deco.items.length === 1 ? <>
                  <Label>Tamaño</Label>
                  <div style={{ display: "flex", gap: 6 }}>
                    {([1, 2, 3] as const).map(sz => (
                      <Tile key={sz} on={deco.size === sz} label={sz === 1 ? "Normal" : sz === 2 ? "Grande" : "Enorme"} onClick={() => setDeco({ size: sz })}>
                        <span style={{ display: "block", width: 16 * sz + 8, height: 4 * sz + 3, borderRadius: 2, background: "currentColor" }} />
                      </Tile>
                    ))}
                  </div>
                </> : <Note>Con más de uno se acomodan solos en filas y se achican a medida que agregas más: así no ocupan lugar.</Note>}
                <Label>Dónde</Label>
                <Chips items={[{ id: "above", label: "Arriba del texto" }, { id: "below", label: "Abajo del texto" }]} value={deco.place} onPick={id => setDeco({ place: id as PostDeco["place"] })} />
              </>}
              <Label>Mis blinkies {library.length > 0 ? "· toca para poner o sacar · lápiz para editar" : ""}</Label>
              {library.length === 0 ? <Note>Todavía no hiciste ninguno. Crea uno o empieza con uno de estos:</Note> : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {library.map(b => (
                    <span key={b.id} style={{ display: "inline-flex", alignItems: "center", gap: 2, padding: 3, borderRadius: 8, boxShadow: inPost(b) ? "0 0 0 2px #9ccc20" : undefined }}>
                      <button type="button" aria-pressed={inPost(b)} aria-label={`${inPost(b) ? "Sacar" : "Poner"} ${b.text}`}
                        onClick={() => setDeco({ items: inPost(b) ? deco.items.filter(x => x.id !== b.id) : deco.items.length < MAX_DECO ? [...deco.items, b] : deco.items })}
                        style={{ border: "none", background: "none", padding: 0, cursor: "pointer" }}><Blinkie b={b} /></button>
                      <button type="button" className="gf-btn gf-btn--round" aria-label={`Editar ${b.text}`} onClick={() => setMaking({ b, existing: true })} style={{ width: 28, height: 28 }}><Pencil /></button>
                    </span>
                  ))}
                </div>
              )}
              <Label>Clásicos para empezar</Label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {BLINKIE_TEMPLATES.map((t, i) => (
                  <button key={i} type="button" aria-label={`Empezar con ${t.text}`} onClick={() => setMaking({ b: fromTemplate(t), existing: false })}
                    style={{ border: "none", background: "none", padding: 2, cursor: "pointer" }}><Blinkie b={{ ...t, id: "t" + i }} scale={t.kind === "banner" ? 0.7 : 1} /></button>
                ))}
              </div>
            </>
          ) : tab === "mascota" ? (
            <>
              <Label>En tus posts (hasta {MAX_POST_PETS})</Label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <Tile on={!postPetsOf(look).length} label="Ninguna" onClick={() => setLook({ pet: undefined, pets: undefined })}><span style={{ fontSize: 18 }}>—</span></Tile>
                {PETS.map(pet => (["roam", "sit", "sleep"] as const).map(mode => {
                  const a = mode === "roam" ? pet.anims.walk : mode === "sit" ? pet.anims.sit : pet.anims.sleep;
                  const mine = postPetsOf(look);
                  const on = mine.some(x => x.kind === pet.id && (x.mode ?? "roam") === mode);
                  const has = mine.some(x => x.kind === pet.id);
                  const full = !has && mine.length >= MAX_POST_PETS;
                  const pick = () => {
                    if (full) return;
                    const next = on ? mine.filter(x => x.kind !== pet.id)
                      : has ? mine.map(x => (x.kind === pet.id ? { kind: pet.id, mode } : x))
                      : [...mine, { kind: pet.id, mode }];
                    setLook({ pet: undefined, pets: next.length ? next : undefined });
                  };
                  return (
                    <Tile key={pet.id + mode} on={on} label={mode === "roam" ? "Pasea" : mode === "sit" ? "Sentada" : "Dormida"} onClick={pick}>
                      <span aria-hidden style={{ width: 32, height: 32, display: "block", opacity: full ? 0.35 : 1, imageRendering: "pixelated", background: `url(${pet.sheet}) 0 ${-a.row * 32}px / ${pet.cols * 32}px auto no-repeat` }} />
                    </Tile>
                  );
                }))}
              </div>
              <Note>Pasea por toda la caja del post, también por encima del texto. Solo se mueve mientras el post está en pantalla.</Note>
              {p.widgetsOn ? <Note>Las mascotas de tu sala ahora están en Widgets.</Note> : <>
              <Label>En mi sala (hasta {MAX_ROOM_PETS})</Label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {PETS.map(pet => {
                  const mine = roomPetsOf(prefs);
                  const on = mine.includes(pet.id);
                  const full = !on && mine.length >= MAX_ROOM_PETS;
                  return (
                    <Tile key={pet.id} on={on} label={pet.label}
                      onClick={() => { if (full) return; change({ ...prefs, roomPet: undefined, roomPets: on ? mine.filter(k => k !== pet.id) : [...mine, pet.id] }); }}>
                      <span aria-hidden style={{ width: 32, height: 32, display: "block", opacity: full ? 0.35 : 1, imageRendering: "pixelated",
                        background: `url(${pet.sheet}) 0 ${-pet.anims.idle.row * 32}px / ${pet.cols * 32}px auto no-repeat` }} />
                    </Tile>
                  );
                })}
              </div>
              <Note>Caminan por abajo de tu sala. Toca o haz clic en cualquier parte de la sala y una de ellas va hacia ahí.</Note>
              </>}
            </>
          ) : tab === "presets" ? (
            <Presets prefs={prefs} look={look} change={change} />
          ) : tab === "perfil" ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={founder ? FOUNDER_BADGE : PRO_BADGE} alt="" width={64} height={64} style={{ flex: "none" }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ font: `700 17px ${font}`, color: "var(--gf-ink)" }}>{founder ? "Fundador" : "Pro"} {founder && pro.serial ? <span style={{ color: "#c8961a" }}>{serialLabel(pro.serial)}</span> : null}</div>
                  <div style={{ font: `500 12.5px ${font}`, color: "var(--gf-ink2)", marginTop: 4, lineHeight: 1.45 }}>
                    Posts de {lim.postChars} caracteres · {lim.images} imágenes · {lim.stickers} stickers · {lim.spaceMb} MB
                  </div>
                </div>
              </div>
              <Toggle label="Mostrar mi insignia" on={!prefs.badgeHidden} onChange={v => change({ ...prefs, badgeHidden: v ? undefined : true })} />
              <div style={{ opacity: founder ? 1 : 0.45, pointerEvents: founder ? undefined : "none", marginTop: 8 }}>
                <Label>Solo Fundador</Label>
                <Toggle label="Mi @ con la fuente y los colores del nombre de mi card" on={!!prefs.nameFx} onChange={v => change({ ...prefs, nameFx: v || undefined })} />
                <Label>Anillo de mi foto</Label>
                <Chips items={[{ id: "off", label: "Sin anillo" }, ...RINGS]} value={ring?.style ?? "off"} onPick={id => setRing(id === "off" ? null : { style: id as AvatarRing["style"] })} />
                {ring && <>
                  <Label>Colores</Label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                    <button type="button" className="gf-chip" aria-pressed={!ring.colors?.length} onClick={() => setRing({ colors: undefined })}>Como el estilo</button>
                    {FRAME_COLORS.map(c => <Swatch key={c} bg={c} on={ring.colors?.[0] === c} onClick={() => setRing({ colors: ring.style === "gradient" ? [c, ...(ring.colors?.slice(1, 3) ?? ["#8a7bff"])] : [c] })} />)}
                  </div>
                  <Label>Movimiento</Label>
                  <Chips items={[{ id: "still", label: "Quieto" }, { id: "spin", label: "Gira" }, { id: "pulse", label: "Late" }]} value={ring.motion ?? "still"} onPick={id => setRing({ motion: id as AvatarRing["motion"] })} />
                  <Label>Grosor</Label>
                  <input type="range" min={2} max={5} value={ring.width ?? 3} onChange={e => setRing({ width: +e.target.value })} aria-label="Grosor del anillo" style={{ width: "100%", accentColor: "#9ccc20" }} />
                </>}
              </div>
            </>
          ) : tab === "salas" ? (
            <MisSalas actions={p.presets} />
          ) : p.onPlayer ? (
            <PlayerSection player={p.player} onPlayer={p.onPlayer} onUploadSong={p.onUploadSong} maxSongs={lim.songs} songMb={lim.songMb} />
          ) : null}
        </div>
      </>}
    </section>
  );
}

function dropEmpty(l: PostLook): PostLook {
  const out = { ...l } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as PostLook;
}

function BoxTile({ label, on, onClick, onEdit, children }: { label: string; on: boolean; onClick: () => void; onEdit?: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: "relative", borderRadius: 14, padding: 6, background: on ? "color-mix(in srgb, #c6f432 24%, var(--gf-well))" : "var(--gf-well)",
      boxShadow: on ? "inset 0 0 0 2px #9ccc20" : "inset 0 0 0 1px rgba(0,0,0,.06)" }}>
      <button type="button" onClick={onClick} aria-pressed={on} aria-label={label || "Usar esta caja"}
        style={{ display: "grid", gap: 4, width: "100%", padding: 0, border: "none", background: "none", cursor: "pointer", textAlign: "left" }}>
        <span style={{ display: "block", pointerEvents: "none", overflow: "hidden" }}>{children}</span>
        {label && <span style={{ font: `650 12.5px ${font}`, color: "var(--gf-ink)", padding: "0 2px" }}>{label}</span>}
      </button>
      {onEdit && <button type="button" className="gf-btn gf-btn--round" aria-label={`Editar ${label || "caja"}`} onClick={onEdit}
        style={{ position: "absolute", right: 6, bottom: 6, width: 30, height: 30 }}><Pencil /></button>}
    </div>
  );
}

function ThemeTile({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      style={{ display: "grid", gap: 6, padding: 8, borderRadius: 14, border: "none", cursor: "pointer", textAlign: "left", minHeight: 92, alignContent: "space-between",
        background: on ? "color-mix(in srgb, #c6f432 24%, var(--gf-well))" : "var(--gf-well)", boxShadow: on ? "inset 0 0 0 2px #9ccc20" : "inset 0 0 0 1px rgba(0,0,0,.06)" }}>
      <span style={{ display: "block", pointerEvents: "none", minHeight: 52 }}>{children ?? <span style={{ display: "grid", placeItems: "center", height: 52, font: `600 22px ${font}`, color: "var(--gf-ink3)" }}>{label === "Ninguno" ? "—" : "+"}</span>}</span>
      <span style={{ font: `650 12.5px ${font}`, color: "var(--gf-ink)" }}>{label}</span>
    </button>
  );
}

function Presets({ prefs, look, change }: { prefs: ProPrefs; look: PostLook; change: (n: ProPrefs) => void }) {
  const presets = prefs.presets ?? [];
  const [name, setName] = useState("");
  const ps = usePostStyle();
  const save = () => {
    const n = name.trim() || `Diseño ${presets.length + 1}`;
    const id = newId();
    change({ ...prefs, active: id, presets: [{ id, name: n.slice(0, 24), look: { ...look, style: cleanPostStyle(ps.style) } }, ...presets].slice(0, MAX_PRESETS) });
    setName("");
  };
  return (
    <>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={name} onChange={e => setName(e.target.value.replace(/[<>]/g, ""))} maxLength={24} placeholder={`Diseño ${presets.length + 1}`}
          aria-label="Nombre del preset" className="gf-field" style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 12, padding: "0 14px", font: `600 15px ${font}` }} />
        <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" disabled={lookIsEmpty(look) || presets.length >= MAX_PRESETS} onClick={save} style={{ height: 44 }}>Guardar este diseño</button>
      </div>
      <Note>Al escribir un post eliges uno con un toque. Cada post guarda el suyo: cambiar un preset no toca lo que ya publicaste.</Note>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginTop: 12 }}>
        {presets.map(pr => (
          <div key={pr.id} style={{ borderRadius: 14, padding: 8, background: "var(--gf-well)", boxShadow: prefs.active === pr.id ? "inset 0 0 0 2px #9ccc20" : undefined }}>
            <button type="button" onClick={() => { const { style: st, ...rest } = pr.look; if (st) ps.setStyle(cleanPostStyle(st as PostStyle)); change({ ...prefs, plain: undefined, active: pr.id, look: rest }); }} aria-label={`Usar ${pr.name}`}
              style={{ display: "block", width: "100%", border: "none", padding: 6, borderRadius: 10, cursor: "pointer", background: "#16141c", textAlign: "left", maxHeight: 120, overflow: "hidden" }}>
              <LookFrame look={pr.look} handle="tu" live={false} compact>
                <PostBox box={pr.look.box} base={{ display: "inline-block", padding: "5px 9px", borderRadius: 12, borderTopLeftRadius: 4, background: "#2a2733", color: "#fff", font: `500 12px ${font}` }}>Hola</PostBox>
                {pr.look.deco && <DecoRow deco={{ ...pr.look.deco, size: 1 }} live={false} />}
              </LookFrame>
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
              <input value={pr.name} maxLength={24} aria-label="Nombre" className="gf-field"
                onChange={e => change({ ...prefs, presets: presets.map(x => (x.id === pr.id ? { ...x, name: e.target.value.replace(/[<>]/g, "") } : x)) })}
                style={{ flex: 1, minWidth: 0, height: 30, borderRadius: 8, padding: "0 8px", font: `600 13px ${font}` }} />
              <button type="button" className="gf-btn gf-btn--round" aria-label={`Actualizar ${pr.name} con el diseño actual`} title="Actualizar con el diseño actual"
                onClick={() => change({ ...prefs, presets: presets.map(x => (x.id === pr.id ? { ...x, look: { ...look, style: cleanPostStyle(ps.style) } } : x)) })} style={{ width: 30, height: 30 }}>↻</button>
              <button type="button" className="gf-btn gf-btn--round" aria-label={`Borrar ${pr.name}`} title="Borrar"
                onClick={() => change({ ...prefs, presets: presets.filter(x => x.id !== pr.id) })} style={{ width: 30, height: 30 }}><CloseGlyph /></button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
function Pencil() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" /></svg>;
}

export function PlayerSection({ player, onPlayer, onUploadSong, maxSongs, songMb }: {
  player?: ProPlayer; onPlayer: (n: ProPlayer | undefined) => void; onUploadSong?: (f: File) => Promise<{ src: string; title: string } | null>; maxSongs: number; songMb: number;
}) {
  const pl: ProPlayer = player ?? { on: false, skin: "wmp", tracks: [] };
  const set = (patch: Partial<ProPlayer>) => onPlayer({ ...pl, ...patch });
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const add = async (f: File | undefined) => {
    if (!f || !onUploadSong) return;
    setErr(null);
    if (f.size > songMb * 1024 * 1024) { setErr(`Cada canción puede pesar hasta ${songMb} MB.`); return; }
    setBusy(true);
    const r = await onUploadSong(f);
    setBusy(false);
    if (!r) { setErr("No se pudo subir la canción."); return; }
    set({ on: true, tracks: [...pl.tracks, { src: r.src, title: r.title }].slice(0, maxSongs) });
  };
  return (
    <Section title="Reproductor">
      <Toggle label="Mostrar el reproductor en mi sala" on={pl.on} onChange={v => set({ on: v })} />
      <Label>Estilo</Label>
      <Chips items={SKINS} value={pl.skin} onPick={id => set({ skin: id as ProPlayer["skin"] })} />
      <Label>Color</Label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
        <button type="button" className="gf-chip" aria-pressed={!pl.color} onClick={() => set({ color: undefined })}>Original</button>
        {PLAYER_COLORS.map(c => <Swatch key={c} bg={c} on={pl.color === c} onClick={() => set({ color: c })} />)}
      </div>
      <Label>Tamaño</Label>
      <input type="range" min={70} max={140} value={Math.round((pl.scale ?? 1) * 100)} onChange={e => set({ scale: +e.target.value / 100 })} aria-label="Tamaño del reproductor" style={{ width: "100%", accentColor: "#9ccc20" }} />
      <Label>En el celular</Label>
      <Chips items={[{ id: "top", label: "Arriba de la card" }, { id: "bottom", label: "Abajo de la card" }]} value={pl.phone ?? "bottom"} onPick={id => set({ phone: id as ProPlayer["phone"] })} />
      <Label>Canciones ({pl.tracks.length}/{maxSongs})</Label>
      <div style={{ display: "grid", gap: 6 }}>
        {pl.tracks.map((t, i) => (
          <div key={t.src} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 12px", borderRadius: 10, background: "var(--gf-well)" }}>
            <input value={t.title} maxLength={60} aria-label={`Nombre de la canción ${i + 1}`} className="gf-field"
              onChange={e => set({ tracks: pl.tracks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
              style={{ flex: 1, minWidth: 0, height: 32, borderRadius: 8, padding: "0 10px", font: `500 14px ${font}` }} />
            <button type="button" className="gf-btn gf-btn--round" aria-label="Sacar canción" onClick={() => set({ tracks: pl.tracks.filter((_, j) => j !== i) })}><CloseGlyph /></button>
          </div>
        ))}
        {pl.tracks.length < maxSongs && (
          <button type="button" className="gf-btn gf-btn--pill" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? "Subiendo…" : `Agregar canción (MP3, hasta ${songMb} MB)`}</button>
        )}
        <input ref={fileRef} type="file" accept="audio/mpeg,.mp3" hidden onChange={e => { add(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {err && <Note warn>{err}</Note>}
      <Note>En la compu lo arrastras a donde quieras. Si tu sala tiene música, se pausa cuando alguien le da play.</Note>
    </Section>
  );
}

/** Not Pro yet (2026-12-01): the subscription — what you get, the two plans, and a button to /pro. */
function NotPro() {
  const plan = (tier: "pro" | "founder", name: string, gold?: boolean) => (
    <a href="/pro#planes" style={{ flex: 1, textDecoration: "none", color: "var(--gf-ink)", padding: "12px 10px", borderRadius: 14, textAlign: "center",
      border: `1.5px solid ${gold ? "#e8c468" : "#C6F432"}`, background: gold ? "rgba(232,196,104,.08)" : "rgba(198,244,50,.08)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={gold ? FOUNDER_BADGE : PRO_BADGE} alt="" width={40} height={40} />
      <div style={{ font: `700 14px ${font}`, marginTop: 4 }}>{name}</div>
      <div style={{ font: `500 12px ${font}`, color: "var(--gf-ink2)" }}>{priceLabel(tier, "es")} USD/mes</div>
    </a>
  );
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="gf-group" style={{ padding: 14, textAlign: "center", background: "radial-gradient(100% 80% at 50% 0%, rgba(198,244,50,.22), transparent 70%), #121316", color: "#f5f3f7" }}>
        <div style={{ font: `300 28px ${font}`, letterSpacing: "-.03em" }}>myLand <b style={{ fontWeight: 800, color: "#C6F432" }}>PRO</b></div>
        <div style={{ font: `500 12.5px ${font}`, color: "rgba(245,243,247,.7)", margin: "2px 0 12px" }}>Así pueden verse tus posts</div>
        <div style={{ textAlign: "left" }}><SamplePost i={0} /></div>
      </div>
      <div className="gf-group" style={{ padding: 14 }}>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 7 }}>
          {PRO_PERKS_SHORT.map(x => (
            <li key={x.es} style={{ display: "flex", gap: 9, alignItems: "center", font: `500 13px ${font}`, color: "var(--gf-ink)" }}>
              <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden style={{ flex: "0 0 auto" }}><circle cx="9" cy="9" r="9" fill="#C6F432" /><path d="M5 9.3l2.6 2.5L13 6.4" fill="none" stroke="#1b2400" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {x.es}
            </li>
          ))}
        </ul>
      </div>
      <div style={{ display: "flex", gap: 8 }}>{plan("pro", "Pro")}{plan("founder", "Fundador", true)}</div>
      <a href="/pro" className="gf-btn" style={{ height: 46, justifyContent: "center", background: "#C6F432", color: "#1b2400", font: `800 15px ${font}`, textDecoration: "none", borderRadius: 999 }}>
        Hazte Pro
      </a>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="gf-group" style={{ padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <h3 style={{ margin: 0, font: `700 15px ${font}`, color: "var(--gf-ink)", flex: 1 }}>{title}</h3>
        {note && <span className="gf-chip" style={{ height: 22, fontSize: 11 }}>{note}</span>}
      </div>
      {children}
    </div>
  );
}
const Label = ({ children }: { children: React.ReactNode }) => <div className="gf-foot" style={{ margin: "14px 0 7px", color: "var(--gf-ink3)" }}>{children}</div>;
const Note = ({ children, warn }: { children: React.ReactNode; warn?: boolean }) => <div style={{ font: `500 12px ${font}`, color: warn ? "#e5484d" : "var(--gf-ink3)", marginTop: 10, lineHeight: 1.45 }}>{children}</div>;
function Swatch({ bg, on, onClick, small }: { bg: string; on: boolean; onClick: () => void; small?: boolean }) {
  const s = small ? 20 : 26;
  return <button type="button" onClick={onClick} aria-pressed={on} aria-label={bg} style={{ width: s, height: s, borderRadius: "50%", border: "none", cursor: "pointer", background: bg, padding: 0,
    boxShadow: on ? "0 0 0 2px var(--gf-group, #fff), 0 0 0 4px #9ccc20" : "inset 0 0 0 1px rgba(0,0,0,.18)" }} />;
}
function Chips<T extends string>({ items, value, onPick }: { items: readonly { id: T; label: string }[]; value: string; onPick: (id: T) => void }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{items.map(i => <button key={i.id} type="button" className="gf-chip" aria-pressed={value === i.id} onClick={() => onPick(i.id)}>{i.label}</button>)}</div>;
}
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", marginTop: 10, padding: 0, border: "none", background: "none", cursor: "pointer", textAlign: "left", font: `500 13px ${font}`, color: "var(--gf-ink)" }}>
      <span style={{ flex: 1 }}>{label}</span>
      <span className="gf-switch" data-on={on ? "" : undefined} aria-hidden><span style={{ position: "absolute", top: 2, left: on ? 19 : 2, width: 21, height: 21, borderRadius: 11, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.35)", transition: "left .15s" }} /></span>
    </button>
  );
}

/** The separate pill next to Explorar · Feed (computer) — only for Pro members for now. */
export function ProButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={PRO_PANEL_ID} aria-label="Pro" data-mnemo-ui="" data-export-skip=""
      className="gf-glass" style={{ display: "flex", alignItems: "center", gap: 8, height: 50, padding: "0 18px 0 8px", borderRadius: 999, border: "none", cursor: "pointer",
        font: `600 15px ${font}`, color: "var(--gf-ink)", boxShadow: open ? "0 0 0 2px #c6f432, 0 8px 22px rgba(0,0,0,.25)" : undefined }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={PRO_BADGE} alt="" width={36} height={36} />Pro
    </button>
  );
}

function BoxFields({ b, set, glassLabel }: { b: Box; set: (b: Partial<Box>) => void; glassLabel?: string }) {
  return <>
            <Label>Fondo</Label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {BG_SWATCHES.map(c => <Swatch key={c} bg={c} on={b.bg?.kind === "color" && b.bg.color === c} onClick={() => set({ bg: { kind: "color", color: c } })} />)}
              {GRADIENTS.map(([a, z]) => <Swatch key={a + z} bg={`linear-gradient(135deg, ${a}, ${z})`} on={b.bg?.kind === "gradient" && b.bg.color === a && b.bg.to === z} onClick={() => set({ bg: { kind: "gradient", color: a, to: z, angle: 135 } })} />)}
              <button type="button" className="gf-chip" aria-pressed={b.bg?.kind === "glass"} onClick={() => set({ bg: { kind: "glass", color: "#ffffff" } })}>Vidrio</button>
              <button type="button" className="gf-chip" aria-pressed={!b.bg} onClick={() => set({ bg: undefined })}>{glassLabel ?? "Como mi globo"}</button>
            </div>
            <Label>Marco</Label>
            <Chips items={FRAMES} value={b.frame ?? "none"} onPick={id => set({ frame: id })} />
            {b.frame && b.frame !== "none" && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 8 }}>
                {FRAME_COLORS.map(c => <Swatch key={c} bg={c} on={(b.frameColor ?? "#ff5fd2") === c} onClick={() => set({ frameColor: c })} />)}
                {b.frame === "spin" && FRAME_COLORS.map(c => <Swatch key={"2" + c} small bg={c} on={(b.frameColor2 ?? "#8a7bff") === c} onClick={() => set({ frameColor2: c })} />)}
              </div>
            )}
            <Label>Esquinas</Label>
            <Chips items={[{ id: "bubble", label: "Globo" }, { id: "round", label: "Redondas" }, { id: "square", label: "Rectas" }]} value={b.shape ?? "bubble"} onPick={id => set({ shape: id as Box["shape"] })} />
            {(b.shape ?? "bubble") !== "square" && (
              <input type="range" min={4} max={28} value={b.radius ?? 16} onChange={e => set({ radius: +e.target.value })} aria-label="Redondez" style={{ width: "100%", marginTop: 8, accentColor: "#9ccc20" }} />
            )}
            <Label>Efectos (sutiles)</Label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {FX.map(f => {
                const on = !!b.fx?.includes(f.id);
                return <button key={f.id} type="button" className="gf-chip" aria-pressed={on} onClick={() => set({ fx: on ? b.fx?.filter(x => x !== f.id) : [...(b.fx ?? []), f.id] })}>{f.label}</button>;
              })}
              <button type="button" className="gf-chip" aria-pressed={!!b.shadow} onClick={() => set({ shadow: !b.shadow })}>Sombra</button>
            </div>
  </>;
}
