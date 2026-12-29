"use client";
/**
 * Menú Pro (2026-11-30): everything a Pro / Founder customizes, in one place — computer: a dock (like Feed), opened
 * from its own pill next to Explorar · Feed; phone: the "Pro" tab. Saves as you go (set_pro_prefs; the player lives on
 * the card, written by the editor).
 */
import React, { useEffect, useRef, useState } from "react";
import { useDragWindow } from "@/lib/useDragWindow";
import { roomPetsOf } from "@/lib/proCore";
import { useMyPro, saveMyProPrefs, limitsOf, FOUNDER_BADGE, PRO_BADGE, serialLabel, MAX_SAVED, newId, lookIsEmpty,
  type AvatarRing, type ProPrefs, type PostLook, type PostDeco } from "@/lib/pro";
import type { ProPlayer } from "@/types";
import { PostBox, RingAvatar, ProName } from "./ProBits";
import { useMe, usePostStyle } from "@/hooks/useWall";
import { cleanPostStyle, type PostStyle } from "@/lib/wall";
import { Avatar } from "@/components/wall/WallParts";
import { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PETS, MAX_ROOM_PETS } from "@/lib/pets";
import { LookFrame, DecoRow, lookInk } from "./Look";
import { Tile } from "./Maker";
import { SamplePost, PRO_PERKS_SHORT } from "./ProShowcase";
import { priceLabel } from "@/lib/paddle";
import { CREEM_ON } from "@/lib/payProvider";
import { MisSalas, type PresetActions } from "./MisSalas";
import { OPEN_POST_DESIGNER } from "@/lib/postDesign";
import SideScroll from "@/components/ui/SideScroll";
import { BADGES_ON } from "@/lib/badges";

export const PRO_PANEL_ID = "mnemo-pro-panel";
export const PRO_DOCK_W = 460;
const font = "var(--gf-font)";

const FRAME_COLORS = ["#ff5fd2", "#c6f432", "#5fe1ff", "#ffffff", "#ffd24a", "#ff453a", "#8a7bff", "#000000"];
const RINGS: { id: AvatarRing["style"]; label: string }[] = [{ id: "gradient", label: "Degradé" }, { id: "glow", label: "Brillo" }, { id: "neon", label: "Neón" }, { id: "gold", label: "Oro" }];
const SKINS: { id: ProPlayer["skin"]; label: string }[] = [{ id: "wmp", label: "WMP 2003" }, { id: "ipod", label: "iPod" }, { id: "cassette", label: "Cassette" }, { id: "bb", label: "BlackBerry" }, { id: "min", label: "Minimalista" }];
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
  /** MyLand OS (Etapa 3a): the Estudio's Sala opens it on Mascota / Mis salas. */
  initialTab?: "mascota" | "salas" | "perfil";
  /** Insignias (2026-12-28): tienen su propio menú; aquí queda solo lo de Fundador (nombre y anillo de la foto). */
  badgesOn?: boolean;
}

type Tab = "posts" | "mascota" | "perfil" | "musica" | "salas";

