"use client";
/**
 * La ventana de venta (2026-12-17 v2; 2026-12-19 v3 con el zorrito): un solo componente para todos los paywalls.
 *  - Corta: el zorrito asomado arriba (la pose según el motivo), la etiqueta del plan, un título (lo que la persona quiso
 *    hacer), una línea, 3 beneficios con ícono (el que quiso usar primero), el precio a la vista y un botón.
 *  - El botón lleva a /pro (?from=motivo&plan=premium|pro&back=la ruta actual), donde está el detalle y la compra. El
 *    editor guarda lo pendiente al salir (beforeunload/pagehide con sendBeacon).
 *  - El plan sale del estado real de la cuenta (pickOffer): sin Premium → Premium (con 30 días de Pro si hay bundle);
 *    con Premium → Pro.
 *  - Mide la apertura (paywall_open) y el cierre (paywall_close, con cómo y cuánto tardó; ir a /pro = how "buy",
 *    to "pro_page") y lo recuerda en el navegador (paywallMemory) para no insistir.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myLimits, myPremiumNow, myProNow, LIMITS } from "@/lib/pro";
import { PREMIUM_DESIGNS, PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { premiumOpen, useProTrial } from "@/lib/premiumBuy";
import { CREEM_ON, PREMIUM_USD_SHOWN } from "@/lib/payProvider";
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";
import { PRICE_USD, PRO_TRIAL_DAYS } from "@/lib/paddle";
import { creemStatus } from "@/lib/creemBuy";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import { hereForBack, paywallCta, pickOffer, premiumPerks, proHref, proPerks, saleCopy, shortPerks, type SaleNums, type SalePlan, type SaleReason } from "./salesCopy";
import { Fox, PerkIcon, type FoxPose } from "./Fox";

export const salePrices = (lang: Lang) => ({
  premium: usdLabel(PREMIUM_USD_SHOWN, lang),
  pro: usdLabel(CREEM_ON ? CREEM_USD.pro : PRICE_USD.pro, lang),
  days: CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS,
});

export function saleNums(): SaleNums {
  const lim = myLimits();
  return {
    premImages: PREMIUM_PUBLISH.images, premStickers: PREMIUM_PUBLISH.stickers, premDesigns: PREMIUM_DESIGNS,
    proImages: LIMITS.pro.images, proStickers: LIMITS.pro.stickers, proChars: LIMITS.pro.postChars,
    haveImages: lim.images, haveStickers: lim.stickers,
  };
}

/** ¿Puede esta cuenta comprar el bundle? Una consulta por carga de página (la base lo decide). */
let bundleMemo: Promise<boolean> | null = null;
export function resetBundleMemo() { bundleMemo = null; }
export function useBundle(skip: boolean): boolean | null {
  const paddleTrial = useProTrial();
  const [v, setV] = useState<boolean | null>(CREEM_ON ? null : false);
  useEffect(() => {
    if (!CREEM_ON || skip) return;
    let live = true;
    bundleMemo ??= creemStatus().then(s => s.bundle_ok, () => false);
    void bundleMemo.then(b => { if (live) setV(b); });
    return () => { live = false; };
  }, [skip]);
  return CREEM_ON ? v : paddleTrial;
}

export interface SalePreview { premium: boolean; pro: boolean; bundle: boolean; open?: boolean; phone?: boolean; nums?: Partial<SaleNums> }

export function CloseGlyph() {
  return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M2.5 2.5l7 7m0-7l-7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>;
}

/** El marco: ventana en la compu, hoja desde abajo en el celular, con el zorrito asomado por arriba. Esc y tocar afuera cierran. */
export function SaleShell({ title, onClose, children, labelId, phone, fox, plan }: {
  title: string; onClose: (how: CloseHow) => void; children: React.ReactNode; labelId: string; phone: boolean; fox?: FoxPose; plan?: SalePlan;
}) {
  const lang = useLang();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose("esc"); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="ml-sale" data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} data-plan={plan} lang={lang}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose("scrim"); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={labelId} className="ml-sale__win" data-fox={fox}>
        {fox && <Fox pose={fox} width={fox === "peek" ? (phone ? 140 : 156) : (phone ? 118 : 132)} className="ml-sale__fox" eager />}
        {phone && <span className="ml-sale__grab" aria-hidden />}
        <div className="ml-sale__bar">
          <span className="ml-sale__title">{title}</span>
          <button type="button" className="ml-sale__x" onClick={() => onClose("x")} aria-label={lang === "es" ? "Cerrar" : "Close"}><CloseGlyph /></button>
        </div>
        <div className="ml-sale__body">{children}</div>
      </section>
    </div>
  );
}

