"use client";
/**
 * Paywall (2026-12-01), built with the Grafito pieces (gf-win / gf-head / gf-group / gf-btn, like Estudio Pro):
 *  - <Paywall reason> when a free account hits a limit: room images, card stickers, room music, text effects;
 *  - <ProPitch segment> the personal "MYLAND PRO" ad (NewsDialog): what Pro improves in what THIS person does —
 *    posters hear about reach and post decoration, decorators about more stickers / images / music;
 *  - <LockedNotice> for new accounts whose extras were parked 3 days in pro_locked.
 * Anyone opens the paywall with openPaywall(reason); <PaywallHost/> (mounted once in the editor) shows it.
 */
import React, { useEffect, useRef, useState } from "react";
import { Badges, SamplePost } from "./ProShowcase";
import { priceLabel, PRO_TRIAL_DAYS } from "@/lib/paddle";
import { buyPremium, useProTrial } from "@/lib/premiumBuy";
import { SecurePay } from "@/components/premium/PremiumBits";
import { PETS } from "@/lib/pets";
import { LIMITS, myLimits, myPremiumNow, premiumLockedForMe } from "@/lib/pro";
import type { LockedRow } from "@/lib/proLocked";
import { GiftDialog, PremiumPaywall, type PremiumReason } from "@/components/premium/PremiumPaywall";
import { track } from "@/lib/track";
import { CREEM_ON } from "@/lib/payProvider";

/** Pro reasons (images, stickers, music, notes, pets: more than Premium gives) and, since 2026-12-10, Premium ones
 * (premium, cardFx, postDesign, badge, publish, effects — text effects are Premium now) plus "gift". */
export type PaywallReason = "images" | "stickers" | "music" | "effects" | "notes" | "pets"
  | "premium" | "cardFx" | "postDesign" | "badge" | "publish" | "gift" | "pocket";
const PREMIUM_REASONS = new Set<PaywallReason>(["premium", "cardFx", "postDesign", "badge", "publish", "effects", "pocket"]);
export type ProSegment = "poster" | "decorator" | "general";
const EVT = "mnemo:paywall";
export const openPaywall = (reason: PaywallReason) => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVT, { detail: reason })); };
const EVT_CLOSED = "mnemo:paywall-closed";
let hosts = 0;
/** Pocket OS (2026-12-14): open the paywall and know when it closes (bought or not: the caller checks the plan again,
 * from the database-backed store, and applies or reverts what was being tried). Resolves at once without a host. */
export function askPaywall(reason: PaywallReason): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { window.removeEventListener(EVT_CLOSED, done); window.clearTimeout(t); resolve(); };
    // No host mounted (a page without the editor): don't leave the caller hanging.
    const t = window.setTimeout(() => { if (!hosts) done(); }, 0);
    window.addEventListener(EVT_CLOSED, done);
    openPaywall(reason);
  });
}

export function PaywallHost() {
  const [reason, setReason] = useState<PaywallReason | null>(null);
  useEffect(() => {
    const on = (e: Event) => setReason((e as CustomEvent<PaywallReason>).detail);
    window.addEventListener(EVT, on);
    hosts++;
    return () => { hosts--; window.removeEventListener(EVT, on); };
  }, []);
  useEffect(() => { if (reason && !PREMIUM_REASONS.has(reason) && reason !== "gift" && !((reason === "stickers" || reason === "images") && premiumLockedForMe())) track("paywall_open", { plan: "pro", from: reason }); }, [reason]);
  if (!reason) return null;
  const close = () => { setReason(null); window.setTimeout(() => window.dispatchEvent(new Event(EVT_CLOSED)), 0); };
  // Con Creem no hay regalos (2026-12-16): el pedido de regalar abre el Premium propio.
  if (reason === "gift") return CREEM_ON ? <PremiumPaywall reason="premium" onClose={close} /> : <GiftDialog onClose={close} />;
  // Text effects: Premium unlocks them; who already is Premium (and still sees this) is past what Premium gives.
  // Stickers / images at the limit: a new account without Premium gets the Premium paywall; everyone else, Pro.
  const premiumLimit = (reason === "stickers" || reason === "images") && premiumLockedForMe();
  if (premiumLimit || (PREMIUM_REASONS.has(reason) && !(reason === "effects" && myPremiumNow()))) return <PremiumPaywall reason={reason as PremiumReason} onClose={close} />;
  return <Paywall reason={reason} onClose={close} />;
}

