"use client";
/**
 * La ventana de venta (2026-12-17, v2): un solo componente para todos los paywalls, con el look de MyLand OS (marco de
 * vidrio, título con brillo, cierre rojo de gel e interior opaco; hoja desde abajo en el celular).
 *  - Un título corto (lo que la persona quiso hacer) y la tarjeta única de compra (OfferCard), que sale del estado real
 *    de la cuenta: sin Premium → Premium + 30 días de Pro (un pago de 4,99); con Premium → solo Pro.
 *  - Mide la apertura (paywall_open) y el cierre (paywall_close, con cómo y cuánto tardó) y lo recuerda en el navegador
 *    (paywallMemory) para no insistir.
 * Comprar no cambió: Premium/bundle → buyPremium (checkout de Creem o Paddle); Pro → el checkout de Pro de Creem
 * (creemCheckout, el mismo que abría /pro) o, con Paddle, /pro.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myLimits, myPremiumNow, myProNow, loadMyPro, LIMITS } from "@/lib/pro";
import { PREMIUM_DESIGNS, PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { buyPremium, premiumOpen, useProTrial, type BuyResult } from "@/lib/premiumBuy";
import { CREEM_ON, PREMIUM_USD_SHOWN } from "@/lib/payProvider";
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";
import { PRICE_USD, PRO_TRIAL_DAYS } from "@/lib/paddle";
import { creemCheckout, creemStatus } from "@/lib/creemBuy";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { pickOffer, saleCopy, type SaleNums, type SaleReason } from "./salesCopy";
import { OfferCard } from "./OfferCard";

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

/** El marco MyLand OS: ventana en la compu, hoja desde abajo en el celular. Esc y tocar afuera cierran. */
export function SaleShell({ title, onClose, children, labelId, phone }: {
  title: string; onClose: (how: CloseHow) => void; children: React.ReactNode; labelId: string; phone: boolean;
}) {
  const lang = useLang();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose("esc"); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="ml-sale" data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} lang={lang}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose("scrim"); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={labelId} className="ml-sale__win">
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

export function SaleWindow({ reason, onClose, ask, preview, onBought }: {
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
  const [state, setState] = useState<BuyResult | "waiting" | "busy" | null>(null);
  const [done, setDone] = useState(false);
  const opened = useRef(Date.now());
  const closedRef = useRef(false);

  useEffect(() => {
    if (preview) return;
    track("paywall_open", { plan: copy.plan, from: reason, offer });
    // Solo la primera vez (la oferta puede cambiar cuando llega el bundle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { document.querySelector<HTMLButtonElement>(".ml-sale [data-sale-go]")?.focus({ preventScroll: true }); }, []);

  const close = useCallback((how: CloseHow) => {
    if (!closedRef.current && !preview && !done) {
      closedRef.current = true;
      track("paywall_close", { plan: copy.plan, from: reason, how, ms: Math.min(Date.now() - opened.current, 600_000) });
      rememberDismiss(reason, how);
    }
    onClose();
  }, [copy.plan, done, onClose, preview, reason]);

  const go = async () => {
    if (preview) return;
    closedRef.current = true;  // ir a pagar no es un rechazo
    track("paywall_close", { plan: copy.plan, from: reason, how: "buy", ms: Date.now() - opened.current });
    if (offer === "pro") {
      if (!CREEM_ON) { window.location.href = `/pro?from=${encodeURIComponent(reason)}&plan=pro`; return; }
      setState("busy");
      const r = await creemCheckout("pro", reason);
      if (!r.ok) { setState({ kind: "failed" }); closedRef.current = false; }
      return;
    }
    setState("busy");
    const r = await buyPremium({ from: reason, lang, onPaid: () => setState("waiting") });
    if (r.kind === "premium") { resetBundleMemo(); void loadMyPro(true); setDone(true); setState(null); onBought?.(); return; }
    if (r.kind === "closed" || r.kind === "login") { setState(null); closedRef.current = false; return; }
    setState(r);
    closedRef.current = false;
  };

  const winTitle = offer === "pro" || (copy.plan === "pro" && offer === "owned") ? "myLand Pro" : "myLand Premium";

  if (done) {
    return (
      <SaleShell title="myLand Premium" onClose={() => onClose()} labelId="ml-sale-done" phone={phone}>
        <div className="ml-sale__done">
          <PremiumBadge size={56} title={null} />
          <h2 id="ml-sale-done" className="ml-sale__h">{es ? "Ya eres Premium" : "You're Premium"}</h2>
          <p className="ml-sale__p">{es ? "Tu insignia ya está al lado de tu @ y lo que querías hacer ya está desbloqueado." : "Your badge is next to your @ and what you wanted to do is unlocked."}</p>
          <button type="button" className="mo-cta" data-sale-go="" onClick={() => onClose()}><span className="mo-cta__main">{es ? "Seguir" : "Continue"}</span></button>
        </div>
      </SaleShell>
    );
  }

  const busyLabel = state === "busy" ? (es ? "Abriendo el pago…" : "Opening checkout…") : state === "waiting" ? (es ? "Activando…" : "Activating…") : null;
  const owned = offer === "owned" || offer === "closed";

  return (
    <SaleShell title={winTitle} onClose={close} labelId="ml-sale-title" phone={phone}>
      {ask && <p className="ml-sale__ask">{ask}</p>}
      <h2 id="ml-sale-title" className="ml-sale__h">{copy.title}</h2>
      {owned
        ? <p className="ml-sale__p">{offer === "closed" ? (es ? "Los pagos vuelven muy pronto." : "Payments are back very soon.")
          : copy.plan === "pro" ? (es ? "Ya tienes Pro: esto ya es tuyo." : "You already have Pro: this is yours.") : (es ? "Ya eres Premium: esto ya es tuyo." : "You're already Premium: this is yours.")}</p>
        : <OfferCard offer={offer} lang={lang} prices={salePrices(lang)} nums={n} hl={copy.hl} extra={copy.extra} plan={copy.plan} onBuy={go} busy={busyLabel} />}
      {state && typeof state === "object" && state.kind === "failed" && (
        <p className="ml-sale__status" role="alert">{es ? "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo." : "Couldn't open the checkout. Check your connection (or ad blocker) and try again."}</p>
      )}
      {state && typeof state === "object" && state.kind === "slow" && (
        <p className="ml-sale__status" role="status">{es ? "El pago salió bien. Puede tardar unos minutos en activarse: recarga en un rato." : "Your payment went through. It can take a few minutes to activate: reload in a bit."}</p>
      )}
      <button type="button" className="ml-sale__later" onClick={() => close("later")}>{owned ? (es ? "Cerrar" : "Close") : (es ? "Ahora no" : "Not now")}</button>
    </SaleShell>
  );
}
