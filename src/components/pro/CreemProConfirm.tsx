"use client";
/**
 * Antes de abrir el checkout de Pro con Creem (MODO TEST, 2026-12-15): qué se cobra y cuándo, y cómo se cancela.
 * Con prueba: 30 días gratis, la fecha del primer cobro y 3,49 USD al mes después. Sin prueba: se cobra hoy.
 */
import React, { useEffect, useRef, useState } from "react";
import { CREEM_TRIAL_DAYS, CREEM_USD, firstChargeDate, usdLabel, type CreemPlan } from "@/lib/creemCore";
import { creemCheckout } from "@/lib/creemBuy";
import type { Lang } from "@/lib/i18n/lang";

const TXT = {
  es: {
    title: "Antes de seguir",
    trialHead: `${CREEM_TRIAL_DAYS} días de Pro gratis`,
    paidHead: "myLand Pro",
    trialFirst: (d: string) => `Primer cobro: ${d}`,
    paidFirst: "Primer cobro: hoy",
    price: (x: string) => `Después, ${x} USD al mes (+ impuestos de tu país) hasta que lo canceles.`,
    cancel: "Cancelas cuando quieras desde «Administrar» en esta página (portal de Creem). Si cancelas durante la prueba, no se te cobra nada. Si cancelas después, Pro sigue hasta el final del mes pago.",
    keep: "Tu Premium es tuyo para siempre: cancelar Pro no lo toca.",
    test: "Modo de prueba: no se cobra ninguna tarjeta real.",
    go: "Continuar al pago", back: "Volver", opening: "Abriendo Creem…",
    err: "No se pudo abrir el pago. Prueba de nuevo en un rato.",
  },
  en: {
    title: "Before you continue",
    trialHead: `${CREEM_TRIAL_DAYS} days of Pro free`,
    paidHead: "myLand Pro",
    trialFirst: (d: string) => `First charge: ${d}`,
    paidFirst: "First charge: today",
    price: (x: string) => `Then ${x} USD a month (+ your country's taxes) until you cancel.`,
    cancel: "Cancel anytime from «Manage» on this page (Creem's portal). Cancel during the trial and you pay nothing. Cancel later and Pro lasts until the end of the paid month.",
    keep: "Your Premium is yours forever: canceling Pro doesn't touch it.",
    test: "Test mode: no real card is charged.",
    go: "Continue to payment", back: "Back", opening: "Opening Creem…",
    err: "Couldn't open the payment. Try again in a bit.",
  },
};

export function CreemProConfirm({ plan, lang, from, onClose }: { plan: Extract<CreemPlan, "pro" | "pro_trial">; lang: Lang; from: string; onClose: () => void }) {
  const t = TXT[lang];
  const trial = plan === "pro_trial";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const goRef = useRef<HTMLButtonElement>(null);
  const first = firstChargeDate(new Date()).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });

  useEffect(() => {
    goRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, onClose]);

  const go = async () => {
    setBusy(true); setErr(false);
    const r = await creemCheckout(plan, from);
    if (!r.ok) { setBusy(false); setErr(true); }
  };

  return (
    <div className="ml-cpc" role="dialog" aria-modal="true" aria-labelledby="ml-cpc-t" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <style>{CSS}</style>
      <div className="ml-cpc__box">
        <p className="ml-cpc__kicker" id="ml-cpc-t">{t.title}</p>
        <h2>{trial ? t.trialHead : t.paidHead}</h2>
        <ul>
          <li><b>{trial ? t.trialFirst(first) : t.paidFirst}</b></li>
          <li>{t.price(usdLabel(CREEM_USD.pro, lang))}</li>
          <li>{t.cancel}</li>
          <li>{t.keep}</li>
        </ul>
        <p className="ml-cpc__test">{t.test}</p>
        {err && <p className="ml-cpc__err" role="alert">{t.err}</p>}
        <div className="ml-cpc__row">
          <button type="button" className="ml-cpc__ghost" onClick={onClose} disabled={busy}>{t.back}</button>
          <button type="button" className="ml-cpc__go" ref={goRef} onClick={go} disabled={busy}>{busy ? t.opening : t.go}</button>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.ml-cpc{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.6)}
.ml-cpc__box{width:min(460px,100%);padding:24px;border-radius:22px;background:#1a1a1f;color:#F5F5F7;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 30px 80px -20px rgba(0,0,0,.7)}
.ml-cpc__kicker{margin:0;font-size:12.5px;font-weight:750;letter-spacing:.1em;text-transform:uppercase;color:rgba(245,245,247,.5)}
.ml-cpc h2{margin:6px 0 14px;font-size:26px;font-weight:800;letter-spacing:-.03em}
.ml-cpc ul{margin:0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:9px;font-size:15px;line-height:1.45;color:rgba(245,245,247,.82)}
.ml-cpc li b{color:#C6F432}
.ml-cpc__test{margin:14px 0 0;font-size:13px;color:rgba(245,245,247,.5)}
.ml-cpc__err{margin:10px 0 0;font-size:14px;color:#ffb84d}
.ml-cpc__row{display:flex;gap:10px;margin-top:18px}
.ml-cpc__row button{flex:1;height:48px;border:0;border-radius:999px;cursor:pointer;font:700 15.5px var(--ml-font,system-ui)}
.ml-cpc__row button:disabled{opacity:.6;cursor:default}
.ml-cpc__ghost{color:#F5F5F7;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
.ml-cpc__go{color:#1d2600;background:linear-gradient(180deg,#e2ff7a,#b5e61d)}
.ml-cpc button:focus-visible{outline:2px solid #9ED8FF;outline-offset:3px}
`;
