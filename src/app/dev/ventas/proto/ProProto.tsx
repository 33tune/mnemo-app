"use client";
/**
 * PROTOTIPO de /pro estilo vitrina (2026-12-21): arriba, 5 miniaturas que se prueban con un toque, hechas con los
 * componentes reales (la card con sus efectos, la insignia, el reproductor, las mascotas y el contador); después los 3
 * planes propuestos y la tabla. Look de la «hoja de planes» (sales.css). Nada compra: es para aprobar.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Fox, HandCheck, Sparkle } from "@/components/sales/Fox";
import { Marked } from "@/components/sales/SaleWindow";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import RetroPlayer from "@/components/pro/RetroPlayer";
import { PetWalk } from "@/components/pro/Pet";
import StatsRow from "@/components/canvas/StatsRow";
import { PETS } from "@/lib/pets";
import { PRO_BADGE } from "@/lib/proCore";
import type { ProPlayer } from "@/types";
import { DemoCard, type DemoFx } from "./DemoCard";
import { PROTO_COMPARE, PROTO_PLANS, PROTO_PRICE, type ProtoPlanId } from "./protoPlans";

/* ── Una canción de prueba hecha en el navegador (un arpegio corto): el reproductor real suena sin subir nada ── */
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

function Chips<T extends string>({ value, options, onPick }: { value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="px-chips" role="group">
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}
    </div>
  );
}

function Tile({ title, plan, children, chips }: { title: string; plan: "premium" | "pro"; children: React.ReactNode; chips?: React.ReactNode }) {
  return (
    <article className="px-tile" data-plan={plan}>
      <div className="px-tile__stage">{children}</div>
      <div className="px-tile__foot">
        <b>{title}</b>
        <span className={`px-tile__plan px-tile__plan--${plan}`}>{plan === "pro" ? "Pro" : "Premium"}</span>
      </div>
      {chips}
    </article>
  );
}

function HoloTile() {
  const [fx, setFx] = useState<DemoFx>("holo");
  return (
    <Tile title="Efectos holo" plan="premium" chips={<Chips<DemoFx> value={fx} onPick={setFx} options={[["holo", "Holo"], ["glitter", "Glitter"], ["aura", "Aura"], ["none", "Sin"]]} />}>
      <DemoCard fx={fx} scale={0.62} />
    </Tile>
  );
}

function BadgeTile() {
  const [on, setOn] = useState(true);
  return (
    <Tile title="Insignia verificada" plan="premium" chips={<Chips value={on ? "on" : "off"} onPick={v => setOn(v === "on")} options={[["on", "Con"], ["off", "Sin"]]} />}>
      <button type="button" className="px-badgedemo" onClick={() => setOn(o => !o)} aria-pressed={on}>
        <img src="/landing/avatar-pink.webp" alt="" width={56} height={56} />
        <span className="px-badgedemo__who">
          <b>@luna {on && <span key="b" className="px-pop"><PremiumBadge size={18} title={null} /></span>}</b>
          <small>en tu perfil, el Feed y Explorar</small>
        </span>
      </button>
    </Tile>
  );
}

function PlayerTile() {
  const [skin, setSkin] = useState<ProPlayer["skin"]>("ipod");
  const [src, setSrc] = useState("");
  useEffect(() => { const u = demoSongUrl(); setSrc(u); return () => URL.revokeObjectURL(u); }, []);
  const player = useMemo<ProPlayer>(() => ({ on: true, skin, compact: false, loop: "one",
    tracks: src ? [{ src, title: "Canción de prueba", artist: "myLand" }] : [] }), [skin, src]);
  const scale = skin === "ipod" ? 0.62 : skin === "cassette" ? 0.62 : 0.66;
  return (
    <Tile title="Reproductor de música" plan="pro" chips={<Chips<ProPlayer["skin"]> value={skin} onPick={setSkin} options={[["ipod", "iPod"], ["wmp", "WMP"], ["cassette", "Cassette"]]} />}>
      <div style={{ transform: `scale(${scale})` }}><RetroPlayer player={player} owner="luna" /></div>
    </Tile>
  );
}

function PetsTile() {
  const [kind, setKind] = useState(PETS[0].id);
  return (
    <Tile title="Mascotas" plan="pro" chips={<Chips value={kind} onPick={setKind} options={PETS.map(p => [p.id, p.label] as [string, string])} />}>
      <div className="px-petpost">
        <PetWalk key={kind} kind={kind} on />
        <b>@luna</b>
        <p>hoy estrené mi sala nueva</p>
      </div>
    </Tile>
  );
}

function ViewsTile() {
  const [views, setViews] = useState(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    let v = 0;
    const id = window.setInterval(() => { v = Math.min(1284, v + 37 + Math.round(Math.random() * 30)); setViews(v); if (v >= 1284) window.clearInterval(id); }, 40);
    return () => window.clearInterval(id);
  }, [run]);
  const fav = { count: 96, liked: false, canLike: false, signedOut: false, toggle: () => {} };
  return (
    <Tile title="Contador de visitas" plan="pro" chips={<Chips value="x" onPick={() => setRun(r => r + 1)} options={[["y", "Ver otra vez"]]} />}>
      <div className="px-views">
        <StatsRow views={views} fav={fav} comments={12} interactive={false} style={{ font: "700 15px var(--f-body)", color: "#fff", gap: 10 }} />
        <small>visitas de tu perfil, en tu card</small>
      </div>
    </Tile>
  );
}

