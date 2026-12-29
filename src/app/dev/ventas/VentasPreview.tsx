"use client";
/**
 * Vista previa de las pantallas de venta con estados forzados (solo desarrollo: /dev/* da 404 en producción).
 *  ?r=<motivo>&s=bundle|premium|pro|needs|owned[&phone=1]   paywall
 *  ?kept=free|premium|exPro[&s=…]                            «Guardamos tus cosas»
 *  ?nudge=<motivo>                                            recordatorio
 *  ?page=pro&s=out|bundle|premium|pro|owned[&from=<motivo>&plan=premium|pro&msg=premDone|proDone|failed|slow]  /store
 *  ?xmas=ad|form|paid|got|done[&phone=1]                    Navidad: regalar Premium (y ?page=pro&gift=1)
 *  ?share=1                                                   «¡Tu card está lista!» + aviso al copiar el link (cuenta gratis)
 */
import React, { useEffect, useState } from "react";
import { SaleWindow, type SalePreview } from "@/components/sales/SaleWindow";
import { KeptNotice } from "@/components/sales/KeptNotice";
import { RecoveryNudge } from "@/components/sales/RecoveryNudge";
import { ProPricing, type ProPagePreview } from "@/components/pro/ProPricing";
import type { SaleReason } from "@/components/sales/salesCopy";
import { CardReadySheet } from "@/components/explore/PhoneGuide";
import { GiftForm, GiftPaid, PremiumGiftOpen, XmasAd } from "@/components/sales/PremiumGift";
import { PaywallHost } from "@/components/pro/Paywall";

const STATES: Record<string, Omit<SalePreview, "phone">> = {
  bundle: { premium: false, pro: false, bundle: true },
  premium: { premium: false, pro: false, bundle: false },
  pro: { premium: true, pro: false, bundle: false },
  needs: { premium: false, pro: false, bundle: false },
  owned: { premium: true, pro: true, bundle: false },
};

const PAGE: Record<string, ProPagePreview> = {
  out: { signedIn: false, premium: false, pro: false, bundle: true },
  bundle: { signedIn: true, premium: false, pro: false, bundle: true },
  premium: { signedIn: true, premium: false, pro: false, bundle: false },
  pro: { signedIn: true, premium: true, pro: false, bundle: false },
  owned: { signedIn: true, premium: true, pro: true, bundle: false },
};

/** &card=1: la Store con la card de quien mira (una más ancha, para ver que entra). */
const OWN = { id: "own", x: 900, y: 300, w: 360, h: 380, zIndex: 9, layer: 2, depth: 0.5, rotation: 6, format: "vertical", photo: "/mascot/fox-boba.webp", name: "mateo", handle: "mateo", status: "hago beats de noche",
  photoX: 50, photoY: 34, textX: 50, textY: 72, photoSize: "md", bgColor: "#F2C7DA", bgImage: "/temas/bg_satin.webp", nameColor: "#3A1026", textColor: "#3A1026", borderRadius: 26, opacity: 1, isPublic: true, effects: {} } as unknown as ProPagePreview["card"];

export default function VentasPreview() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); }, []);
  if (!q) return null;
  if (q.get("page") === "pro") {
    const plan = q.get("plan");
    return <ProPricing preview={{ ...(PAGE[q.get("s") ?? "out"] ?? PAGE.out), from: q.get("from") ?? undefined,
      plan: plan === "pro" || plan === "premium" ? plan : undefined, gift: q.get("gift") === "1", founder: q.get("f") === "mine" || q.get("msg") === "founderDone" ? { mine: 6, next: 6 } : { mine: null, next: Number(q.get("f") ?? 6) || null },
      founderOpen: q.get("soon") !== "1", wantFounder: plan === "founder", msg: (q.get("msg") ?? "") as ProPagePreview["msg"], card: q.get("card") === "1" ? OWN : undefined }} />;
  }
  if (q.get("share") === "1") {
    return <div style={{ position: "fixed", inset: 0, background: "#0E0C12" }}><CardReadySheet handle="luna" onClose={() => {}} /><PaywallHost /></div>;
  }
  const phone = q.get("phone") === "1";
  const x = q.get("xmas");
  if (x) {
    const pv = { phone, me: "luna", premium: q.get("prem") === "1" }, no = () => {}, code = "pm0123456789abcdef0123", got = { code, from: "luna", message: "¡Feliz Navidad! Ahora sí, ponle holo a tu card." };
    return <div style={{ position: "fixed", inset: 0, background: "var(--ml-bg)" }}>
      {x === "ad" ? <XmasAd preview={pv} onClose={no} /> : x === "form" ? <GiftForm from="dev" preview={pv} onClose={no} />
        : x === "paid" ? <GiftPaid giftRef="" preview={{ ...pv, code, to: "mateo" }} onClose={no} />
        : <PremiumGiftOpen gift={got} preview={pv} onClose={no} done0={x === "done"} />}
    </div>;
  }
  const st = { open: true, ...STATES[q.get("s") ?? "bundle"], phone, nums: { haveImages: 3, haveStickers: 3 } };
  const kept = q.get("kept");
  const nudge = q.get("nudge");
  const until = new Date(Date.now() + 3 * 86400000).toISOString();
  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--ml-bg)" }}>
      {kept ? <KeptNotice kind={kept as "free"} preview={st} onClose={() => {}}
        row={{ images: [{}, {}, {}, {}] as never, stickers: [{}, {}] as never, music: { url: "x" } as never, until } as never} />
        : nudge ? <RecoveryNudge reason={nudge} preview={{ phone }} onClose={() => {}} />
        : <SaleWindow reason={(q.get("r") ?? "premium") as SaleReason} preview={st} onClose={() => {}} ask={q.get("ask") ?? undefined} />}
    </div>
  );
}