const P = LIMITS.pro;
const font = "var(--gf-font)";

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
      <section role="dialog" aria-modal="true" aria-labelledby={labelId} className="gf-win ml-glasswin mpw">
        <div className="gf-head">
          <h2 className="gf-title" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</h2>
          <button type="button" className="ml-btn ml-btn--primary ml-pro__done" onClick={onClose}>Cerrar</button>
        </div>
        <div className="mpw__body">{children}</div>
      </section>
    </div>
  );
}

function Perks({ items }: { items: string[] }) {
  return <ul className="mpw__perks">{items.map(x => <li key={x}>{x}</li>)}</ul>;
}

/** 2026-12-10: Pro builds on Premium, and Premium comes with 30 days of Pro free. So who isn't Premium yet gets
 * «Hazte Premium» right here (checkout with the free days); who is Premium and can still try Pro gets the free days. */
function Cta({ href, label, onClose, note = true, from }: { href: string; label: string; onClose: () => void; note?: boolean; from?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const trial = useProTrial();
  const prem = myPremiumNow();
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  if (trial && !prem) {
    const buy = async () => {
      setBusy(true);
      const r = await buyPremium({ from: from ?? "pro_paywall" });
      setBusy(false);
      if (r.kind === "premium") onClose();
    };
    return <>
      <div className="mpw__trial"><b>{`${PRO_TRIAL_DAYS} días de Pro GRATIS`}</b><span>vienen con Premium</span></div>
      <div className="mpw__ctas">
        <button type="button" onClick={buy} disabled={busy} className="ml-btn ml-btn--primary mpw__go">{busy ? "Abriendo…" : `Hazte Premium · ${priceLabel("premium", "es")} USD`}</button>
        <button type="button" onClick={onClose} className="ml-btn ml-btn--secondary mpw__later">Ahora no</button>
      </div>
      <SecurePay />
      <p className="mpw__price">{`Premium: pago único, de por vida · Pro gratis ${PRO_TRIAL_DAYS} días, después ${priceLabel("pro", "es")} USD al mes si no lo cancelas · `}<a href={href} onClick={onClose}>Ver planes</a></p>
    </>;
  }
  const text = trial && prem ? `Probar ${PRO_TRIAL_DAYS} días gratis` : label;
  return <>
    <div className="mpw__ctas">
      <a ref={ref} href={href} onClick={onClose} className="ml-btn ml-btn--primary mpw__go">{text}</a>
      <button type="button" onClick={onClose} className="ml-btn ml-btn--secondary mpw__later">Ahora no</button>
    </div>
    {note && <p className="mpw__price">{trial && prem ? `Gratis ${PRO_TRIAL_DAYS} días, después ${priceLabel("pro", "es")} USD al mes · cancelas cuando quieras` : `Desde ${priceLabel("pro", "es")} USD al mes · cancelas cuando quieras · 14 días de garantía`}</p>}
  </>;
}

function Meter({ have, pro }: { have: number; pro: number }) {
  return (
    <div className="mpw__meter" aria-hidden>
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

/** Tres mascotas quietas (primer cuadro de «idle»), en pixel art. */
function PetsArt() {
  return (
    <div aria-hidden style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, height: 110, padding: "6px 0 10px",
      borderRadius: 12, background: "linear-gradient(180deg, transparent 60%, rgba(255,255,255,.06) 60%)" }}>
      {PETS.slice(0, 4).map(p => (
        <span key={p.id} style={{ width: 72, height: 72, imageRendering: "pixelated", transform: p.fly ? "translateY(-14px)" : undefined,
          background: `url(${p.sheet}) 0 ${-p.anims.idle.row * 72}px / ${p.cols * 72}px auto no-repeat` }} />
      ))}
    </div>
  );
}

/** Tres notitas apiladas, dibujadas. */
function NotesArt() {
  const n = [["#C6E4FF", 7, "M20 60 Q45 30 70 60 T120 60"], ["#FFC9DE", -5, "M25 70 L60 40 L95 70"], ["#FFEE8A", 2, "M25 55 Q50 85 75 55 Q100 25 120 55"]] as const;
  return (
    <div aria-hidden style={{ position: "relative", height: 150, display: "grid", placeItems: "center" }}>
      {n.map(([bg, r, d], k) => (
        <svg key={k} width="140" height="140" viewBox="0 0 140 140" style={{ position: "absolute", transform: `translate(${(k - 1) * 10}px, ${(1 - k) * 4}px) rotate(${r}deg)`, borderRadius: 3, background: bg, boxShadow: "0 6px 16px rgba(0,0,0,.35)" }}>
          <path d={d} fill="none" stroke={k === 2 ? "#ff2d55" : "#2f86f6"} strokeWidth="6" strokeLinecap="round" />
        </svg>
      ))}
    </div>
  );
}

export function Paywall({ reason, onClose, limits }: { reason: PaywallReason; onClose: () => void; limits?: ReturnType<typeof myLimits> }) {
  const lim = limits ?? myLimits();
  const head = reason === "pets"
    ? { title: "Mascotas en tu sala", sub: "Caminan por tu sala, duermen, bostezan y van a donde tocas. Son de myLand Pro." }
    : reason === "notes"
    ? { title: "Note it es de Pro", sub: "Terminó tu prueba de 3 días. Con Pro tu sala sigue recibiendo notitas y dibujos, y vuelven las que ya te dejaron." }
    : reason === "music"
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
      {reason === "pets" ? <PetsArt /> : reason === "notes" ? <NotesArt /> : reason === "music" ? <Player /> : reason === "effects"
        ? <div className="mpw__screen" aria-hidden><SamplePost i={1} /></div>
        : <Meter have={reason === "stickers" ? lim.stickers : lim.images} pro={reason === "stickers" ? P.stickers : P.images} />}
      <Perks items={reason === "pets"
        ? [`Hasta 3 mascotas en tu sala y en tus posts`, `${P.images} imágenes, ${P.stickers} stickers y música`, "Cajas y blinkies en tus posts", "Tus posts llegan a más gente"]
        : reason === "notes"
        ? ["Note it: notitas y dibujos en tu sala", `${P.images} imágenes, ${P.stickers} stickers y música`, "Cajas, blinkies y mascotas en tus posts", "Tus posts llegan a más gente"]
        : [`${P.images} imágenes y ${P.stickers} stickers`, "Música en tu sala y efectos de texto", "Cajas, blinkies y mascotas en tus posts", "Tus posts llegan a más gente"]} />
      <Cta href={`/pro?from=${reason}`} label="Ver planes" onClose={onClose} from={reason} />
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
      <Cta href={`/pro?from=${segment}`} label="Ver planes" onClose={onClose} from={`pitch_${segment}`} />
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
      <div className="mpw__deadline">
        <span>Las recuperas con Pro hasta el</span>
        <b>{d}</b>
        <small>Después se borran.</small>
      </div>
      <Cta href="/pro?from=locked" label="Recuperar con Pro" onClose={onClose} />
    </Shell>
  );
}