function PlanCard({ id, featured, onBuy }: { id: ProtoPlanId; featured: boolean; onBuy: (id: ProtoPlanId) => void }) {
  const p = PROTO_PLANS.find(x => x.id === id)!;
  return (
    <article className={`px-pcard px-pcard--${id}`} data-featured={featured ? "" : undefined}>
      <header>
        {id === "premium" ? <PremiumBadge size={24} title={null} /> : id === "pro" ? <img src={PRO_BADGE} alt="" width={24} height={24} /> : null}
        <h3>{p.name}</h3>
        <span className="px-pcard__kind">{id === "premium" ? "para siempre" : id === "pro" ? "suscripción" : "siempre"}</span>
      </header>
      <p className="px-pcard__price"><b>{p.price}</b><span>{p.per}</span></p>
      <p className="px-pcard__pitch">{p.pitch}</p>
      <ul>{p.perks.map(x => <li key={x}><HandCheck className="px-pcard__check" />{x}</li>)}</ul>
      {id !== "free" && (
        <button type="button" className={`sh-btn sh-btn--${id} sh-btn--big`} onClick={() => onBuy(id)}>
          <Sparkle className="sh-btn__spark" />
          <span>{id === "premium" ? `Desbloquear ahora · ${PROTO_PRICE.premium} USD` : `Suscribirme · ${PROTO_PRICE.pro} USD/mes`}</span>
        </button>
      )}
      {id === "premium" && <p className="px-fine">Pago único · Incluye {PROTO_PRICE.days} días de Pro gratis, luego {PROTO_PRICE.pro} USD/mes</p>}
      {id === "pro" && <p className="px-fine">Se suma a Premium · Cancelas cuando quieras</p>}
      {id === "free" && <p className="px-fine">Sin fotos subidas: 1 sticker de la colección de myLand.</p>}
    </article>
  );
}

export function ProProto({ from, plan }: { from?: string; plan?: string }) {
  const [note, setNote] = useState("");
  const featured: ProtoPlanId = plan === "pro" ? "pro" : "premium";
  const cell = (c: boolean | string) => (typeof c === "boolean" ? (c ? <HandCheck className="px-cmp__yes" /> : <span className="px-cmp__no">–</span>) : <b>{c}</b>);
  return (
    <main className="ml-pro4 px-pro" data-no-i18n="">
      <header className="pp-top">
        <a href="/dev/ventas?p=landing" className="pp-brand"><img src="/app/icon-192.png" alt="" width={22} height={22} />myLand</a>
      </header>
      <div className="pp-sheet">
        <section className="px-pro__hero">
          <Fox pose="point" width={130} className="px-pro__fox" eager />
          <div>
            <h1 className="pp-h1"><Marked text="Haz que tu card *destaque*" /></h1>
            <p className="pp-lead">Toca cada cosa para probarla. Tu card y la comunidad siguen siendo gratis.</p>
            {from && <p className="px-from">Venías por: <b>{from}</b></p>}
          </div>
        </section>

        <section className="px-vitrina" aria-label="Lo que desbloqueas">
          <HoloTile /><BadgeTile /><PlayerTile /><PetsTile /><ViewsTile />
        </section>

        <section className="px-pcards" aria-label="Planes">
          {(["free", "premium", "pro"] as ProtoPlanId[]).map(id => <PlanCard key={id} id={id} featured={id === featured}
            onBuy={i => setNote(i === "premium" ? "Prototipo: acá se abre el pago de Creem de Premium (4,99 USD + 30 días de Pro)." : "Prototipo: acá se abre el pago de Creem de Pro.")} />)}
        </section>
        {note && <p className="px-protonote px-protonote--wide" role="status">{note}</p>}

        <section className="px-cmpwrap" aria-labelledby="px-cmp-h">
          <h2 id="px-cmp-h" className="px-cmp__title">La letra chica</h2>
          <table className="pp-cmp px-cmp">
            <thead><tr><th scope="col"><span className="pp-sr">Función</span></th><th scope="col" data-col={0}>Gratis</th><th scope="col" data-col={1}>Premium</th><th scope="col" data-col={2}>Pro</th></tr></thead>
            <tbody>{PROTO_COMPARE.map(([name, ...cs]) => <tr key={name}><th scope="row">{name}</th>{cs.map((c, k) => <td key={k} data-col={k}>{cell(c)}</td>)}</tr>)}</tbody>
          </table>
          <p className="px-fine">Precios en USD + impuestos de tu país · 14 días de garantía · Vende Creem.</p>
        </section>
      </div>
    </main>
  );
}
