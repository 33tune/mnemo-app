"use client";
/**
 * Vitrina de /store (2026-12-21, estilo guns.lol; PlanShowcase, no confundir con ProShowcase del panel Pro): 5 cuadros que se prueban con un toque, hechos con los componentes
 * reales — la card (ProfileCard) con sus efectos, la insignia, el reproductor (RetroPlayer, con una canción generada en
 * el navegador), las mascotas (PetWalk) y el contador de visitas (StatsRow). Va abajo de los planes.
 * Nada pide a Supabase: la foto de muestra es el zorrito.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import ProfileCard from "@/components/canvas/ProfileCard";
import StatsRow from "@/components/canvas/StatsRow";
import RetroPlayer from "@/components/pro/RetroPlayer";
import { PetWalk } from "@/components/pro/Pet";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { PETS } from "@/lib/pets";
import type { Lang } from "@/lib/i18n/lang";
import type { ProfileCardData, ProPlayer } from "@/types";
import SideScroll from "@/components/ui/SideScroll";

type DemoFx = "none" | "holo" | "glitter" | "aura";

const FX: Record<DemoFx, ProfileCardData["effects"]> = {
  none: {},
  holo: { holo: { enabled: true, style: "rainbow", intensity: 0.85, idle: true }, glare: { enabled: true, intensity: 0.6 } },
  glitter: { glitter: { enabled: true, color: "rainbow", amount: 0.8, scope: "card" }, strass: { enabled: true, color: "crystal" } },
  aura: { aura: { enabled: true, palette: "neon", intensity: 0.9, pulse: true }, dust: { enabled: true, amount: 0.6, layer: "front" } },
};

const CARD_W = 240, CARD_H = 336;
const AVATAR = "/mascot/fox-alert.webp";
const PET_EN: Record<string, string> = { fox: "Fox", fairy: "Fairy", bat: "Bat", crow: "Crow", mochi: "Mochi" };
const noop = () => {};

/** La card real achicada: la de quien mira, si ya tiene una publicada (`own`); si no, una de muestra. Entra siempre en el mismo lugar. */
export function DemoCard({ fx, scale, lang, own }: { fx: DemoFx; scale: number; lang: Lang; own?: ProfileCardData | null }) {
  const card = useMemo<ProfileCardData>(() => (own ? { ...own, x: 0, y: 0, rotation: 0, effects: { textRoles: own.effects?.textRoles, ...FX[fx] } } : {
    id: "showcase-card", x: 0, y: 0, w: CARD_W, h: CARD_H, zIndex: 1, layer: 2, depth: 0.5, rotation: 0, format: "vertical",
    pfpAnchorX: 0.5, pfpAnchorY: 0.2, photo: AVATAR, name: "luna", handle: "luna",
    status: lang === "es" ? "dibujo y escucho vinilos" : "drawing and spinning vinyl",
    photoX: 50, photoY: 34, textX: 50, textY: 72, photoSize: "md", pfpSizePx: 112, textAlign: "center", nameFontSize: 27, nameFontWeight: 800, statusFont: "Inter", statusFontSize: 13,
    bgColor: "#1B1440", bgImage: "/temas/bg_noche.webp", nameColor: "#FFFFFF",
    contactLinks: ["instagram.com", "open.spotify.com", "discord.gg"].map((site, i) => ({ id: `l${i}`, platform: ["instagram", "spotify", "discord"][i], url: `https://${site}/x` })), borderRadius: 22, opacity: 1, isPublic: true,
    effects: FX[fx],
  } as unknown as ProfileCardData), [fx, lang, own]);
  const w = card.w || CARD_W, h = card.h || CARD_H, k = scale * Math.min(CARD_W / w, CARD_H / h);
  return (
    <div style={{ width: w * k, height: h * k, position: "relative" }} onClickCapture={e => { e.preventDefault(); e.stopPropagation(); }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, transform: `scale(${k})`, transformOrigin: "0 0" }}>
        <ProfileCard key={fx} card={card} isSel={false} draggingId={null} parallaxTransform="none"
          onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} />
      </div>
    </div>
  );
}

/** Una canción de prueba hecha en el navegador (un arpegio de 8 s): el reproductor real suena sin bajar nada. */
function demoSongUrl(): string {
  const rate = 22050, secs = 8, n = rate * secs;
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 698.46, 880, 698.46, 587.33, 493.88];
  const step = rate / 4;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / step), t = (i % step) / step, f = notes[k % notes.length];
    const env = Math.min(1, t * 30) * Math.pow(1 - t, 2);
    const s = (Math.sin(2 * Math.PI * f * i / rate) > 0 ? 1 : -1) * 0.5 + Math.sin(2 * Math.PI * f * 0.5 * i / rate) * 0.5;
    v.setInt16(44 + i * 2, s * env * 0.18 * 32767, true);
  }
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function Chips<T extends string>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="pv-chips" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}
    </div>
  );
}

function Tile({ title, plan, big, children, chips }: { title: string; plan: "premium" | "pro"; big?: boolean; children: React.ReactNode; chips?: React.ReactNode }) {
  return (
    <article className="pv-tile" data-plan={plan} data-big={big || undefined}>
      <div className="pv-tile__stage">{children}</div>
      <div className="pv-tile__foot">
        <b>{title}</b>
        <span className={`pv-tile__plan pv-tile__plan--${plan}`}>{plan === "pro" ? "Pro" : "Premium"}</span>
      </div>
      {chips}
    </article>
  );
}

