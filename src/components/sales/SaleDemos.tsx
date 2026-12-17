"use client";
/**
 * Demos de los paywalls (2026-12-17): lo que la persona quiso hacer, dibujado con piezas reales de myLand (stickers del
 * editor, mascotas, posts de muestra con su caja y blinkies, colores del holo de cardFoil). Solo CSS: nada pesado.
 */
import React from "react";
import type { Lang } from "@/lib/i18n/lang";
import { ASSET } from "@/lib/siteAsset";
import { PETS } from "@/lib/pets";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { SamplePost } from "@/components/pro/ProShowcase";
import type { SaleDemo, SaleNums } from "./salesCopy";

const img = (p: string) => `${ASSET}${p}`;
const AV = { backgroundImage: `url(${img("/landing/avatar-pink.webp")})` };
const STK = ["star", "wings", "starburst", "tribal", "starround", "spine", "vcorner"].map(s => img(`/editor/stickers/${s}.webp`));
const ROOM = ["/landing/explorar/raincandy_u.webp", "/landing/explorar/sorceror.webp", "/landing/explorar/faexiu.webp",
  "/landing/explorar/cloms.webp", "/landing/explorar/zaid.webp", "/landing/explorar/gutted.webp"].map(img);

export function DemoCard({ fx = true, stickers = 0, mini = false }: { fx?: boolean; stickers?: number; mini?: boolean }) {
  const spots: React.CSSProperties[] = [
    { left: -18, top: 18, ["--r" as string]: "-14deg" }, { right: -16, top: 96, ["--r" as string]: "12deg", animationDelay: "-1.4s" },
    { left: 4, bottom: 26, ["--r" as string]: "8deg", animationDelay: "-2.6s" },
  ];
  return (
    <div className="sd" aria-hidden style={mini ? { transform: "scale(.82)" } : undefined}>
      <div className={`sd-card${fx ? "" : " sd-card--plain"}`}>
        <div className="sd-card__holo" /><div className="sd-card__glit" /><div className="sd-card__glare" />
        <div className="sd-card__av" style={AV} />
        <b className="sd-card__name">luna</b>
        <span className="sd-card__at">@lunita <PremiumBadge size={13} title={null} /></span>
        <p className="sd-card__bio">bienvenidx a mi rincón</p>
        <div className="sd-card__links"><i /><i /><i /></div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {STK.slice(0, stickers).map((s, k) => <img key={s} src={s} alt="" className="sd-stk" style={spots[k]} />)}
    </div>
  );
}

function DemoRoom({ have, max, lang }: { have: number; max: number; lang: Lang }) {
  const spots = [
    { left: 4, top: 10, r: -8 }, { right: 6, top: 4, r: 7 }, { left: 0, bottom: 6, r: 6 }, { right: 2, bottom: 10, r: -6 },
    { left: 100, top: -8, r: 3 }, { left: 104, bottom: -12, r: -4 },
  ];
  const lit = Math.max(have, 3);
  return (
    <div className="sd" aria-hidden>
      <div className="sd-room">
        {spots.map((s, k) => (
          <span key={k} className={`sd-ph${k >= lit ? " sd-ph--off" : ""}`}
            style={{ left: s.left, right: s.right, top: s.top, bottom: s.bottom, ["--r" as string]: `${s.r}deg`, animationDelay: `${k * 70}ms` } as React.CSSProperties}>
            {k < lit && <span style={{ backgroundImage: `url(${ROOM[k]})` }} />}
          </span>
        ))}
        <div className="sd-card">
          <div className="sd-card__holo" /><div className="sd-card__glit" />
          <div className="sd-card__av" style={AV} />
          <b className="sd-card__name">luna</b>
          <div className="sd-card__links"><i /><i /><i /></div>
        </div>
      </div>
      <span className="sd-chip" style={{ right: -6, bottom: -14 }}>{lang === "es" ? `${max} imágenes` : `${max} images`}</span>
    </div>
  );
}