/** La etiqueta del plan (Premium verde, Pro rosa). */
export function PlanTag({ plan }: { plan: SalePlan }) {
  return <span className={`ml-sale__tag ml-sale__tag--${plan}`}>{plan === "pro" ? "myLand Pro" : "myLand Premium"}</span>;
}

export function SaleWindow({ reason, onClose, ask, preview }: {
  reason: SaleReason; onClose: () => void; ask?: string; preview?: SalePreview; onBought?: () => void;
}) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const n = { ...saleNums(), ...preview?.nums };
  const copy = saleCopy(reason, lang, n);
  const premium = preview ? preview.premium : myPremiumNow();
  const pro = preview ? preview.pro : !!myProNow()?.tier;
  const bundleLive = useBundle(!!preview || premium);
  const bundle = preview ? preview.bundle : bundleLive;
  const open = preview?.open ?? premiumOpen();
  const offer = pickOffer(copy.plan, { open, premium, pro, bundle: !!bundle });
  // Lo que se muestra: los beneficios del plan que pide el motivo; /pro decide qué se compra.
  const showPlan: SalePlan = copy.plan;
  const perks = shortPerks(showPlan === "pro" ? proPerks(lang, n) : premiumPerks(lang, n), copy.hl);
  const { cta, price } = paywallCta(offer, lang, salePrices(lang));
  const opened = useRef(Date.now());
  const closedRef = useRef(false);
  const [going, setGoing] = useState(false);

  useEffect(() => {
    if (preview) return;
    track("paywall_open", { plan: copy.plan, from: reason, offer, v: 3 });
    // Solo la primera vez (la oferta puede cambiar cuando llega el bundle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { document.querySelector<HTMLElement>(".ml-sale [data-sale-go]")?.focus({ preventScroll: true }); }, []);

  const close = useCallback((how: CloseHow) => {
    if (!closedRef.current && !preview) {
      closedRef.current = true;
      track("paywall_close", { plan: copy.plan, from: reason, how, ms: Math.min(Date.now() - opened.current, 600_000), v: 3 });
      rememberDismiss(reason, how);
    }
    onClose();
  }, [copy.plan, onClose, preview, reason]);

  const go = () => {
    if (preview) return;
    closedRef.current = true;  // ir a /pro no es un rechazo
    track("paywall_close", { plan: copy.plan, from: reason, how: "buy", to: "pro_page", ms: Date.now() - opened.current, v: 3 });
    setGoing(true);
    const plan: SalePlan = offer === "pro" || offer === "proNeedsPremium" ? "pro" : copy.plan;
    window.location.href = proHref(reason, plan, hereForBack());
  };

  const owned = offer === "owned" || offer === "closed";
  const fox: FoxPose = offer === "closed" ? "sleep" : owned ? "boba" : copy.fox;

  return (
    <SaleShell title="myLand" onClose={close} labelId="ml-sale-title" phone={phone} fox={fox} plan={showPlan}>
      {ask && <p className="ml-sale__ask">{ask}</p>}
      <PlanTag plan={showPlan} />
      <h2 id="ml-sale-title" className="ml-sale__h">{copy.title}</h2>
      {owned ? (
        <p className="ml-sale__p">{offer === "closed" ? (es ? "Los pagos vuelven muy pronto." : "Payments are back very soon.")
          : showPlan === "pro" ? (es ? "Ya tienes Pro: esto ya es tuyo." : "You already have Pro: this is yours.") : (es ? "Ya eres Premium: esto ya es tuyo." : "You're already Premium: this is yours.")}</p>
      ) : (
        <>
          <p className="ml-sale__p">{copy.sub}</p>
          <ul className="ml-sale__perks">
            {perks.map((p, i) => (
              <li key={p.key} data-hl={i === 0 && copy.hl ? "" : undefined}>
                <span className="ml-sale__picon"><PerkIcon k={p.key} size={20} /></span>
                <b>{p.text}</b>
                <small>{p.sub}</small>
              </li>
            ))}
          </ul>
          <button type="button" className={`ml-go ml-go--${offer === "pro" || offer === "proNeedsPremium" ? "pro" : "premium"}`} data-sale-go="" onClick={go} disabled={going}>
            <span>{going ? (es ? "Abriendo…" : "Opening…") : cta}</span>
            {!going && <PerkIcon k="arrow" size={18} />}
          </button>
          <p className="ml-sale__price">{price}</p>
        </>
      )}
      <button type="button" className="ml-sale__later" onClick={() => close("later")}>{owned ? (es ? "Cerrar" : "Close") : (es ? "Ahora no" : "Not now")}</button>
    </SaleShell>
  );
}
