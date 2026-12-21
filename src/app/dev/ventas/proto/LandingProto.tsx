"use client";
/**
 * PROTOTIPO de la landing: el hero REAL (la landing de siempre, recortada a una pantalla: se ve tal cual, con su campo
 * de @usuario) y, debajo, lo nuevo: el Top 10 de Explorar y los planes compactos. En la app real esto iría después de
 * la sección #top de LandingPage.
 */
import React, { useRef } from "react";
import { LandingClient } from "@/components/site/SiteClients";
import { TopCards } from "./TopCards";
import { PROTO_PLANS, PROTO_PRICE } from "./protoPlans";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { PRO_BADGE } from "@/lib/proCore";

function PlansStrip({ onClaim }: { onClaim: () => void }) {
  return (
    <section className="px-plans" aria-labelledby="px-plans-h" data-no-i18n="">
      <p className="px-kicker">Planes</p>
      <h2 id="px-plans-h" className="px-h2">Gratis para siempre. Brillo cuando quieras.</h2>
      <div className="px-plans__row">
        {PROTO_PLANS.map(p => (
          <article key={p.id} className={`px-plan px-plan--${p.id}`}>
            <header className="px-plan__head">
              {p.id === "premium" ? <PremiumBadge size={20} title={null} />
                : p.id === "pro" ? <img src={PRO_BADGE} alt="" width={20} height={20} /> : null}
              <h3>{p.name}</h3>
              {p.id === "premium" && <span className="px-plan__tag">{PROTO_PRICE.days} días de Pro incluidos</span>}
            </header>
            <p className="px-plan__price"><b>{p.price}</b> <span>{p.per}</span></p>
            <ul>{p.perks.map(x => <li key={x}>{x}</li>)}</ul>
            {p.id === "free"
              ? <button type="button" className="px-btn" onClick={onClaim}>{p.cta}</button>
              : <a className={`px-btn ${p.id === "premium" ? "px-btn--lime" : "px-btn--pink"}`} href={`/dev/ventas?p=pro&plan=${p.id}`}>{p.cta}</a>}
          </article>
        ))}
      </div>
      <p className="px-fineprint">Premium es un pago único. Pro se renueva cada mes y lo cancelas cuando quieras. + impuestos de tu país · 14 días de garantía.</p>
    </section>
  );
}

export function LandingProto() {
  const heroRef = useRef<HTMLDivElement>(null);
  const toHero = () => {
    heroRef.current?.scrollIntoView({ behavior: "smooth" });
    window.setTimeout(() => heroRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true }), 500);
  };
  return (
    <div className="px-landing">
      <div ref={heroRef} className="px-hero" aria-label="Hero actual de la landing (sin cambios)">
        <LandingClient />
      </div>
      <TopCards onClaim={toHero} />
      <PlansStrip onClaim={toHero} />
    </div>
  );
}
