"use client";
/**
 * La tarjeta única de compra (2026-12-17, v2). La usan todos los paywalls, «Guardamos tus cosas» y /pro.
 *  - Sin Premium: una sola tarjeta con Premium arriba (4,99 USD, pago único) y Pro abajo (30 días gratis, después el
 *    precio mensual). Un solo botón: «Obtener Premium · 4,99 USD · con 30 días de Pro gratis».
 *  - Con Premium y sin Pro: solo Pro (precio mensual, renovación) y «Suscribirme a Pro». Premium no se repite.
 *  - Sin bundle: Premium solo (o Premium y la nota de que Pro se suma después).
 * Tipográfica, sin imágenes de ejemplo: solo las insignias reales de Premium y Pro.
 */
import React from "react";
import type { Lang } from "@/lib/i18n/lang";
import { PRO_BADGE } from "@/lib/proCore";
import { CREEM_ON } from "@/lib/payProvider";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { offerParts, premiumPerks, proPerks, type Perk, type PerkKey, type SaleNums, type SaleOffer, type SalePlan } from "./salesCopy";

export interface OfferPrices { premium: string; pro: string; days: number }

function Tick() {
  return <svg className="mo-tick" width="16" height="16" viewBox="0 0 16 16" aria-hidden><rect x=".5" y=".5" width="15" height="15" rx="4.5" fill="currentColor" opacity=".14" /><path d="M4.4 8.3l2.3 2.3 4.9-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Perks({ list, hl }: { list: Perk[]; hl?: PerkKey }) {
  return (
    <ul className="mo-perks">
      {list.map(p => <li key={p.key + p.text} data-hl={p.key === hl ? "" : undefined}><Tick />{p.text}</li>)}
    </ul>
  );
}

export function OfferCard({ offer, lang, prices, nums, hl, extra, plan, onBuy, busy, disabled }: {
  offer: SaleOffer; lang: Lang; prices: OfferPrices; nums: SaleNums;
  /** El beneficio que se resalta (lo que la persona quiso hacer). */
  hl?: PerkKey;
  /** Un beneficio puntual que no está en la lista corta (temas, Note it), en el plan que lo da. */
  extra?: Perk; plan?: SalePlan;
  onBuy: () => void; busy?: string | null; disabled?: boolean;
}) {
  const es = lang === "es";
  const t = offerParts(offer, lang, prices, CREEM_ON ? "Creem" : "Paddle");
  if (!t.showPremium && !t.showPro) return null;
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  const withExtra = (list: Perk[], forPlan: SalePlan) => (extra && plan === forPlan && !list.some(p => p.key === extra.key) ? [extra, ...list.slice(0, 3)] : list);
  return (
    <div className="mo-offer">
      <div className="mo-card">
        {t.showPremium && (
          <section className="mo-tier mo-tier--prem" aria-label="Premium">
            <header className="mo-tier__head">
              <span className="mo-tier__icon"><PremiumBadge size={26} title={null} /></span>
              <span className="mo-tier__name">
                <span className="mo-tier__label">Premium</span>
                <b>{es ? "Premium para siempre" : "Premium forever"}</b>
              </span>
              <span className="mo-tier__price"><b>{usd(prices.premium)}</b><small>{es ? "pago único" : "one payment"}</small></span>
            </header>
            <Perks list={withExtra(premiumPerks(lang, nums), "premium")} hl={hl} />
          </section>
        )}
        {t.showPremium && t.showPro && <div className="mo-join" aria-hidden><span>{offer === "bundle" ? (es ? "incluye" : "includes") : (es ? "después" : "later")}</span></div>}
        {t.showPro && (
          <section className="mo-tier mo-tier--pro" aria-label="Pro">
            <header className="mo-tier__head">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="mo-tier__icon"><img src={PRO_BADGE} alt="" width={26} height={26} /></span>
              <span className="mo-tier__name">
                <span className="mo-tier__label">Pro</span>
                <b>{es ? "Suscripción Pro" : "Pro subscription"}</b>
              </span>
              {t.proTagFree
                ? <span className="mo-free">{t.proTag}</span>
                : <span className="mo-tier__price"><b>{t.proTag}</b><small>{es ? "al mes" : "a month"}</small></span>}
            </header>
            <Perks list={withExtra(proPerks(lang, nums), "pro")} hl={hl} />
            <p className="mo-terms">{t.proTerms}</p>
          </section>
        )}
      </div>
      <button type="button" className="mo-cta" data-sale-go="" disabled={disabled || !!busy} onClick={onBuy}>
        {busy ? <span className="mo-cta__main">{busy}</span> : <><span className="mo-cta__main">{t.cta}</span><span className="mo-cta__sub">{t.ctaSub}</span></>}
      </button>
      <p className="mo-fine">{t.fine}</p>
    </div>
  );
}
