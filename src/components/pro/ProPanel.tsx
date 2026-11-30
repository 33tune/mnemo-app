"use client";
/**
 * Menú Pro (2026-11-30): everything a Pro / Founder customizes, in one place — computer: a dock (like Feed), opened
 * from its own pill next to Explorar · Feed; phone: the "Pro" tab. Saves as you go (set_pro_prefs; the player lives on
 * the card, written by the editor).
 */
import React, { useEffect, useRef, useState } from "react";
import { useMyPro, saveMyProPrefs, limitsOf, FOUNDER_BADGE, PRO_BADGE, serialLabel, type AvatarRing, type PostBox as Box, type ProPrefs } from "@/lib/pro";
import type { ProPlayer } from "@/types";
import { PostBox, RingAvatar, ProName } from "./ProBits";
import { useMe } from "@/hooks/useWall";
import { Avatar } from "@/components/wall/WallParts";
import GfThemeButton, { CloseGlyph } from "@/components/gf/GfThemeButton";
import { PETS } from "@/lib/pets";
import { PetWalk } from "./Pet";

export const PRO_PANEL_ID = "mnemo-pro-panel";
export const PRO_DOCK_W = 420;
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
const SKINS: { id: ProPlayer["skin"]; label: string }[] = [{ id: "wmp", label: "WMP 2003" }, { id: "ipod", label: "iPod" }, { id: "cassette", label: "Cassette" }];
const PLAYER_COLORS = ["#8da6cf", "#c9a6e8", "#8fd6a2", "#f3a3c7", "#2b2d33", "#f2f3f5", "#e0418c", "#f6c94b"];

export interface ProPanelProps {
  mode: "dock" | "screen";
  top?: number; right?: number; bottom?: number;
  onClose?: () => void;
  /** The card's player (editor only) and how to change it. */
  player?: ProPlayer;
  onPlayer?: (next: ProPlayer | undefined) => void;
  onUploadSong?: (file: File) => Promise<{ src: string; title: string } | null>;
}

