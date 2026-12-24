"use client";
/**
 * «Guardamos tus cosas» (2026-12-17 v2; 2026-12-19 v4 hoja de planes, con el zorrito dormido sobre el borde): lo que no entra en el plan quedó aparte
 * en pro_locked hasta una fecha real. Con Pro vuelve a su lugar (la restauración ya existía: corre cuando hay Pro).
 *  - free: cuenta gratis con cosas de más.
 *  - premium: terminó su Pro y sigue siendo Premium.
 *  - exPro: terminó su Pro y no tiene Premium.
 * Misma ventana que los paywalls; el botón lleva a /pro con el plan Pro destacado.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { premiumOpen } from "@/lib/premiumBuy";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import type { LockedRow } from "@/lib/proLocked";
import { hereForBack, paywallCta, pickOffer, proHref } from "./salesCopy";
import { Sparkle } from "./Fox";
import { HandPrice, Marked, PlanStamp, SaleShell, salePrices, useBundle, type SalePreview } from "./SaleWindow";

export function KeptNotice({ row, kind, onClose, preview }: { row: LockedRow; kind: "free" | "premium" | "exPro"; onClose: () => void; preview?: SalePreview }) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const date = new Date(row.until).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const count = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const things = [
    row.images.length ? count(row.images.length, es ? "imagen" : "image", es ? "imágenes" : "images") : "",
    row.stickers.length ? count(row.stickers.length, "sticker", "stickers") : "",
    row.music?.url ? (es ? "tu música" : "your music") : "",
  ].filter(Boolean);
  const premium = preview ? preview.premium : myPremiumNow();
  const bundleLive = useBundle(!!preview || premium);
  const bundle = preview ? preview.bundle : !!bundleLive;
  const offer = pickOffer("pro", { open: preview?.open ?? premiumOpen(), premium, pro: preview ? preview.pro : !!myProNow()?.tier, bundle });
  const from = kind === "free" ? "locked" : "pro_ended";
  const opened = useRef(Date.now());
  const done = useRef(false);
  const [going, setGoing] = useState(false);
  useEffect(() => { if (!preview) track("paywall_open", { plan: "pro", from, offer, v: 4 }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const close = useCallback((how: CloseHow) => {
    if (!done.current && !preview) { done.current = true; track("paywall_close", { plan: "pro", from, how, ms: Date.now() - opened.current, v: 4 }); rememberDismiss(from, how); }
    onClose();
  }, [from, onClose, preview]);

  const go = () => {
    if (preview) return;
    done.current = true;
    track("paywall_close", { plan: "pro", from, how: "buy", to: "pro_page", ms: Date.now() - opened.current, v: 4 });
    setGoing(true);
    window.location.href = proHref(from, "pro", hereForBack());
  };

  const and = es ? " y " : " and ";
  const list = things.length > 1 ? `${things.slice(0, -1).join(", ")}${and}${things[things.length - 1]}` : things[0] ?? (es ? "algunas cosas" : "a few things");
  const title = kind === "free"
    ? (es ? "Guardamos *tus cosas*" : "We saved *your things*")
    : (es ? "Tu Pro *terminó*" : "Your Pro *ended*");
  const line = es
    ? `${list[0].toUpperCase()}${list.slice(1)} quedan guardados hasta el ${date}. Con Pro vuelven a su lugar.`
    : `${list[0].toUpperCase()}${list.slice(1)} are saved until ${date}. With Pro they go back in place.`;
  const price = paywallCta(offer, lang, salePrices(lang));
  const canBuy = offer !== "owned" && offer !== "closed";

  return (
    <SaleShell onClose={close} labelId="ml-kept-title" phone={phone} fox="sleep" plan="pro">
      <PlanStamp plan="pro" />
      <h2 id="ml-kept-title" className="sh-title"><Marked text={title} /></h2>
      <p className="sh-sub">{line}</p>
      <p className="sh-warn">{es ? `Después del ${date} se borran.` : `After ${date} they're deleted.`}</p>
      {canBuy && (
        <>
          <HandPrice amount={price.amount} per={price.per} note={price.note} was={price.was} />
          <button type="button" className="sh-btn sh-btn--pro" data-sale-go="" onClick={go} disabled={going}>
            {!going && <Sparkle className="sh-btn__spark" />}
            <span>{going ? (es ? "Abriendo…" : "Opening…") : (es ? "Recuperarlas con Pro" : "Get them back with Pro")}</span>
          </button>
        </>
      )}
      <button type="button" className="sh-later" onClick={() => close("later")}>{es ? "entendido" : "got it"}</button>
    </SaleShell>
  );
}