function DemoPlayer({ lang }: { lang: Lang }) {
  return (
    <div className="sd" aria-hidden>
      <div className="sd-player">
        <div className="sd-player__lcd"><b>{lang === "es" ? "suena en tu sala ▸ tu canción favorita ▸ 03:42" : "playing in your space ▸ your favorite song ▸ 03:42"}</b></div>
        <div className="sd-player__eq">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ animationDelay: `${-(i * 0.17) % 0.9}s` }} />)}</div>
        <div className="sd-player__ctl"><i /><i /><i /></div>
      </div>
      <span className="sd-chip sd-chip--pink" style={{ left: -10, top: -14 }}>WMP · iPod · Cassette</span>
    </div>
  );
}

function DemoPets() {
  return (
    <div className="sd" aria-hidden>
      <div className="sd-pets">
        {PETS.slice(0, 3).map(p => (
          <span key={p.id} className="sd-pet" style={{ transform: p.fly ? "translateY(-18px)" : undefined,
            background: `url(${p.sheet}) 0 ${-p.anims.idle.row * 72}px / ${p.cols * 72}px auto no-repeat` }} />
        ))}
      </div>
    </div>
  );
}

function DemoNotes() {
  const n = [["#C6E4FF", 7, "M20 60 Q45 30 70 60 T120 60"], ["#FFC9DE", -5, "M25 70 L60 40 L95 70"], ["#FFEE8A", 2, "M25 55 Q50 85 75 55 Q100 25 120 55"]] as const;
  return (
    <div className="sd" aria-hidden>
      <div className="sd-notes">
        {n.map(([bg, r, d], k) => (
          <svg key={k} width="140" height="140" viewBox="0 0 140 140" style={{ transform: `translate(${(k - 1) * 12}px, ${(1 - k) * 5}px) rotate(${r}deg)`, background: bg }}>
            <path d={d} fill="none" stroke={k === 2 ? "#ff408d" : "#2f86f6"} strokeWidth="6" strokeLinecap="round" />
          </svg>
        ))}
      </div>
    </div>
  );
}

function DemoText({ lang }: { lang: Lang }) {
  return (
    <div className="sd" aria-hidden>
      <div className="sd-textfx">
        <div className="sd-textfx__who"><i style={AV} />luna <PremiumBadge size={13} title={null} /></div>
        <p>{lang === "es" ? <>hoy <span className="sd-glow">brilla</span> todo, <span className="sd-shake">AAAA</span></> : <>today <span className="sd-glow">everything</span> shines, <span className="sd-shake">AAAA</span></>}</p>
      </div>
    </div>
  );
}

function DemoReach({ lang }: { lang: Lang }) {
  return (
    <div className="sd" aria-hidden>
      <div className="sd-feed">
        <div className="sd-feed__row sd-feed__row--me"><i style={AV} /><b>{lang === "es" ? "tu post, más arriba" : "your post, higher up"}</b></div>
        <div className="sd-feed__row"><i /><span /></div>
        <div className="sd-feed__row"><i /><span style={{ maxWidth: "70%" }} /></div>
        <div className="sd-feed__row"><i /><span style={{ maxWidth: "50%" }} /></div>
      </div>
      <span className="sd-chip" style={{ right: -14, top: -14 }}>FEED</span>
    </div>
  );
}