function HoloTile({ lang, own }: { lang: Lang; own?: ProfileCardData | null }) {
  const es = lang === "es";
  const [fx, setFx] = useState<DemoFx>("holo");
  return (
    <Tile big title={own ? (es ? "Tu card, con efectos" : "Your card, with effects") : es ? "Efectos de card" : "Card effects"} plan="premium"
      chips={<Chips<DemoFx> label={es ? "Efecto" : "Effect"} value={fx} onPick={setFx} options={[["holo", "Holo"], ["glitter", "Glitter"], ["aura", "Aura"], ["none", es ? "Sin" : "None"]]} />}>
      <DemoCard fx={fx} scale={1.12} lang={lang} own={own} />
    </Tile>
  );
}

function BadgeTile({ lang }: { lang: Lang }) {
  const es = lang === "es";
  const [on, setOn] = useState(true);
  return (
    <Tile title={es ? "Insignia verificada" : "Verified badge"} plan="premium"
      chips={<Chips label={es ? "Insignia" : "Badge"} value={on ? "on" : "off"} onPick={v => setOn(v === "on")} options={[["on", es ? "Con" : "On"], ["off", es ? "Sin" : "Off"]]} />}>
      <button type="button" className="pv-badge" onClick={() => setOn(o => !o)} aria-pressed={on}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={AVATAR} alt="" width={56} height={56} />
        <span className="pv-badge__who">
          <b>@luna {on && <span key="b" className="pv-pop"><PremiumBadge size={18} title={null} /></span>}</b>
          <small>{es ? "en tu perfil, el Feed y Explorar" : "on your profile, the Feed and Explore"}</small>
        </span>
      </button>
    </Tile>
  );
}

function PlayerTile({ lang }: { lang: Lang }) {
  const es = lang === "es";
  const [skin, setSkin] = useState<ProPlayer["skin"]>("ipod");
  const [src, setSrc] = useState("");
  useEffect(() => { const u = demoSongUrl(); setSrc(u); return () => URL.revokeObjectURL(u); }, []);
  const player = useMemo<ProPlayer>(() => ({ on: true, skin, compact: false, loop: "one",
    tracks: src ? [{ src, title: es ? "Canción de prueba" : "Demo song", artist: "myLand" }] : [] }), [skin, src, es]);
  return (
    <Tile title={es ? "Reproductor de música" : "Music player"} plan="pro"
      chips={<Chips<ProPlayer["skin"]> label={es ? "Reproductor" : "Player"} value={skin} onPick={setSkin} options={[["ipod", "iPod"], ["wmp", "WMP"], ["cassette", "Cassette"]]} />}>
      <div style={{ transform: `scale(${skin === "wmp" ? 0.66 : 0.62})` }}><RetroPlayer player={player} owner="luna" /></div>
    </Tile>
  );
}

function PetsTile({ lang }: { lang: Lang }) {
  const es = lang === "es";
  const [kind, setKind] = useState(PETS[0].id);
  return (
    <Tile title={es ? "Mascotas" : "Pets"} plan="pro"
      chips={<Chips label={es ? "Mascota" : "Pet"} value={kind} onPick={setKind} options={PETS.map(p => [p.id, es ? p.label : PET_EN[p.id] ?? p.label] as [string, string])} />}>
      <div className="pv-petpost">
        <PetWalk key={kind} kind={kind} on />
        <b>@luna</b>
        <p>{es ? "hoy estrené mi sala nueva" : "just opened my new room"}</p>
      </div>
    </Tile>
  );
}

/** El contador sube cuando el cuadro aparece en pantalla (y otra vez con «Ver otra vez»). */
function ViewsTile({ lang }: { lang: Lang }) {
  const es = lang === "es";
  const ref = useRef<HTMLDivElement>(null);
  const [views, setViews] = useState(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || run > 0) return;
    const io = new IntersectionObserver(es2 => { if (es2.some(e => e.isIntersecting)) { setRun(1); io.disconnect(); } });
    io.observe(el);
    return () => io.disconnect();
  }, [run]);
  useEffect(() => {
    if (!run) return;
    let v = 0;
    const id = window.setInterval(() => { v = Math.min(1284, v + 37 + Math.round(Math.random() * 30)); setViews(v); if (v >= 1284) window.clearInterval(id); }, 40);
    return () => window.clearInterval(id);
  }, [run]);
  const fav = { count: 96, liked: false, canLike: false, signedOut: false, toggle: noop };
  return (
    <Tile title={es ? "Contador de visitas" : "Visit counter"} plan="premium"
      chips={<Chips label={es ? "Contador" : "Counter"} value="x" onPick={() => setRun(r => r + 1)} options={[["again", es ? "Ver otra vez" : "Play again"]]} />}>
      <div className="pv-views" ref={ref}>
        <StatsRow views={views} fav={fav} comments={12} interactive={false} style={{ font: "700 15px var(--f-body)", color: "#fff", gap: 10 }} />
        <small>{es ? "visitas y favoritos, en tu card" : "visits and favorites, on your card"}</small>
      </div>
    </Tile>
  );
}

export function PlanShowcase({ lang, own }: { lang: Lang; own?: ProfileCardData | null }) {
  const es = lang === "es";
  return (
    <section className="pv-wrap" aria-labelledby="pv-title">
      <h2 id="pv-title" className="sto-h2">{es ? "Pruébalo antes de pagar" : "Try it before you pay"}</h2>
      <SideScroll className="pv-grid">
        <HoloTile lang={lang} own={own} /><BadgeTile lang={lang} /><ViewsTile lang={lang} /><PlayerTile lang={lang} /><PetsTile lang={lang} />
      </SideScroll>
    </section>
  );
}
