"use client";
/**
 * La ventana de venta (2026-12-17): un solo componente para todos los paywalls.
 *  - Arriba / a la izquierda: la demo de lo que la persona quiso hacer.
 *  - A la derecha / abajo: por qué le sirve, el plan que lo resuelve y un «ticket» con el precio de hoy, qué pasa después
 *    y cómo se cancela. Un solo botón principal y «Ahora no».
 *  - La oferta sale del estado real de la cuenta (pickOffer): bundle (4,99 = Premium + 30 días de Pro), Premium solo,
 *    Pro mensual (ya es Premium) o, sin Premium y sin bundle, los dos pasos hasta Pro.
 *  - Mide la apertura (paywall_open) y el cierre (paywall_close, con cómo y cuánto tardó) y lo recuerda en el navegador
 *    (paywallMemory) para no insistir.
 * Comprar no cambió: Premium/bundle → buyPremium (checkout de Creem o Paddle); Pro → /pro, que abre su confirmación.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myLimits, myPremiumNow, myProNow, loadMyPro, LIMITS } from "@/lib/pro";
import { PREMIUM_DESIGNS, PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { buyPremium, premiumOpen, useProTrial, type BuyResult } from "@/lib/premiumBuy";
import { CREEM_LIVE, CREEM_ON, PREMIUM_USD_SHOWN } from "@/lib/payProvider";
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";
import { PRICE_USD, PRO_TRIAL_DAYS } from "@/lib/paddle";
import { creemStatus } from "@/lib/creemBuy";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import { PRO_BADGE } from "@/lib/proCore";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { offerText, pickOffer, saleCopy, type SaleNums, type SaleOffer, type SaleReason } from "./salesCopy";
import { SaleDemoView } from "./SaleDemos";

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
function useBundle(skip: boolean): boolean | null {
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

/** El marco: ventana retro en la compu, hoja desde abajo en el celular. Esc y tocar afuera cierran. */
export function SaleShell({ addr, onClose, children, narrow, labelId, phone }: {
  addr: string; onClose: (how: CloseHow) => void; children: React.ReactNode; narrow?: boolean; labelId: string; phone: boolean;
}) {
  const lang = useLang();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose("esc"); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className={"ml-sale"} data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} lang={lang}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose("scrim"); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={labelId} className={`ml-sale__win${narrow ? " ml-sale__win--narrow" : ""}`}>
        {phone && <span className="ml-sale__grab" aria-hidden />}
        <div className="ml-sale__bar">
          <span className="ml-sale__dots" aria-hidden><i /><i /><i /></span>
          <span className="ml-sale__addr" aria-hidden>myland://<b>{addr}</b></span>
          <button type="button" className="ml-sale__x" onClick={() => onClose("x")} aria-label={lang === "es" ? "Cerrar" : "Close"}>×</button>
        </div>
        <div className="ml-sale__body">{children}</div>
      </section>
    </div>
  );
}

export function Ticket({ offer, lang }: { offer: SaleOffer; lang: Lang }) {
  const t = offerText(offer, lang, salePrices(lang));
  if (!t.lines.length) return null;
  return (
    <div className="ml-sale__ticket">
      {t.lines.map(l => (
        <div key={l.when} className="ml-sale__line">
          <span className="ml-sale__when">{l.when}</span>
          <span className="ml-sale__what">{l.what}<small>{l.note}</small></span>
        </div>
      ))}
    </div>
  );
}

function Lock() {
  return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><rect x="2" y="5.2" width="8" height="5.8" rx="1.2" fill="currentColor" /><path d="M3.8 5.2V3.9a2.2 2.2 0 014.4 0v1.3" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>;
}

export function PayLine({ lang }: { lang: Lang }) {
  const es = lang === "es";
  const who = CREEM_ON ? "Creem" : "Paddle";
  return (
    <p className="ml-sale__pay"><Lock />{es ? `Pago seguro en la página de ${who}${CREEM_ON && !CREEM_LIVE ? " (modo de prueba)" : ""}` : `Secure payment on ${who}'s page${CREEM_ON && !CREEM_LIVE ? " (test mode)" : ""}`}</p>
  );
}

