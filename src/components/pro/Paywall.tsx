"use client";
/**
 * Paywall (2026-12-01; v6 look 2026-12-07 — dark sheet, gel icons, blue gel button; same texts, prices and Paddle):
 *  - <Paywall reason> when a free account hits a limit: room images, card stickers, room music, text effects;
 *  - <ProPitch segment> the personal "MYLAND PRO" ad (NewsDialog): what Pro improves in what THIS person does —
 *    posters hear about reach and post decoration, decorators about more stickers / images / music;
 *  - <LockedNotice> for new accounts whose extras were parked 3 days in pro_locked.
 * Anyone opens the paywall with openPaywall(reason); <PaywallHost/> (mounted once in the editor) shows it.
 */
import React, { useEffect, useRef, useState } from "react";
import { Badges, SamplePost } from "./ProShowcase";
import { priceLabel } from "@/lib/paddle";
import { LIMITS, myLimits } from "@/lib/pro";
import type { LockedRow } from "@/lib/proLocked";

export type PaywallReason = "images" | "stickers" | "music" | "effects";
export type ProSegment = "poster" | "decorator" | "general";
const EVT = "mnemo:paywall";
export const openPaywall = (reason: PaywallReason) => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVT, { detail: reason })); };

export function PaywallHost() {
  const [reason, setReason] = useState<PaywallReason | null>(null);
  useEffect(() => {
    const on = (e: Event) => setReason((e as CustomEvent<PaywallReason>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return reason ? <Paywall reason={reason} onClose={() => setReason(null)} /> : null;
}

const P = LIMITS.pro;
const GELS = ["linear-gradient(180deg,#FF8FC4,#E2367F)", "linear-gradient(180deg,#9EDBFF,#1C7FE6)", "linear-gradient(180deg,#FFE27A,#F0A21A)", "linear-gradient(180deg,#8EE07E,#2E9E3C)"];

/** The shared window: Grafito sheet over a dim background, Esc / tap outside closes. */
function Shell({ title, onClose, children, labelId }: { title: string; onClose: () => void; children: React.ReactNode; labelId: string }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 2147482100, background: "rgba(10,12,16,.5)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
        display: "grid", placeItems: "center", padding: 16 }}>
      <style>{CSS}</style>
      <section role="dialog" aria-modal="true" aria-labelledby={labelId} aria-label={title} className="v6 mpw">
        <div className="mpw__top">
          <button type="button" className="mpw__x" onClick={onClose} aria-label="Cerrar" title="Cerrar">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <span className="mpw__brand">{title}</span>
        </div>
        <div className="mpw__body">{children}</div>
      </section>
    </div>
  );
}

function Perks({ items }: { items: string[] }) {
  return (
    <ul className="mpw__perks">
      {items.map((x, i) => (
        <li key={x}><span className="mpw__gi" style={{ background: GELS[i % GELS.length] }} aria-hidden>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>{x}</li>
      ))}
    </ul>
  );
}

function Cta({ href, label, onClose, note = true }: { href: string; label: string; onClose: () => void; note?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return <>
    <a ref={ref} href={href} onClick={onClose} className="v6-btn v6-gel v6-press mpw__go">{label}</a>
    {note && <p className="mpw__price"><b>{priceLabel("pro", "es")} USD al mes</b> · cancelas cuando quieras · 14 días de garantía</p>}
    <button type="button" onClick={onClose} className="mpw__later">Ahora no</button>
  </>;
}

function Meter({ have, pro }: { have: number; pro: number }) {
  return (
    <div className="mpw__card mpw__meter" aria-hidden>
      <div className="mpw__row"><span>Gratis</span><div className="mpw__track"><b className="mpw__full" style={{ width: `${(have / pro) * 100}%` }} /></div><em>{have}</em></div>
      <div className="mpw__row mpw__row--pro"><span>Pro</span><div className="mpw__track"><b className="mpw__gel" style={{ width: "100%" }} /></div><em>{pro}</em></div>
    </div>
  );
}

function Player() {
  return (
    <div className="mpw__player" aria-hidden>
      <div className="mpw__disc" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="mpw__song">tu canción favorita</div>
        <div className="mpw__eq">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${-i * 0.13}s` }} />)}</div>
      </div>
      <div className="mpw__play" />
    </div>
  );
}

export function Paywall({ reason, onClose, limits }: { reason: PaywallReason; onClose: () => void; limits?: ReturnType<typeof myLimits> }) {
  const lim = limits ?? myLimits();
  const head = reason === "music"
    ? { title: "Ponle música a tu sala", sub: "Tu canción suena cuando alguien entra a tu myLand." }
    : reason === "effects"
      ? { title: "Efectos de texto", sub: "Letras que brillan, tiemblan o laten en tus posts: son de Pro." }
      : reason === "images"
        ? { title: `Usaste tus ${lim.images} imágenes`, sub: `Con Pro tu sala tiene lugar para ${P.images} imágenes y GIFs.` }
        : { title: `Usaste tus ${lim.stickers} stickers`, sub: `Con Pro tu card lleva hasta ${P.stickers} stickers.` };
  return (
    <Shell title="myLand Pro" onClose={onClose} labelId="mnemo-pw-title">
      <div className="mpw__hero"><Badges size={44} /></div>
      <h3 id="mnemo-pw-title" className="mpw__h">{head.title}</h3>
      <p className="mpw__sub">{head.sub}</p>
      {reason === "music" ? <Player /> : reason === "effects"
        ? <div className="mpw__screen" aria-hidden><SamplePost i={1} /></div>
        : <Meter have={reason === "stickers" ? lim.stickers : lim.images} pro={reason === "stickers" ? P.stickers : P.images} />}
      <Perks items={[`${P.images} imágenes y ${P.stickers} stickers`, "Música en tu sala y efectos de texto", "Cajas, blinkies y mascotas en tus posts", "Tus posts llegan a más gente"]} />
      <Cta href={`/pro?from=${reason}`} label="Desbloquear Pro" onClose={onClose} />
    </Shell>
  );
}

/** The personal ad: what Pro improves in what this person does most. */
export function ProPitch({ segment, onClose }: { segment: ProSegment; onClose: () => void }) {
  const c = segment === "poster" ? {
    title: "Que tus posts lleguen más lejos",
    sub: "Publicas seguido: con Pro tus posts aparecen arriba del Feed para más gente y se ven únicos.",
    sample: 0,
    perks: ["Tus posts llegan a más gente en el Feed", "Cajas, blinkies y hasta 3 mascotas por post", `Posts más largos (${P.postChars} letras) y efectos de texto`, "Tu insignia Pro al lado de tu @"],
  } : segment === "decorator" ? {
    title: "Tu card puede brillar más",
    sub: "Te encanta decorar: con Pro tienes más lugar y más cosas para tu card y tu sala.",
    sample: 2,
    perks: [`${P.stickers} stickers y ${P.images} imágenes`, "Música en tu sala y reproductor retro", "Mascotas que pasean por tu sala", "Tu insignia Pro al lado de tu @"],
  } : {
    title: "myLand Pro",
    sub: "Tu card y tus posts, a otro nivel.",
    sample: 0,
    perks: ["Cajas, blinkies y mascotas en tus posts", `${P.stickers} stickers, ${P.images} imágenes y música`, "Tus posts llegan a más gente", "Tu insignia al lado de tu @"],
  };
  return (
    <Shell title="myLand Pro" onClose={onClose} labelId="mnemo-pitch-title">
      <div className="mpw__hero"><Badges size={44} /></div>
      <h3 id="mnemo-pitch-title" className="mpw__h">{c.title}</h3>
      <p className="mpw__sub">{c.sub}</p>
      <div className="mpw__screen" aria-hidden><SamplePost i={c.sample} /></div>
      <Perks items={c.perks} />
      <Cta href={`/pro?from=${segment}`} label="Ver myLand Pro" onClose={onClose} />
    </Shell>
  );
}

/** New accounts over the starter limits: what was kept apart and until when. */
export function LockedNotice({ row, onClose }: { row: LockedRow; onClose: () => void }) {
  const d = new Date(row.until).toLocaleDateString("es", { day: "numeric", month: "long" });
  const kept = [
    row.images.length ? `${row.images.length} ${row.images.length === 1 ? "imagen" : "imágenes"}` : "",
    row.stickers.length ? `${row.stickers.length} ${row.stickers.length === 1 ? "sticker" : "stickers"}` : "",
    row.music?.url ? "tu música" : "",
  ].filter(Boolean);
  const list = kept.length > 1 ? `${kept.slice(0, -1).join(", ")} y ${kept[kept.length - 1]}` : kept[0] ?? "algunas cosas";
  return (
    <Shell title="Guardamos tus cosas" onClose={onClose} labelId="mnemo-locked-title">
      <h3 id="mnemo-locked-title" className="mpw__h" style={{ marginTop: 4 }}>Tus cosas están a salvo… por ahora</h3>
      <p className="mpw__sub">
        Lo sentimos: para optimizar nuestra base de datos, las cuentas gratis ahora tienen 3 imágenes, 3 stickers y sin música.
        Guardamos aparte <b>{list}</b>.
      </p>
      <div className="mpw__card mpw__deadline">
        <span>Las recuperas con Pro hasta el</span>
        <b>{d}</b>
        <small>Después se borran.</small>
      </div>
      <Cta href="/pro?from=locked" label="Recuperar con Pro" onClose={onClose} />
    </Shell>
  );
}

const CSS = `
.mpw{width:min(400px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden;border-radius:22px;color:#f5f5f7;
  background:radial-gradient(120% 60% at 50% 0%,#2b2152 0%,#141220 55%,#0e0c12 100%);box-shadow:0 0 0 .5px rgba(255,255,255,.14),0 30px 80px rgba(0,0,0,.6)}
.mpw__top{display:flex;align-items:center;gap:10px;padding:12px 14px 0}
.mpw__x{width:32px;height:32px;border-radius:16px;border:none;display:grid;place-items:center;cursor:pointer;color:#fff;
  background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.1));box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 0 0 .5px rgba(0,0,0,.5)}
.mpw__brand{font:700 13px var(--v6-font);color:rgba(245,245,247,.6);letter-spacing:.02em}
.mpw__body{overflow-y:auto;padding:6px 18px 14px;text-align:center;
  --gel:linear-gradient(180deg,#9EDBFF 0%,#4AA8F5 45%,#1C7FE6 52%,#3A98EE 100%)}
.mpw__hero{display:flex;justify-content:center;margin-top:2px}
.mpw__h{margin:8px 0 4px;font:800 24px/1.12 var(--v6-font);letter-spacing:-.03em;color:#fff}
.mpw__sub{margin:0 0 14px;font:500 14px/1.42 var(--v6-font);color:rgba(245,245,247,.7)}
.mpw__card{border-radius:16px;background:rgba(255,255,255,.06);box-shadow:0 0 0 .5px rgba(255,255,255,.12)}
.mpw__perks{list-style:none;margin:12px 0 14px;padding:0;text-align:left;display:grid;gap:12px;font:650 14.5px var(--v6-font);color:#fff}
.mpw__perks li{display:flex;align-items:center;gap:12px}
.mpw__gi{width:32px;height:32px;border-radius:9px;flex:none;display:grid;place-items:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -2px 4px rgba(0,0,0,.15)}
.mpw__meter{display:grid;gap:8px;padding:12px 14px}
.mpw__row{display:grid;grid-template-columns:52px 1fr 30px;align-items:center;gap:10px;font:700 13px var(--v6-font);color:rgba(245,245,247,.55)}
.mpw__row--pro{color:#7cc4ff}
.mpw__row span{text-align:left}.mpw__row em{font-style:normal;font-size:17px;font-weight:800;color:#fff;text-align:right}
.mpw__track{height:12px;border-radius:6px;background:rgba(0,0,0,.45);box-shadow:inset 0 1px 2px rgba(0,0,0,.6);overflow:hidden}
.mpw__track b{display:block;height:100%;border-radius:6px}
.mpw__full{background:linear-gradient(180deg,#ffb3ab,#ff5a4e 50%,#ff3b30 52%,#ff6b60)}
.mpw__gel{background:var(--gel);box-shadow:inset 0 1px 0 rgba(255,255,255,.9);transform-origin:left;animation:mpw-grow 1s cubic-bezier(.2,.8,.2,1) both}
@keyframes mpw-grow{from{transform:scaleX(0)}}
.mpw__player{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;text-align:left;
  background:#0b0a10;color:#fff;box-shadow:0 0 0 1px #ff2d8a,0 0 18px rgba(255,45,138,.35)}
.mpw__disc{width:40px;height:40px;border-radius:50%;flex:none;background:radial-gradient(circle,#ff2d8a 0 5px,#111 6px 9px,#2a2a2a 10px 100%);box-shadow:inset 0 0 0 1px #444;animation:mpw-spin 2.4s linear infinite}
@keyframes mpw-spin{to{transform:rotate(360deg)}}
.mpw__song{font:700 13px var(--v6-font);margin-bottom:6px}
.mpw__eq{display:flex;gap:3px;align-items:flex-end;height:16px}
.mpw__eq i{flex:1;height:100%;background:#ff2d8a;border-radius:1px;transform-origin:bottom;animation:mpw-eq .9s ease-in-out infinite alternate}
@keyframes mpw-eq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}
.mpw__play{width:34px;height:34px;border-radius:50%;flex:none;background:#ff2d8a;box-shadow:0 0 12px #ff2d8a;position:relative}
.mpw__play::after{content:"";position:absolute;left:13px;top:10px;border-left:11px solid #fff;border-top:7px solid transparent;border-bottom:7px solid transparent}
.mpw__screen{text-align:left;padding:10px;border-radius:14px;background:radial-gradient(120% 90% at 50% 0%,#2b2152 0%,#120f22 70%);box-shadow:0 0 0 .5px rgba(255,255,255,.12)}
.mpw__deadline{display:grid;gap:2px;padding:12px;margin:4px 0 12px;font:500 13px var(--v6-font);color:rgba(245,245,247,.7)}
.mpw__deadline b{font:800 22px var(--v6-font);color:#fff}
.mpw__deadline small{font:500 12px var(--v6-font);color:rgba(245,245,247,.5)}
.mpw__go{display:flex;align-items:center;justify-content:center;height:52px;border-radius:14px;text-decoration:none;font-size:17px;font-weight:700;width:100%}
.mpw__price{margin:10px 0 0;font:500 12.5px var(--v6-font);color:rgba(245,245,247,.55)}
.mpw__price b{color:#fff}
.mpw__later{display:block;margin:10px auto 2px;border:none;background:none;cursor:pointer;font:600 14px var(--v6-font);color:rgba(245,245,247,.6)}
@media (max-height:760px){.mpw__screen{display:none}}
@media (prefers-reduced-motion:reduce){.mpw__disc,.mpw__eq i,.mpw__gel{animation:none}}
`;