function DemoTheme() {
  return (
    <div className="sd" aria-hidden>
      <div className="sd-theme">
        <div className="sd-theme__bar" />
        <div className="sd-theme__body" style={{ backgroundImage: `url(${img("/editor/wallpapers/atardecer-thumb.webp")})` }}>{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>
      </div>
    </div>
  );
}

function DemoPlans({ lang, n, premPrice, proPrice }: { lang: Lang; n: SaleNums; premPrice: string; proPrice: string }) {
  const es = lang === "es";
  const rows: [string, (boolean | string)[]][] = [
    [es ? "Insignia verificada" : "Verified badge", [false, true, true]],
    [es ? "Efectos de card" : "Card effects", [false, true, true]],
    ["Stickers", ["0", String(n.premStickers), String(n.proStickers)]],
    [es ? "Imágenes en la sala" : "Images in your space", ["0", String(n.premImages), String(n.proImages)]],
    [es ? "Diseño de posts" : "Post design", [false, true, true]],
    [es ? "Música y mascotas" : "Music and pets", [false, false, true]],
    [es ? "Más alcance" : "More reach", [false, false, true]],
  ];
  const cell = (c: boolean | string, k: number) => (
    <td key={k} className={k === 1 ? "hl" : undefined}>{typeof c === "string" ? <span className="sd-val">{c}</span> : c ? <i className="sd-yes" /> : <i className="sd-no" />}</td>
  );
  return (
    <table className="sd-plans">
      <thead><tr>
        <th scope="col"><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{es ? "Qué incluye" : "What's included"}</span></th>
        <th scope="col">{es ? "Gratis" : "Free"}<small>0</small></th>
        <th scope="col" className="hl">Premium<small>{es ? `${premPrice} · 1 vez` : `$${premPrice} · once`}</small></th>
        <th scope="col">Pro<small>{es ? `${proPrice}/mes` : `$${proPrice}/mo`}</small></th>
      </tr></thead>
      <tbody>{rows.map(([label, c]) => <tr key={label}><th scope="row">{label}</th>{c.map(cell)}</tr>)}</tbody>
    </table>
  );
}

export function SaleDemoView({ demo, lang, n, plan, premPrice, proPrice }: { demo: SaleDemo; lang: Lang; n: SaleNums; plan: "premium" | "pro"; premPrice: string; proPrice: string }) {
  switch (demo) {
    case "card": return <DemoCard fx stickers={2} />;
    case "publish": return (
      <div className="sd" aria-hidden>
        <DemoCard fx stickers={2} />
        <span className="sd-chip" style={{ left: -24, bottom: 14 }}>holo · glitter</span>
        <span className="sd-chip sd-chip--pink" style={{ right: -22, top: 30 }}>{lang === "es" ? "2 stickers" : "2 stickers"}</span>
      </div>
    );
    case "stickers": return (
      <div className="sd" aria-hidden>
        <DemoCard fx={false} stickers={3} />
        <span className="sd-chip" style={{ right: -18, bottom: 0 }}>{plan === "pro" ? `${n.proStickers} stickers` : `${n.premStickers} → ${n.proStickers}`}</span>
      </div>
    );
    case "room": return <DemoRoom have={plan === "pro" ? n.haveImages : 0} max={plan === "pro" ? n.proImages : n.premImages} lang={lang} />;
    case "post": return <div className="sd sd-post" aria-hidden><SamplePost i={0} /></div>;
    case "text": return <DemoText lang={lang} />;
    case "player": return <DemoPlayer lang={lang} />;
    case "pets": return <DemoPets />;
    case "notes": return <DemoNotes />;
    case "reach": return <DemoReach lang={lang} />;
    case "theme": return <DemoTheme />;
    case "plans": return <DemoPlans lang={lang} n={n} premPrice={premPrice} proPrice={proPrice} />;
  }
}

/** Ícono chico para el recordatorio: el sticker o la mascota de lo que quiso. */
export function NudgeArt({ reason }: { reason: string }) {
  if (reason === "pets") {
    const p = PETS[0];
    return <span className="sd-pet" style={{ width: 48, height: 48, background: `url(${p.sheet}) 0 ${-p.anims.idle.row * 48}px / ${p.cols * 48}px auto no-repeat` }} />;
  }
  if (reason === "music") return <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden><path d="M9 18V5l11-2v13" fill="none" stroke="#d4f0c4" strokeWidth="2" /><circle cx="6.5" cy="18" r="2.5" fill="#ff408d" /><circle cx="17.5" cy="16" r="2.5" fill="#ff408d" /></svg>;
  if (reason === "cardFx" || reason === "publish" || reason === "effects") return <PremiumBadge size={34} title={null} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={STK[reason === "images" || reason === "proImages" ? 2 : 0]} alt="" />;
}