const ASK_PLANS: Partial<Record<SaleReason, true>> = { plans: true };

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
  const t = offerText(offer, lang, salePrices(lang));
  const [state, setState] = useState<BuyResult | "waiting" | "busy" | null>(null);
  const [done, setDone] = useState(false);
  const opened = useRef(Date.now());
  const closedRef = useRef(false);
  const goRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (preview) return;
    track("paywall_open", { plan: copy.plan, from: reason, offer });
    // Solo la primera vez (la oferta puede cambiar cuando llega el bundle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { goRef.current?.focus({ preventScroll: true }); }, []);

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
    if (offer === "pro" || offer === "proNeedsPremium") {
      track("paywall_close", { plan: copy.plan, from: reason, how: "buy", ms: Date.now() - opened.current });
      window.location.href = `/pro?from=${encodeURIComponent(reason)}${offer === "pro" ? "&plan=pro" : ""}`;
      return;
    }
    track("paywall_close", { plan: copy.plan, from: reason, how: "buy", ms: Date.now() - opened.current });
    setState("busy");
    const r = await buyPremium({ from: reason, lang, onPaid: () => setState("waiting") });
    if (r.kind === "premium") { resetBundleMemo(); void loadMyPro(true); setDone(true); setState(null); onBought?.(); return; }
    if (r.kind === "closed" || r.kind === "login") { setState(null); closedRef.current = false; return; }
    setState(r);
    closedRef.current = false;
  };

  const addr = copy.plan === "pro" ? "pro" : reason === "plans" ? "planes" : "premium";

  if (done) {
    return (
      <SaleShell addr="premium/listo" onClose={() => onClose()} labelId="ml-sale-done" phone={phone} narrow>
        <div className="ml-sale__done">
          <PremiumBadge size={64} title={null} />
          <h3 id="ml-sale-done">{es ? "Ya eres Premium" : "You're Premium"}</h3>
          <p>{es ? "Tu insignia ya está al lado de tu @. Lo que querías hacer ya está desbloqueado." : "Your badge is already next to your @. What you wanted to do is unlocked."}</p>
          <button type="button" className="ml-sale__go" style={{ maxWidth: 260 }} onClick={() => onClose()}>{es ? "Seguir" : "Continue"}</button>
        </div>
      </SaleShell>
    );
  }

  const planTag = copy.plan === "pro"
    // eslint-disable-next-line @next/next/no-img-element
    ? <span className="ml-sale__plan"><img src={PRO_BADGE} alt="" width={20} height={20} />myLand Pro</span>
    : <span className="ml-sale__plan"><PremiumBadge size={20} title={null} />myLand Premium</span>;

  const busy = state === "busy" || state === "waiting";
  const label = state === "busy" ? (es ? "Abriendo el pago…" : "Opening checkout…") : state === "waiting" ? (es ? "Activando…" : "Activating…") : t.cta;
  const isPlans = !!ASK_PLANS[reason];

  return (
    <SaleShell addr={addr} onClose={close} labelId="ml-sale-title" phone={phone}>
      <div className={`ml-sale__stage${isPlans && phone ? " ml-sale__stage--tall" : ""}`}>
        <SaleDemoView demo={copy.demo} lang={lang} n={n} plan={copy.plan} premPrice={salePrices(lang).premium} proPrice={salePrices(lang).pro} />
        {!isPlans && <span className="ml-sale__cap">{es ? "vista previa" : "preview"}</span>}
      </div>
      <div className="ml-sale__main">
        {planTag}
        <p className="ml-sale__kick">{ask ?? copy.kicker}</p>
        <h2 id="ml-sale-title" className="ml-sale__h">{copy.title}</h2>
        <p className="ml-sale__sub">{copy.sub}</p>
        {!isPlans && <ul className="ml-sale__perks">{copy.perks.map(p => <li key={p}>{p}</li>)}</ul>}
        {offer === "owned"
          ? <p className="ml-sale__owned">{copy.plan === "pro" ? (es ? "Ya tienes Pro: esto ya es tuyo." : "You already have Pro: this is yours.") : (es ? "Ya eres Premium." : "You're already Premium.")}</p>
          : <Ticket offer={offer} lang={lang} />}
        {state && typeof state === "object" && state.kind === "failed" && (
          <p className="ml-sale__status ml-sale__status--warn" role="alert">{es ? "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo." : "Couldn't open the checkout. Check your connection (or ad blocker) and try again."}</p>
        )}
        {state && typeof state === "object" && state.kind === "slow" && (
          <p className="ml-sale__status" role="status">{es ? "El pago salió bien. Puede tardar unos minutos en activarse: recarga en un rato." : "Your payment went through. It can take a few minutes to activate: reload in a bit."}</p>
        )}
        <div className="ml-sale__acts">
          {t.brief && offer !== "owned" && offer !== "closed" && <p className="ml-sale__brief">{t.brief}</p>}
          {offer !== "owned" && (
            <button ref={goRef} type="button" className="ml-sale__go" disabled={offer === "closed" || busy} onClick={go}>{label}</button>
          )}
          <button type="button" className="ml-sale__later" onClick={() => close("later")}>{offer === "owned" ? (es ? "Cerrar" : "Close") : (es ? "Ahora no" : "Not now")}</button>
        </div>
        {offer !== "owned" && offer !== "closed" && <>
          {(offer === "bundle" || offer === "premium" || offer === "pro") && <PayLine lang={lang} />}
          <p className="ml-sale__fine">
            {t.fine}{" · "}<a href={`/pro?from=${encodeURIComponent(reason)}`}>{es ? "Ver todos los planes" : "See all plans"}</a>
          </p>
        </>}
      </div>
    </SaleShell>
  );
}