export default function ProPanel(p: ProPanelProps) {
  const pro = useMyPro();
  const me = useMe();
  const [prefs, setPrefs] = useState<ProPrefs>(pro?.prefs ?? {});
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "error">("idle");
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
  const shell: React.CSSProperties = dock
    ? { position: "fixed", top: p.top ?? 14, right: p.right ?? 14, bottom: p.bottom ?? 14, width: `min(${PRO_DOCK_W}px, calc(100vw - 28px))`, borderRadius: 26, zIndex: 2147481050 }
    : { position: "fixed", inset: 0, bottom: p.bottom ?? 0, zIndex: 2147481050 };

  if (pro === undefined) return null;
  const founder = pro?.tier === "founder";
  const lim = limitsOf(pro?.tier);
  const box: Box = prefs.box ?? {};
  const setBox = (b: Partial<Box>) => change({ ...prefs, box: { ...box, ...b } });
  const ring = prefs.ring;
  const setRing = (r: Partial<AvatarRing> | null) => change({ ...prefs, ring: r === null ? undefined : { style: "gradient", ...ring, ...r } as AvatarRing });

  const preview = pro ? (
            <div style={{ padding: "22px 10px 16px", borderRadius: 14, background: "var(--gf-well)" }}>
            <div style={{ position: "relative" }}>
            {prefs.pet?.on && prefs.pet.kind && <PetWalk kind={prefs.pet.kind} on />}
            <PostBox box={prefs.card} defaultShape="round" base={{ display: "block", ...(prefs.card ? { padding: "10px 12px" } : null) }} inner={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
              <RingAvatar ring={founder ? ring : undefined} size={34}>{me ? <Avatar a={me} size={34} /> : <span style={{ width: 34, height: 34, display: "block", background: "#ccc" }} />}</RingAvatar>
              <div style={{ minWidth: 0 }}>
                <div style={{ font: `650 12.5px ${font}`, color: "var(--gf-ink)", marginBottom: 4 }}>
                  {founder && prefs.nameFx && me ? <ProName text={`@${me.handle}`} look={me.nameStyle} fallback={{}} /> : `@${me?.handle ?? "tu"}`}
                </div>
                <PostBox box={box} base={{ display: "inline-block", padding: "9px 13px", borderRadius: 16, background: "#16141c", color: "#fff", font: `500 15px ${font}`, lineHeight: 1.35 }}>
                  Así se ve tu post en el Feed y en los muros
                </PostBox>
              </div>
            </PostBox>
            </div>
            </div>
  ) : null;

  return (
    <section id={PRO_PANEL_ID} data-mnemo-ui="" data-export-skip="" aria-label="Pro" className="gf-win"
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}
      style={{ ...shell, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className={dock ? "gf-head" : "gf-head gf-head--phone"}>
        <h2 className="gf-title">Pro</h2>
        <span style={{ font: `500 12px ${font}`, color: "var(--gf-ink3)" }} aria-live="polite">
          {saved === "saving" ? "Guardando…" : saved === "done" ? "Guardado" : saved === "error" ? "No se pudo guardar" : ""}
        </span>
        <GfThemeButton />
        {p.onClose && <button type="button" className="gf-btn gf-btn--round" onClick={p.onClose} aria-label="Cerrar Pro" title="Cerrar"><CloseGlyph /></button>}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: `14px ${dock ? 16 : 12}px 28px`, overscrollBehavior: "contain", display: "grid", gap: 14, alignContent: "start" }}>
        {!pro ? <NotPro /> : <>
          {/* 1 · Your badge */}
          <div className="gf-group" style={{ padding: 14, display: "flex", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={founder ? FOUNDER_BADGE : PRO_BADGE} alt="" width={72} height={72} style={{ flex: "none" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ font: `700 17px ${font}`, color: "var(--gf-ink)" }}>{founder ? "Fundador" : "Pro"} {founder && pro.serial ? <span style={{ color: "#c8961a" }}>{serialLabel(pro.serial)}</span> : null}</div>
              <div style={{ font: `500 12.5px ${font}`, color: "var(--gf-ink2)", marginTop: 4, lineHeight: 1.45 }}>
                Posts de {lim.postChars} caracteres · {lim.images} imágenes · {lim.stickers} stickers · {lim.spaceMb} MB
              </div>
              <Toggle label="Mostrar mi insignia" on={!prefs.badgeHidden} onChange={v => change({ ...prefs, badgeHidden: v ? undefined : true })} />
            </div>
          </div>

          {/* 2 · The post box */}
          <Section title="Tu globo">
            {preview}
            <BoxFields b={box} set={setBox} />
            <button type="button" className="gf-btn gf-btn--pill" style={{ marginTop: 12 }} onClick={() => change({ ...prefs, box: undefined })}>Volver a mi globo normal</button>
          </Section>

          {/* 2b · The whole post's box */}
          <Section title="Tu caja (todo el post)">
            {preview}
            <BoxFields b={prefs.card ?? {}} set={c => change({ ...prefs, card: { shape: "round", ...prefs.card, ...c } })} glassLabel="Sin fondo" />
            <button type="button" className="gf-btn gf-btn--pill" style={{ marginTop: 12 }} onClick={() => change({ ...prefs, card: undefined })}>Sin caja</button>
          </Section>

          {/* 3 · Founder: name + ring */}
          <Section title="Nombre y anillo" note={founder ? undefined : "Solo Fundador"}>
            <div style={{ opacity: founder ? 1 : 0.45, pointerEvents: founder ? undefined : "none" }}>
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
          </Section>

          {/* 4 · Retro player (editor only: it lives on your card) */}
          {p.onPlayer && <PlayerSection player={p.player} onPlayer={p.onPlayer} onUploadSong={p.onUploadSong} maxSongs={lim.songs} songMb={lim.songMb} />}

          {/* 5 · Pet */}
          <Section title="Mascota">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="gf-chip" aria-pressed={!prefs.pet?.on} onClick={() => change({ ...prefs, pet: undefined })}>Ninguna</button>
              {PETS.map(pet => (
                <button key={pet.id} type="button" className="gf-chip" aria-pressed={prefs.pet?.on !== false && prefs.pet?.kind === pet.id}
                  onClick={() => change({ ...prefs, pet: { kind: pet.id, on: true } })} style={{ height: 40, gap: 8 }}>
                  <span aria-hidden style={{ width: 32, height: 32, background: `url(${pet.sheet}) 0 0 / ${pet.cols * 32}px auto no-repeat`, imageRendering: "pixelated" }} />{pet.label}
                </button>
              ))}
            </div>
            <Note>Camina por tu sala y se sienta arriba de tus posts. Nunca tapa nada.</Note>
          </Section>
        </>}
      </div>
    </section>
  );
}

function PlayerSection({ player, onPlayer, onUploadSong, maxSongs, songMb }: {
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

function NotPro() {
  return (
    <div className="gf-group" style={{ padding: 18, textAlign: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={PRO_BADGE} alt="" width={96} height={96} />
      <div style={{ font: `700 18px ${font}`, marginTop: 8 }}>myLand Pro</div>
      <div style={{ font: `500 13px ${font}`, color: "var(--gf-ink2)", marginTop: 6, lineHeight: 1.5 }}>
        Tu caja del post con marcos y efectos, fuentes góticas, posts más largos, más imágenes y stickers, reproductor retro y una mascota. Muy pronto.
      </div>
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
