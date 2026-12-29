"use client";
/**
 * Planes en la landing (2026-12-21, pedido del usuario): una sección compacta Gratis / Premium / Pro, al final del
 * tutorial y antes del cierre «¿No te gustaría crear la tuya?» (LandingPage la recibe por la prop `plans`). No toca el
 * diseño ni el registro de arriba: «Crear mi card» sube al campo del @ del hero; Premium y Pro llevan a /store.
 * Textos en español traducidos por el diccionario (src/lib/i18n/en.ts); los precios salen de las constantes, con el
 * formato del idioma (data-no-i18n).
 */
import React from "react";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";
import { premiumUsd, premiumWasUsd } from "@/lib/payProvider";
import { PRO_BADGE } from "@/lib/proCore";
import { useLang } from "@/lib/i18n/useLang";
import "./landingPlans.css";

type PlanId = "free" | "premium" | "pro";

const PLANS: { id: PlanId; name: string; per: string; perks: string[]; cta: string; href?: string }[] = [
  { id: "free", name: "Gratis", per: "siempre", cta: "Crear mi card gratis",
    perks: ["Card completa con tus links", "Feed, likes y muro", "Explorar y comunidad"] },
  { id: "premium", name: "Premium", per: "pago único", cta: "Ver Premium", href: "/store?from=landing&plan=premium",
    perks: ["Insignia verificada", "Efectos: holo, glitter y aura", "3 fotos y 3 stickers propios", "Contador de visitas", "Posts con tu estilo"] },
  { id: "pro", name: "Pro", per: "al mes", cta: "Ver Pro", href: "/store?from=landing&plan=pro",
    perks: ["15 fotos y 15 stickers", "150 MB de espacio", "Música con reproductor", "Mascotas en tu sala y posts", "Tus posts más arriba en el Feed"] },
];

/** Sube al campo del @ del hero (el registro de siempre) y lo enfoca. */
function toClaim() {
  const top = document.getElementById("top");
  top?.scrollIntoView({ behavior: "smooth", block: "start" });
  // El hero tiene un campo por tamaño de pantalla: el que se ve.
  const field = () => Array.from(top?.querySelectorAll<HTMLInputElement>("input") ?? []).find(i => i.offsetParent !== null && i.getClientRects().length > 0);
  window.setTimeout(() => field()?.focus({ preventScroll: true }), 600);
}

export function LandingPlans() {
  const lang = useLang();
  const price: Record<PlanId, string> = {
    free: lang === "es" ? "0 USD" : "$0",
    premium: lang === "es" ? `${usdLabel(premiumUsd(), "es")} USD` : `$${usdLabel(premiumUsd(), "en")}`,
    pro: lang === "es" ? `${usdLabel(CREEM_USD.pro, "es")} USD` : `$${usdLabel(CREEM_USD.pro, "en")}`,
  };
  return (
    <section className="lp-plans" aria-labelledby="lp-plans-h">
      <p className="lp-plans__kicker">Planes</p>
      <h2 id="lp-plans-h" className="lp-plans__h">Gratis para siempre. Brillo cuando quieras.</h2>
      <div className="lp-plans__row">
        {PLANS.map(p => (
          <article key={p.id} className={`lp-plan lp-plan--${p.id}`}>
            <header className="lp-plan__head">
              {p.id === "premium" ? <PremiumBadge size={20} title={null} />
                // eslint-disable-next-line @next/next/no-img-element
                : p.id === "pro" ? <img src={PRO_BADGE} alt="" width={20} height={20} /> : null}
              <h3>{p.name}</h3>
              {p.id === "premium" && <span className="lp-plan__tag"><span data-no-i18n="">{CREEM_TRIAL_DAYS}</span> <span>días de Pro incluidos</span></span>}
            </header>
            <p className="lp-plan__price">{p.id === "premium" && premiumWasUsd() != null && <><s data-no-i18n="">{usdLabel(premiumWasUsd()!, lang)}</s> </>}<b data-no-i18n="">{price[p.id]}</b> <span>{p.per}</span></p>
            <ul>{p.perks.map(x => <li key={x}>{x}</li>)}</ul>
            {p.href
              ? <a className={`lp-plan__btn lp-plan__btn--${p.id}`} href={p.href}>{p.cta}</a>
              : <button type="button" className="lp-plan__btn" onClick={toClaim}>{p.cta}</button>}
          </article>
        ))}
      </div>
      <p className="lp-plans__fine">Premium es un pago único. Pro se renueva cada mes y lo cancelas cuando quieras. + impuestos de tu país · 14 días de garantía.</p>
    </section>
  );
}
