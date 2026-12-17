"use client";
/**
 * «Guardamos tus cosas» (2026-12-17, reemplaza LockedNotice y ProEndedNotice): lo que no entra en el plan quedó aparte
 * en pro_locked hasta una fecha real. Con Pro vuelve a su lugar (la restauración ya existía: corre cuando hay Pro).
 *  - free: cuenta gratis con cosas de más.
 *  - premium: terminó su Pro y sigue siendo Premium.
 *  - exPro: terminó su Pro y no tiene Premium.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { premiumOpen, buyPremium } from "@/lib/premiumBuy";
import { PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import type { LockedRow } from "@/lib/proLocked";
import { creemStatus } from "@/lib/creemBuy";
import { CREEM_ON } from "@/lib/payProvider";
import { offerText, pickOffer } from "./salesCopy";
import { PayLine, SaleShell, salePrices, Ticket, type SalePreview } from "./SaleWindow";

export function KeptNotice({ row, kind, onClose, preview }: { row: LockedRow; kind: "free" | "premium" | "exPro"; onClose: () => void; preview?: SalePreview }) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const date = new Date(row.until).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const chips = [
    row.images.length ? n(row.images.length, es ? "imagen" : "image", es ? "imágenes" : "images") : "",
    row.stickers.length ? n(row.stickers.length, "sticker", "stickers") : "",
    row.music?.url ? (es ? "tu música" : "your music") : "",
  ].filter(Boolean);
  const premium = preview ? preview.premium : myPremiumNow();
  const [bundleLive, setBundleLive] = useState(false);
  useEffect(() => { if (CREEM_ON && !preview && !premium) void creemStatus().then(s => setBundleLive(s.bundle_ok), () => {}); }, [preview, premium]);
  const bundle = preview ? preview.bundle : bundleLive;
  const offer = pickOffer("pro", { open: preview?.open ?? premiumOpen(), premium, pro: preview ? preview.pro : !!myProNow()?.tier, bundle });
  const t = offerText(offer, lang, salePrices(lang));
  const from = kind === "free" ? "locked" : "pro_ended";
  const opened = useRef(Date.now());
  const done = useRef(false);
  useEffect(() => { if (!preview) track("paywall_open", { plan: "pro", from, offer }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const close = useCallback((how: CloseHow) => {
    if (!done.current && !preview) { done.current = true; track("paywall_close", { plan: "pro", from, how, ms: Date.now() - opened.current }); rememberDismiss(from, how); }
    onClose();
  }, [from, onClose, preview]);

  const go = async () => {
    if (preview) return;
    done.current = true;
    track("paywall_close", { plan: "pro", from, how: "buy", ms: Date.now() - opened.current });
    if (offer === "bundle") { await buyPremium({ from, lang }); return; }
    window.location.href = `/pro?from=${from}${offer === "pro" ? "&plan=pro" : ""}`;
  };

  const head = kind === "premium"
    ? { kick: es ? "Tu Pro terminó" : "Your Pro ended", title: es ? "Premium se queda contigo" : "Premium stays with you",
      sub: es ? `Tu insignia y tus efectos son tuyos para siempre. Premium tiene lugar para ${PREMIUM_PUBLISH.stickers} stickers y ${PREMIUM_PUBLISH.images} imágenes: lo demás quedó guardado aparte.`
        : `Your badge and effects are yours forever. Premium has room for ${PREMIUM_PUBLISH.stickers} stickers and ${PREMIUM_PUBLISH.images} images: the rest is saved aside.` }
    : kind === "exPro"
    ? { kick: es ? "Tu Pro terminó" : "Your Pro ended", title: es ? "Guardamos lo que tenías con Pro" : "We saved what you had with Pro",
      sub: es ? "Volviste al plan gratis. Lo que no entra quedó guardado aparte, sin borrar." : "You're back on the free plan. What doesn't fit is saved aside, not deleted." }
    : { kick: es ? "Tus cosas están guardadas" : "Your things are saved", title: es ? "Guardamos lo que no entra en tu plan" : "We saved what doesn't fit your plan",
      sub: es ? "Tu plan gratis tiene menos lugar, así que pusimos aparte lo que sobraba. Nada se borró todavía." : "Your free plan has less room, so we set the extra aside. Nothing has been deleted yet." };

  return (
    <SaleShell addr="guardado" onClose={close} labelId="ml-kept-title" phone={phone}>
      <div className="ml-sale__stage">
        <div className="sd-kept">
          <div className="sd-kept__chips">{(chips.length ? chips : [es ? "algunas cosas" : "a few things"]).map(c => <span key={c}>{c}</span>)}</div>
          <div className="sd-kept__date">{es ? `hasta el ${date}` : `until ${date}`}<small>{es ? "después se borran" : "deleted after that"}</small></div>
        </div>
      </div>
      <div className="ml-sale__main">
        <p className="ml-sale__kick">{head.kick}</p>
        <h2 id="ml-kept-title" className="ml-sale__h">{head.title}</h2>
        <p className="ml-sale__sub">{head.sub}</p>
        <ul className="ml-sale__perks">
          <li>{es ? `Con Pro todo vuelve a su lugar si vuelves antes del ${date}.` : `With Pro everything goes back in place if you return before ${date}.`}</li>
          <li>{es ? "Después de esa fecha se borra." : "After that date it's deleted."}</li>
        </ul>
        <Ticket offer={offer} lang={lang} />
        <div className="ml-sale__acts">
          {t.brief && offer !== "owned" && offer !== "closed" && <p className="ml-sale__brief">{t.brief}</p>}
          {offer !== "owned" && offer !== "closed" && <button type="button" className="ml-sale__go" onClick={go}>{offer === "bundle" ? t.cta : es ? "Recuperar con Pro" : "Get it back with Pro"}</button>}
          <button type="button" className="ml-sale__later" onClick={() => close("later")}>{es ? "Entendido" : "Got it"}</button>
        </div>
        {(offer === "bundle" || offer === "pro") && <PayLine lang={lang} />}
        {t.fine && <p className="ml-sale__fine">{t.fine}</p>}
      </div>
    </SaleShell>
  );
}
