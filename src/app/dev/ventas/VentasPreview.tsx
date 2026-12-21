"use client";
/**
 * Vista previa de las pantallas de venta con estados forzados (solo desarrollo: /dev/* da 404 en producción).
 *  ?r=<motivo>&s=bundle|premium|pro|needs|owned[&phone=1][&direct=1]   paywall (direct = variante de compra directa, E1)
 *  ?kept=free|premium|exPro[&s=…]                                      «Guardamos tus cosas»
 *  ?nudge=<motivo>                                                      recordatorio
 *  ?pay=resume|resumePro|pastDue                                        aviso de pago del editor (motor de conversión)
 *  ?page=pro&s=out|bundle|premium|pro|owned[&from=<motivo>&plan=premium|pro&msg=premDone|proDone|failed|slow]  /pro
 */
import React, { useEffect, useState } from "react";
import { SaleWindow, type SalePreview } from "@/components/sales/SaleWindow";
import { KeptNotice } from "@/components/sales/KeptNotice";
import { RecoveryNudge } from "@/components/sales/RecoveryNudge";
import { PaymentNotice } from "@/components/sales/ConversionHost";
import { ProPricing, type ProPagePreview } from "@/components/pro/ProPricing";
import type { SaleReason } from "@/components/sales/salesCopy";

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

export default function VentasPreview() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); }, []);
  if (!q) return null;
  if (q.get("page") === "pro") {
    const plan = q.get("plan");
    return <ProPricing preview={{ ...(PAGE[q.get("s") ?? "out"] ?? PAGE.out), from: q.get("from") ?? undefined,
      plan: plan === "pro" || plan === "premium" ? plan : undefined, msg: (q.get("msg") ?? "") as ProPagePreview["msg"] }} />;
  }
  const phone = q.get("phone") === "1";
  const st = { open: true, ...STATES[q.get("s") ?? "bundle"], phone, nums: { haveImages: 3, haveStickers: 3 }, direct: q.get("direct") === "1" };
  const kept = q.get("kept");
  const nudge = q.get("nudge");
  const pay = q.get("pay");
  const until = new Date(Date.now() + 3 * 86400000).toISOString();
  const noop = () => {};
  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--ml-bg)" }}>
      {pay ? <PaymentNotice preview={{ phone }} onClose={noop}
        notice={pay === "pastDue" ? { kind: "pastDue" } : { kind: "resume", pend: { at: Date.now() - 600_000, plan: pay === "resumePro" ? "pro" : "premium", from: "cardFx" } }} />
        : kept ? <KeptNotice kind={kept as "free"} preview={st} onClose={noop}
          row={{ images: [{}, {}, {}, {}] as never, stickers: [{}, {}] as never, music: { url: "x" } as never, until } as never} />
        : nudge ? <RecoveryNudge reason={nudge} preview={{ phone }} onClose={noop} />
        : <SaleWindow reason={(q.get("r") ?? "premium") as SaleReason} preview={st} onClose={noop} ask={q.get("ask") ?? undefined} />}
    </div>
  );
}