const CSS = `
.mpw{width:min(400px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden;border-radius:14px}
.mpw__body{overflow-y:auto;padding:18px 18px 14px;text-align:center;background:var(--ml-panel,#1A191E);color:#f5f5f7;
  --gel:linear-gradient(180deg,#FFE7A0,#E8B43A)}
.mpw__hero{display:flex;justify-content:center;margin-top:2px}
.mpw__h{margin:8px 0 6px;font:700 20px/1.2 var(--ml-font,${font});letter-spacing:-.01em;color:#f5f5f7}
.mpw__sub{margin:0 0 14px;font:450 14px/1.45 var(--ml-font,${font});color:rgba(245,245,247,.72)}
.mpw__perks{list-style:none;margin:12px 0 14px;padding:12px 14px;text-align:left;display:grid;gap:8px;font:500 13.5px var(--ml-font,${font});color:#f5f5f7;background:rgba(255,255,255,.05);border-radius:12px;box-shadow:inset 0 0 0 .5px rgba(255,255,255,.08)}
.mpw__perks li{position:relative;padding-left:24px}
.mpw__perks li::before{content:"";position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50%;background:var(--gel);box-shadow:inset 0 1px 0 #fff,0 0 0 .5px rgba(70,100,0,.6)}
.mpw__perks li::after{content:"";position:absolute;left:5px;top:4px;width:6px;height:3.5px;border-left:2px solid #1B1206;border-bottom:2px solid #1B1206;transform:rotate(-45deg)}
.mpw__meter{display:grid;gap:8px;padding:12px 14px;background:rgba(255,255,255,.05);border-radius:12px}
.mpw__row{display:grid;grid-template-columns:52px 1fr 30px;align-items:center;gap:10px;font:700 13px ${font};color:var(--gf-ink3)}
.mpw__row--pro{color:#E8B43A}
.mpw__row span{text-align:left}.mpw__row em{font-style:normal;font-size:17px;font-weight:800;color:#f5f5f7;text-align:right}
.mpw__track{height:12px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden}
.mpw__track b{display:block;height:100%;border-radius:6px}
.mpw__full{background:linear-gradient(180deg,#ffb3ab,#ff5a4e 50%,#ff3b30 52%,#ff6b60)}
.mpw__gel{background:var(--gel);box-shadow:inset 0 1px 0 rgba(255,255,255,.9);animation:mpw-grow 1s cubic-bezier(.2,.8,.2,1) both}
@keyframes mpw-grow{from{width:0}}
.mpw__player{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;text-align:left;
  background:linear-gradient(180deg,#2b2d33,#16171b);color:#e9ffe0;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 0 .5px rgba(0,0,0,.6)}
.mpw__disc{width:40px;height:40px;border-radius:50%;flex:none;background:radial-gradient(circle,#E8B43A 0 5px,#111 6px 9px,#2a2a2a 10px 100%);box-shadow:inset 0 0 0 1px #444;animation:mpw-spin 2.4s linear infinite}
@keyframes mpw-spin{to{transform:rotate(360deg)}}
.mpw__song{font:700 13px ${font};margin-bottom:6px}
.mpw__eq{display:flex;gap:3px;align-items:flex-end;height:16px}
.mpw__eq i{flex:1;background:#E8B43A;border-radius:1px;animation:mpw-eq .9s ease-in-out infinite alternate}
@keyframes mpw-eq{from{height:20%}to{height:100%}}
.mpw__play{width:32px;height:32px;border-radius:50%;flex:none;background:var(--gel);box-shadow:inset 0 1px 0 #fff;position:relative}
.mpw__play::after{content:"";position:absolute;left:12px;top:9px;border-left:11px solid #1B1206;border-top:7px solid transparent;border-bottom:7px solid transparent}
.mpw__screen{text-align:left;padding:10px;border-radius:14px;background:linear-gradient(180deg,#232429,#141519);box-shadow:inset 0 2px 8px rgba(0,0,0,.6)}
.mpw__deadline{display:grid;gap:2px;padding:12px;margin:4px 0 12px;font:500 13px ${font};color:rgba(245,245,247,.72);background:rgba(255,255,255,.05);border-radius:12px}
.mpw__deadline b{font:800 22px ${font};color:#f5f5f7}
.mpw__deadline small{font:500 12px ${font};color:rgba(245,245,247,.55)}
.mpw__ctas{display:flex;gap:8px;justify-content:center;margin-top:4px}
.mpw__trial{display:flex;flex-direction:column;gap:1px;margin:0 0 12px;padding:9px 12px;border-radius:12px;background:linear-gradient(90deg,rgba(198,244,50,.16),rgba(198,244,50,.05));box-shadow:inset 0 0 0 1px rgba(198,244,50,.5)}
.mpw__trial b{font:800 15px var(--ml-font,${font});color:#C6F432}
.mpw__trial span{font:500 12.5px var(--ml-font,${font});color:rgba(245,245,247,.7)}
.mpw__price a{color:#9ED8FF;text-decoration:none}
.mpw__go{display:inline-flex;align-items:center;justify-content:center;height:44px;padding:0 20px;border-radius:999px;text-decoration:none;font-size:15px}
.mpw__price{margin:12px 0 0;font:500 12px/1.45 var(--ml-font,${font});color:rgba(245,245,247,.55)}
.mpw__price b{color:var(--gf-ink)}
.mpw__later{height:44px;padding:0 18px;border-radius:999px}
@media (max-height:760px){.mpw__screen{display:none}}
@media (prefers-reduced-motion:reduce){.mpw__disc,.mpw__eq i,.mpw__gel{animation:none}}
`;