export default function ProPanel(p: ProPanelProps) {
  const pro = useMyPro();
  const badgesOn = p.badgesOn ?? BADGES_ON;
  const me = useMe();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
  // Diseñar post (2026-12-09): caja, globo, blinkies, mascota del post y presets pasaron a «Diseñar post»; acá queda un acceso.
  const [tab, setTab] = useState<Tab>(p.initialTab === "salas" && !p.widgetsOn ? "posts" : p.initialTab === "mascota" && p.widgetsOn ? "posts" : p.initialTab ?? "posts");
  const timer = useRef<number | null>(null);
  useEffect(() => { if (pro) setPrefs(pro.prefs); }, [pro]);
  const change = (next: ProPrefs) => {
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
  const deco: PostDeco = look.deco ?? { items: [], size: 1, place: "below" };
  const ring = prefs.ring;
  const setRing = (r: Partial<AvatarRing> | null) => change({ ...prefs, ring: r === null ? undefined : { style: "gradient", ...ring, ...r } as AvatarRing });
  const TABS: { id: Tab; label: string }[] = [
    { id: "posts", label: "Posts" },
    ...(p.widgetsOn ? [] : [{ id: "mascota" as Tab, label: "Mascotas de sala" }]),
    ...(p.widgetsOn ? [{ id: "salas" as Tab, label: "Mis salas" }] : []),
    ...(!badgesOn ? [{ id: "perfil" as Tab, label: "Insignia" }] : pro?.tier === "founder" ? [{ id: "perfil" as Tab, label: "Nombre y foto" }] : []),
    ...(p.onPlayer && !p.widgetsOn ? [{ id: "musica" as Tab, label: "Música" }] : []),
  ];

  return (
    <section ref={drag.ref as React.RefObject<HTMLElement>} id={PRO_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Estudio Pro" className="gf-win ml-glasswin"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, ...drag.style, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className={dock ? "gf-head" : "gf-head gf-head--phone"} {...drag.headProps}>
        <h2 className="gf-title">Estudio Pro</h2>
        <span style={{ font: `500 12px ${font}`, color: "var(--gf-ink3)" }} aria-live="polite">
          {saved === "saving" ? "Guardando…" : saved === "done" ? "Guardado" : saved === "error" ? "No se pudo guardar" : ""}
        </span>
        {p.onClose && <button type="button" className="ml-btn ml-btn--primary ml-pro__done" onClick={p.onClose} aria-label="Cerrar Estudio Pro" title="Cerrar">Listo</button>}
      </div>

      {!pro ? <div style={{ padding: 16, overflowY: "auto" }}>
        <button type="button" className="ml-btn ml-btn--primary" onClick={() => { p.onClose?.(); window.dispatchEvent(new Event(OPEN_POST_DESIGNER)); }}
          style={{ width: "100%", height: 46, marginBottom: 12, font: `700 15px ${font}` }}>Diseñar post · pruébalo</button>
        <NotPro />{p.widgetsOn && <div style={{ marginTop: 16 }}><Label>Mis salas</Label><MisSalas locked /></div>}</div> : <>
        {/* Prototipo Etapa 7: pestañas de carpeta sobre el vidrio, cada una con su marca PRO. */}
        <SideScroll wrapClass="ml-protabs-wrap" active={tab} role="tablist" aria-label="Herramientas" className="ml-protabs">
          {TABS.map(t => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} className="ml-protab" onClick={() => setTab(t.id)}>
              {t.label}<span className="ml-protab__pro" aria-hidden>PRO</span>
            </button>
          ))}
        </SideScroll>
        <div className="ml-pro__body">
        {/* The post, live, always in view */}
        <div style={{ padding: `12px ${dock ? 12 : 10}px 0` }}>
          <div className="ml-pro__preview">
            <div className="ml-pro__label">Así se ve tu post</div>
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

        <div role="tabpanel" style={{ flex: 1, overflowY: "auto", padding: `10px ${dock ? 16 : 12}px 28px`, overscrollBehavior: "contain" }}>
          {tab === "posts" ? (
            <>
              <button type="button" className="ml-btn ml-btn--primary" onClick={() => { p.onClose?.(); window.dispatchEvent(new Event(OPEN_POST_DESIGNER)); }}
                style={{ width: "100%", height: 46, font: `700 15px ${font}` }}>Diseñar post</button>
              <Note>Estilos, colores, letra, efectos, blinkies y mascotas: todo en la misma pantalla donde escribes. Puedes guardar hasta 3 estilos.</Note>
              <Label>Tus diseños guardados</Label>
              <Presets prefs={prefs} look={look} change={change} />
            </>
          ) : tab === "mascota" ? (
            <>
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
              <Note>Caminan por abajo de tu sala. Toca o haz clic en cualquier parte de la sala y una de ellas va hacia ahí. Las mascotas de tus posts están en «Diseñar post».</Note>
            </>
          ) : tab === "perfil" ? (
            <>
              {!badgesOn && <><div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={founder ? FOUNDER_BADGE : PRO_BADGE} alt="" width={64} height={64} style={{ flex: "none" }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ font: `700 17px ${font}`, color: "var(--gf-ink)" }}>{founder ? "Fundador" : "Pro"} {founder && pro.serial ? <span style={{ color: "#c8961a" }}>{serialLabel(pro.serial)}</span> : null}</div>
                  <div style={{ font: `500 12.5px ${font}`, color: "var(--gf-ink2)", marginTop: 4, lineHeight: 1.45 }}>
                    Posts de {lim.postChars} caracteres · {lim.images} imágenes · {lim.stickers} stickers · {lim.spaceMb} MB
                  </div>
                </div>
              </div>
              <Toggle label="Mostrar mi insignia" on={!prefs.badgeHidden} onChange={v => change({ ...prefs, badgeHidden: v ? undefined : true })} /></>}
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
                  <input type="range" min={2} max={5} value={ring.width ?? 3} onChange={e => setRing({ width: +e.target.value })} aria-label="Grosor del anillo" style={{ width: "100%", accentColor: "var(--ml-focus, #f5f5f7)" }} />
                </>}
              </div>
            </>
          ) : tab === "salas" ? (
            <MisSalas actions={p.presets} />
          ) : p.onPlayer ? (
            <PlayerSection player={p.player} onPlayer={p.onPlayer} onUploadSong={p.onUploadSong} maxSongs={lim.songs} songMb={lim.songMb} />
          ) : null}
        </div>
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

function Presets({ prefs, look, change }: { prefs: ProPrefs; look: PostLook; change: (n: ProPrefs) => void }) {
  const presets = prefs.saved ?? [];
  const [name, setName] = useState("");
  const ps = usePostStyle();
  const save = () => {
    const n = name.trim() || `Diseño ${presets.length + 1}`;
    const id = newId();
    change({ ...prefs, active: id, saved: [...presets, { id, name: n.slice(0, 24), look: { ...look, style: cleanPostStyle(ps.style) } }].slice(0, MAX_SAVED) });
    setName("");
  };
  return (
    <>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={name} onChange={e => setName(e.target.value.replace(/[<>]/g, ""))} maxLength={24} placeholder={`Diseño ${presets.length + 1}`}
          aria-label="Nombre del preset" className="gf-field" style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 12, padding: "0 14px", font: `600 15px ${font}` }} />
        <button type="button" className="gf-btn gf-btn--pill gf-btn--lima" disabled={lookIsEmpty(look) || presets.length >= MAX_SAVED} onClick={save} style={{ height: 44 }}>Guardar este diseño</button>
      </div>
      <Note>Al escribir un post eliges uno con un toque. Cada post guarda el suyo: cambiar un preset no toca lo que ya publicaste.</Note>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginTop: 12 }}>
        {presets.map(pr => (
          <div key={pr.id} style={{ borderRadius: 14, padding: 8, background: "var(--gf-well)", boxShadow: prefs.active === pr.id ? "inset 0 0 0 2px var(--ml-focus, #f5f5f7)" : undefined }}>
            <button type="button" onClick={() => { const { style: st, ...rest } = pr.look; if (st) ps.setStyle(cleanPostStyle(st as PostStyle)); change({ ...prefs, plain: undefined, active: pr.id, look: rest }); }} aria-label={`Usar ${pr.name}`}
              style={{ display: "block", width: "100%", border: "none", padding: 6, borderRadius: 10, cursor: "pointer", background: "#16141c", textAlign: "left", maxHeight: 120, overflow: "hidden" }}>
              <LookFrame look={pr.look} handle="tu" live={false} compact>
                <PostBox box={pr.look.box} base={{ display: "inline-block", padding: "5px 9px", borderRadius: 12, borderTopLeftRadius: 4, background: "#2a2733", color: "#fff", font: `500 12px ${font}` }}>Hola</PostBox>
                {pr.look.deco && <DecoRow deco={{ ...pr.look.deco, size: 1 }} live={false} />}
              </LookFrame>
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6 }}>
              <input value={pr.name} maxLength={24} aria-label="Nombre" className="gf-field"
                onChange={e => change({ ...prefs, saved: presets.map(x => (x.id === pr.id ? { ...x, name: e.target.value.replace(/[<>]/g, "") } : x)) })}
                style={{ flex: 1, minWidth: 0, height: 30, borderRadius: 8, padding: "0 8px", font: `600 13px ${font}` }} />
              <button type="button" className="gf-btn gf-btn--round" aria-label={`Actualizar ${pr.name} con el diseño actual`} title="Actualizar con el diseño actual"
                onClick={() => change({ ...prefs, saved: presets.map(x => (x.id === pr.id ? { ...x, look: { ...look, style: cleanPostStyle(ps.style) } } : x)) })} style={{ width: 30, height: 30 }}>↻</button>
              <button type="button" className="gf-btn gf-btn--round" aria-label={`Borrar ${pr.name}`} title="Borrar"
                onClick={() => change({ ...prefs, saved: presets.filter(x => x.id !== pr.id) })} style={{ width: 30, height: 30 }}><CloseGlyph /></button>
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
      <input type="range" min={70} max={140} value={Math.round((pl.scale ?? 1) * 100)} onChange={e => set({ scale: +e.target.value / 100 })} aria-label="Tamaño del reproductor" style={{ width: "100%", accentColor: "var(--ml-focus, #f5f5f7)" }} />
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

/** Not Pro yet (2026-12-01): the subscription — what you get, the two plans, and a button to /store. */
function NotPro() {
  const plan = (tier: "pro" | "founder", name: string, gold?: boolean) => (
    <a href="/store?from=studio#planes" style={{ flex: 1, textDecoration: "none", color: "var(--gf-ink)", padding: "12px 10px", borderRadius: 14, textAlign: "center",
      border: `1.5px solid ${gold ? "#e8c468" : "rgba(255,255,255,.35)"}`, background: gold ? "rgba(232,196,104,.08)" : "rgba(255,255,255,.05)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={gold ? FOUNDER_BADGE : PRO_BADGE} alt="" width={40} height={40} />
      <div style={{ font: `700 14px ${font}`, marginTop: 4 }}>{name}</div>
      <div style={{ font: `500 12px ${font}`, color: "var(--gf-ink2)" }}>{priceLabel(tier, "es")} USD/mes</div>
    </a>
  );
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="gf-group" style={{ padding: 14, textAlign: "center", background: "radial-gradient(100% 80% at 50% 0%, rgba(232,180,58,.20), transparent 70%), #121316", color: "#f5f3f7" }}>
        <div style={{ font: `300 28px ${font}`, letterSpacing: "-.03em" }}>myLand <b style={{ fontWeight: 800, color: "#E8B43A" }}>PRO</b></div>
        <div style={{ font: `500 12.5px ${font}`, color: "rgba(245,243,247,.7)", margin: "2px 0 12px" }}>Así pueden verse tus posts</div>
        <div style={{ textAlign: "left" }}><SamplePost i={0} /></div>
      </div>
      <div className="gf-group" style={{ padding: 14 }}>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 7 }}>
          {PRO_PERKS_SHORT.map(x => (
            <li key={x.es} style={{ display: "flex", gap: 9, alignItems: "center", font: `500 13px ${font}`, color: "var(--gf-ink)" }}>
              <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden style={{ flex: "0 0 auto" }}><circle cx="9" cy="9" r="9" fill="#E8B43A" /><path d="M5 9.3l2.6 2.5L13 6.4" fill="none" stroke="#1b2400" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {x.es}
            </li>
          ))}
        </ul>
      </div>
      <div style={{ display: "flex", gap: 8 }}>{plan("pro", "Pro")}{!CREEM_ON && plan("founder", "Fundador", true)}</div>
      <a href="/store?from=studio" className="gf-btn" style={{ height: 46, justifyContent: "center", background: "var(--ml-btn-pri, #fff)", color: "var(--ml-accent-ink, #121015)", font: `800 15px ${font}`, textDecoration: "none", borderRadius: 999 }}>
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
    boxShadow: on ? "0 0 0 2px var(--gf-group, #fff), 0 0 0 4px var(--ml-focus, #f5f5f7)" : "inset 0 0 0 1px rgba(0,0,0,.18)" }} />;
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
        font: `600 15px ${font}`, color: "var(--gf-ink)", boxShadow: open ? "0 0 0 2px var(--ml-focus, #f5f5f7), 0 8px 22px rgba(0,0,0,.25)" : undefined }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={PRO_BADGE} alt="" width={36} height={36} />Pro
    </button>
  );
}
