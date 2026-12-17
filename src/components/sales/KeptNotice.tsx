"use client";
/**
 * «Guardamos tus cosas» (2026-12-17, v2; reemplaza LockedNotice y ProEndedNotice): lo que no entra en el plan quedó
 * aparte en pro_locked hasta una fecha real. Con Pro vuelve a su lugar (la restauración ya existía: corre cuando hay Pro).
 *  - free: cuenta gratis con cosas de más.
 *  - premium: terminó su Pro y sigue siendo Premium (ve solo Pro).
 *  - exPro: terminó su Pro y no tiene Premium.
 * Misma ventana y misma tarjeta única que los paywalls.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { premiumOpen, buyPremium } from "@/lib/premiumBuy";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import type { LockedRow } from "@/lib/proLocked";
import { creemCheckout } from "@/lib/creemBuy";
import { CREEM_ON } from "@/lib/payProvider";
import { pickOffer } from "./salesCopy";
import { OfferCard } from "./OfferCard";
import { SaleShell, saleNums, salePrices, useBundle, type SalePreview } from "./SaleWindow";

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
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (!preview) track("paywall_open", { plan: "pro", from, offer }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const close = useCallback((how: CloseHow) => {
    if (!done.current && !preview) { done.current = true; track("paywall_close", { plan: "pro", from, how, ms: Date.now() - opened.current }); rememberDismiss(from, how); }
    onClose();
  }, [from, onClose, preview]);

  const go = async () => {
    if (preview) return;
    done.current = true;
    track("paywall_close", { plan: "pro", from, how: "buy", ms: Date.now() - opened.current });
    setBusy(es ? "Abriendo el pago…" : "Opening checkout…");
    if (offer === "pro") {
      if (!CREEM_ON) { window.location.href = `/pro?from=${from}&plan=pro`; return; }
      const r = await creemCheckout("pro", from);
      if (!r.ok) { setBusy(null); done.current = false; }
      return;
    }
    await buyPremium({ from, lang });
    setBusy(null);
  };

  const and = es ? " y " : " and ";
  const list = things.length > 1 ? `${things.slice(0, -1).join(", ")}${and}${things[things.length - 1]}` : things[0] ?? (es ? "algunas cosas" : "a few things");
  const title = kind === "free"
    ? (es ? "Guardamos lo que no entra en tu plan" : "We saved what doesn't fit your plan")
    : (es ? "Tu Pro terminó" : "Your Pro ended");
  const line = es
    ? `${list[0].toUpperCase()}${list.slice(1)} quedan guardados hasta el ${date}. Con Pro vuelven a su lugar; después se borran.`
    : `${list[0].toUpperCase()}${list.slice(1)} are saved until ${date}. With Pro they go back in place; after that they're deleted.`;

  return (
    <SaleShell title={kind === "free" ? "myLand" : "myLand Pro"} onClose={close} labelId="ml-kept-title" phone={phone}>
      <h2 id="ml-kept-title" className="ml-sale__h">{title}</h2>
      <p className="ml-sale__p">{line}</p>
      {offer !== "owned" && offer !== "closed" && (
        <OfferCard offer={offer} lang={lang} prices={salePrices(lang)} nums={{ ...saleNums(), ...preview?.nums }} hl="room" plan="pro" onBuy={go} busy={busy} />
      )}
      <button type="button" className="ml-sale__later" onClick={() => close("later")}>{es ? "Entendido" : "Got it"}</button>
    </SaleShell>
  );
}
