"use client";
/**
 * PROTOTIPO del paywall contextual con doble salida (2026-12-21). Misma ventana y piezas que SaleWindow (SaleShell,
 * sello, título con marcador, 3 beneficios, zorrito) y la misma oferta según la cuenta (pickOffer). Cambia la salida:
 *  - botón principal = el pago de Creem directo («Desbloquear ahora · 4,99 USD») con la aclaración honesta debajo;
 *  - link discreto «Ver detalles y comparar planes →» a /pro.
 * En la app real el botón llamaría a creemCheckout(plan, motivo); acá no abre nada ni cobra.
 */
import React, { useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import { SaleShell, PlanStamp, Marked, saleNums, salePrices, type SalePreview } from "@/components/sales/SaleWindow";
import { saleCopy, premiumPerks, proPerks, shortPerks, pickOffer, type SaleOffer, type SaleReason } from "@/components/sales/salesCopy";
import { HandCheck, Sparkle, type FoxPose } from "@/components/sales/Fox";

export interface DirectCta { label: string; fine: string; plan: "premium" | "pro" }

/** El botón y su aclaración según lo que esta cuenta puede comprar. */
export function directCta(o: SaleOffer, p: { premium: string; pro: string; days: number }): DirectCta | null {
  const prem = `Desbloquear ahora · ${p.premium} USD`;
  switch (o) {
    case "bundle": return { plan: "premium", label: prem, fine: `Pago único para siempre · Incluye ${p.days} días de Pro gratis, luego ${p.pro} USD/mes` };
    case "premium": return { plan: "premium", label: prem, fine: "Pago único para siempre · No se renueva" };
    case "proNeedsPremium": return { plan: "premium", label: prem, fine: "Pago único para siempre · Pro se suma después, cuando quieras" };
    case "pro": return { plan: "pro", label: `Suscribirme a Pro · ${p.pro} USD/mes`, fine: "Se renueva cada mes · Cancelas cuando quieras y Premium queda" };
    default: return null;
  }
}

export function SaleWindowDirect({ reason, preview, onClose, detailsHref }: {
  reason: SaleReason; preview: SalePreview; onClose: () => void; detailsHref: string;
}) {
  const lang = useLang();
  const n = { ...saleNums(), ...preview.nums };
  const copy = saleCopy(reason, lang, n);
  const offer = pickOffer(copy.plan, { open: preview.open ?? true, premium: preview.premium, pro: preview.pro, bundle: preview.bundle });
  const perks = shortPerks(copy.plan === "pro" ? proPerks(lang, n) : premiumPerks(lang, n), copy.hl);
  const cta = directCta(offer, salePrices(lang));
  const [state, setState] = useState<"idle" | "opening" | "done">("idle");
  const owned = !cta;
  const fox: FoxPose = owned ? "boba" : copy.fox;

  const pay = () => {
    setState("opening");
    window.setTimeout(() => setState("done"), 900);
  };

  return (
    <SaleShell onClose={() => onClose()} labelId="proto-sale-title" phone={!!preview.phone} fox={fox} plan={copy.plan}>
      <PlanStamp plan={copy.plan} />
      <h2 id="proto-sale-title" className="sh-title"><Marked text={copy.title} /></h2>
      {owned ? (
        <p className="sh-sub">{copy.plan === "pro" ? "Ya tienes Pro: esto ya es tuyo." : "Ya eres Premium: esto ya es tuyo."}</p>
      ) : (
        <>
          <p className="sh-sub">{copy.sub}</p>
          <ul className="sh-list">
            {perks.map((p, i) => (
              <li key={p.key} data-hl={i === 0 && copy.hl ? "" : undefined}>
                <HandCheck className="sh-list__check" />
                <span><b>{p.text}</b><small>{p.sub}</small></span>
              </li>
            ))}
          </ul>
          <button type="button" className={`sh-btn sh-btn--${cta.plan} sh-btn--big`} data-sale-go="" onClick={pay} disabled={state === "opening"}>
            {state !== "opening" && <Sparkle className="sh-btn__spark" />}
            <span>{state === "opening" ? "Abriendo Creem…" : cta.label}</span>
          </button>
          <p className="px-fine">{cta.fine}</p>
          {state === "done" && <p className="px-protonote" role="status">Prototipo: acá se abre el pago seguro de Creem. No se cobra nada.</p>}
          <a className="px-details" href={detailsHref}>Ver detalles y comparar planes →</a>
        </>
      )}
    </SaleShell>
  );
}
