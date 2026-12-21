"use client";
/**
 * Vista previa de las pantallas de venta con estados forzados (solo desarrollo: /dev/* da 404 en producción).
 *  ?r=<motivo>&s=bundle|premium|pro|needs|owned[&phone=1]   paywall
 *  ?kept=free|premium|exPro[&s=…]                            «Guardamos tus cosas»
 *  ?nudge=<motivo>                                            recordatorio
 *  ?page=pro&s=out|bundle|premium|pro|owned[&from=<motivo>&plan=premium|pro&msg=premDone|proDone|failed|slow]  /pro
 *  Motor de conversión (2026-12-21): &direct=1 (compra directa), &card=1 (card de ejemplo para «así se vería tu card»),
 *  ?conv=renewal7|renewal3|ret|trial (avisos del editor), ?cancel=trial|paid (hoja antes de cancelar).
 */
import React, { useEffect, useState } from "react";
import { SaleWindow, type SalePreview } from "@/components/sales/SaleWindow";
import { KeptNotice } from "@/components/sales/KeptNotice";
import { RecoveryNudge } from "@/components/sales/RecoveryNudge";
import { ProPricing, type ProPagePreview } from "@/components/pro/ProPricing";
import type { SaleReason } from "@/components/sales/salesCopy";
import { CheckoutReturn, RenewalNotice, TrialChecklist } from "@/components/sales/ConversionHost";
import { CancelSheet } from "@/components/sales/CancelSheet";
import { stepsOf } from "@/lib/conversion/core";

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
  const st = { open: true, ...STATES[q.get("s") ?? "bundle"], phone, nums: { haveImages: 3, haveStickers: 3 }, direct: q.get("direct") === "1", card: q.get("card") === "1" };
  const conv = q.get("conv");
  const cancel = q.get("cancel");
  const days = conv === "renewal3" ? 3 : conv === "renewal7" ? 7 : 19;
  const trial = { provider: "creem" as const, endsAt: Date.now() + days * 86400000, daysLeft: days, canceled: false };
  const steps = stepsOf({ player: { on: true }, prefs: { roomPets: [] }, presets: 0 });
  const noop = () => {};
  if (cancel) {
    return (
      <main className="ml-pro4" style={{ minHeight: "100vh", padding: 24 }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <CancelSheet lang="es" trial={cancel === "trial" ? trial : null} renewsOn={cancel === "trial" ? null : "15 de febrero de 2027"} keepsPremium onKeep={noop} onManage={noop} />
        </div>
      </main>
    );
  }
  if (conv) {
    return (
      <div style={{ position: "fixed", inset: 0, background: "var(--ml-bg)" }}>
        {conv === "ret" ? <CheckoutReturn plan="premium" from="cardFx" preview={{ phone }} onClose={noop} />
          : conv === "trial" ? <TrialChecklist trial={trial} steps={steps} preview={{ phone }} onClose={noop} onOpenWidgets={noop} onOpenRooms={noop} />
          : <RenewalNotice trial={trial} stage={conv === "renewal3" ? "d3" : "d7"} steps={steps} preview={{ phone }} onClose={noop} />}
      </div>
    );
  }
  const kept = q.get("kept");
  const nudge = q.get("nudge");
  const until = new Date(Date.now() + 3 * 86400000).toISOString();
  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--ml-bg)" }}>
      {st.card && (
        <div data-profile-card="" style={{ position: "absolute", left: 30, top: 30, width: 300, height: 470, borderRadius: 18, overflow: "hidden",
          background: "linear-gradient(160deg,#2b1d4a,#ff4f9a)", color: "#fff", font: "700 28px system-ui", display: "grid", placeItems: "center" }}>
          <div style={{ textAlign: "center" }}><div style={{ width: 120, height: 120, borderRadius: "50%", background: "#cdee3e", margin: "0 auto 16px" }} />@mi_card</div>
        </div>
      )}
      {kept ? <KeptNotice kind={kept as "free"} preview={st} onClose={() => {}}
        row={{ images: [{}, {}, {}, {}] as never, stickers: [{}, {}] as never, music: { url: "x" } as never, until } as never} />
        : nudge ? <RecoveryNudge reason={nudge} preview={{ phone }} onClose={() => {}} />
        : <SaleWindow reason={(q.get("r") ?? "premium") as SaleReason} preview={st} onClose={() => {}} ask={q.get("ask") ?? undefined} />}
    </div>
  );
}
