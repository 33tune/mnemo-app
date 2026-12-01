"use client";
/**
 * Anuncio "MYLAND PRO" (2026-12-01): a Grafito window (the app's own Mac OS X / iPhone 2000s look) with a live Pro
 * post, four short perks and a button to /pro. Only for people who are not Pro: on the first entry and then every
 * third one (proAdDue, counted per browser). (Before: 2026-11-28 posts con imágenes / Feed / Stickers.)
 */
import React, { useEffect, useRef } from "react";
import { Badges, SamplePost } from "@/components/pro/ProShowcase";
import { priceLabel } from "@/lib/paddle";

/** Kept for the old "seen once" flag (CanvasBoard still marks it when closed). */
export const NEWS_KEY = "mnemo_news_2026_12_01_pro";
const COUNT_KEY = "mnemo_pro_ad_n";

/** Counts this entry and says whether the ad shows now: entry 1, 4, 7… Call once per page load. */
let dueNow: boolean | null = null;
export function proAdDue(): boolean {
  if (dueNow !== null) return dueNow;
  dueNow = false;
  try {
    const n = (Number(localStorage.getItem(COUNT_KEY)) || 0) + 1;
    localStorage.setItem(COUNT_KEY, String(n));
    dueNow = n % 3 === 1;
    return dueNow;
  } catch {
    return false;
  }
}

const PERKS = [
  "Cajas, blinkies y una mascota en tus posts",
  "Posts más largos y más lugar en tu sala",
  "Tu insignia al lado de tu @",
  "Tus posts llegan a más gente",
];

export default function NewsDialog({ onClose }: { onClose: () => void; onOpenFragments?: () => void }) {
  const btn = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div data-mnemo-ui="" data-export-skip="" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 2147482000, background: "rgba(10,12,16,.45)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
        display: "grid", placeItems: "center", padding: 16, font: "400 15px/1.4 var(--gf-font)", color: "#15171a" }}>
      <style>{CSS}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="mnemo-news-title" className="mlad">
        <div className="mlad__bar">
          <button type="button" onClick={onClose} aria-label="Cerrar" className="mlad__close" />
          <i /><i />
          <span>myLand Pro</span>
        </div>
        <div className="mlad__body">
          <Badges size={54} />
          <h2 id="mnemo-news-title">myLand <b>PRO</b></h2>
          <p className="mlad__sub">Tu card y tus posts, a otro nivel.</p>
          <div className="mlad__screen"><SamplePost i={0} /></div>
          <ul>{PERKS.map(x => <li key={x}>{x}</li>)}</ul>
          <a ref={btn} href="/pro" onClick={onClose} className="gf-btn gf-btn--lima mlad__go">Ver myLand Pro</a>
          <p className="mlad__price">Desde {priceLabel("pro", "es")} USD al mes · cancelas cuando quieras</p>
          <button type="button" onClick={onClose} className="mlad__later">Ahora no</button>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.mlad{width:min(400px,100%);max-height:calc(100dvh - 32px);overflow-y:auto;border-radius:14px;background:#fff;
  box-shadow:0 0 0 .5px rgba(0,0,0,.35),0 30px 70px rgba(0,0,0,.45);
  --gf-gel-lima:linear-gradient(180deg,#f4ffcc 0%,#d6fb5e 45%,#bfe92a 52%,#d2f852 100%)}
.mlad__bar{position:sticky;top:0;z-index:1;height:30px;display:flex;align-items:center;gap:7px;padding:0 12px;
  background:linear-gradient(180deg,#f7f8f9,#dfe2e5 50%,#d3d6da 51%,#e3e5e8);border-bottom:.5px solid rgba(0,0,0,.25)}
.mlad__bar i,.mlad__close{width:12px;height:12px;border-radius:50%;border:0;padding:0;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.35);
  background:radial-gradient(circle at 50% 30%,#fff9 0 2px,transparent 3px),linear-gradient(#ffe08a,#ffb300)}
.mlad__close{cursor:pointer;background:radial-gradient(circle at 50% 30%,#fff9 0 2px,transparent 3px),linear-gradient(#ff8a80,#ff3b30)}
.mlad__bar i:last-of-type{background:radial-gradient(circle at 50% 30%,#fff9 0 2px,transparent 3px),linear-gradient(#d6fb5e,#8fc400)}
.mlad__bar span{position:absolute;left:0;right:0;text-align:center;font-size:13px;font-weight:600;color:#3a3d42;text-shadow:0 1px 0 #fff;pointer-events:none}
.mlad__body{padding:20px 22px 14px;text-align:center;
  background:repeating-linear-gradient(180deg,rgba(255,255,255,.6) 0 1px,transparent 1px 3px),radial-gradient(90% 40% at 50% 0%,rgba(198,244,50,.3),transparent 70%),linear-gradient(180deg,#f1f3f5,#e6e8eb)}
.mlad h2{margin:8px 0 2px;font-size:34px;font-weight:300;letter-spacing:-.045em;line-height:1.05}
.mlad h2 b{display:inline-block;font-weight:800;letter-spacing:-.02em;padding:0 .22em .04em;border-radius:.28em;color:#2b3a00;text-shadow:0 1px 0 rgba(255,255,255,.6);
  background:var(--gf-gel-lima);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 .5px rgba(70,100,0,.6),0 2px 8px rgba(150,210,0,.22)}
.mlad__sub{margin:0 0 14px;font-size:14px;color:rgba(21,23,26,.6)}
.mlad__screen{text-align:left;padding:12px;border-radius:14px;background:linear-gradient(180deg,#232429,#141519);box-shadow:inset 0 2px 8px rgba(0,0,0,.6),0 0 0 .5px rgba(0,0,0,.5)}
.mlad ul{list-style:none;margin:14px 0;padding:10px 14px;text-align:left;display:grid;gap:8px;font-size:14px;border-radius:12px;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.14),0 1px 2px rgba(0,0,0,.05)}
.mlad li{position:relative;padding-left:24px}
.mlad li::before{content:"";position:absolute;left:0;top:1px;width:16px;height:16px;border-radius:50%;background:var(--gf-gel-lima);box-shadow:inset 0 1px 0 #fff,0 0 0 .5px rgba(70,100,0,.6)}
.mlad li::after{content:"";position:absolute;left:5px;top:5px;width:6px;height:3.5px;border-left:2px solid #2b3a00;border-bottom:2px solid #2b3a00;transform:rotate(-45deg)}
.mlad__go{display:flex;justify-content:center;height:46px;border-radius:999px;text-decoration:none;font-size:15.5px;width:100%}
.mlad__price{margin:8px 0 0;font-size:12.5px;color:rgba(21,23,26,.5)}
.mlad__later{margin-top:4px;width:100%;height:34px;border:0;background:transparent;color:rgba(21,23,26,.55);font:600 13px var(--gf-font);cursor:pointer}
`;
