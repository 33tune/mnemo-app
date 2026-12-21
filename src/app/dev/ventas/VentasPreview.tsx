"use client";
/**
 * Vista previa de las pantallas de venta con estados forzados (solo desarrollo: /dev/* da 404 en producción).
 *
 * PROPUESTAS (2026-12-21, para aprobar antes de tocar la app):
 *  ?p=landing                                   landing: hero actual + Top 10 de Explorar + planes compactos
 *  ?p=paywall[&r=<motivo>&s=bundle|premium|pro] paywall con doble salida (pago directo + «Ver detalles»)
 *  ?p=share                                     aviso al tocar «Copiar link para tu bio» (cuenta gratis)
 *  ?p=pro[&from=<motivo>&plan=premium|pro]      /pro con vitrina, planes propuestos y tabla
 *  (sin parámetros = índice de las propuestas; &phone=1 = celular donde aplica)
 *
 * PANTALLAS ACTUALES (v4):
 *  ?r=<motivo>&s=bundle|premium|pro|needs|owned[&phone=1]   paywall
 *  ?kept=free|premium|exPro[&s=…]                            «Guardamos tus cosas»
 *  ?nudge=<motivo>                                            recordatorio
 *  ?page=pro&s=out|bundle|premium|pro|owned[&from=<motivo>&plan=premium|pro&msg=premDone|proDone|failed|slow]  /pro
 */
import React, { useEffect, useState } from "react";
import { SaleWindow, type SalePreview } from "@/components/sales/SaleWindow";
import { KeptNotice } from "@/components/sales/KeptNotice";
import { RecoveryNudge } from "@/components/sales/RecoveryNudge";
import { ProPricing, type ProPagePreview } from "@/components/pro/ProPricing";
import type { SaleReason } from "@/components/sales/salesCopy";
import { LandingProto } from "./proto/LandingProto";
import { PaywallProto } from "./proto/PaywallProto";
import { ShareProto } from "./proto/ShareProto";
import { ProProto } from "./proto/ProProto";
import "./proto/proto.css";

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

const PROTOS: [string, string, string][] = [
  ["landing", "1 · Landing", "Hero actual, Top 10 de cards de Explorar y planes compactos."],
  ["paywall", "2 · Paywall", "Pago directo con la aclaración honesta y «Ver detalles» a /pro."],
  ["share", "2b · Compartir", "Aviso chico al tocar «Copiar link para tu bio»."],
  ["pro", "3 · /pro", "Vitrina para probar, planes propuestos y la tabla."],
];

function ProtoBar({ cur }: { cur: string }) {
  return (
    <nav className="px-bar" aria-label="Propuestas" data-no-i18n="">
      <span className="px-bar__k">Prototipo</span>
      {PROTOS.map(([id, label]) => <a key={id} href={`/dev/ventas?p=${id}`} aria-current={cur === id ? "page" : undefined}>{label}</a>)}
    </nav>
  );
}

function ProtoIndex() {
  return (
    <main className="px-index" data-no-i18n="">
      <h1>Propuestas de conversión</h1>
      <p>Prototipos para revisar. No cambian la app real.</p>
      <ul>{PROTOS.map(([id, label, txt]) => <li key={id}><a href={`/dev/ventas?p=${id}`}><b>{label}</b><span>{txt}</span></a></li>)}</ul>
      <p className="px-index__old">Pantallas actuales: <a href="/dev/ventas?r=cardFx">paywall v4</a> · <a href="/dev/ventas?page=pro&s=bundle">/pro v4</a></p>
    </main>
  );
}

export default function VentasPreview() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => { setQ(new URLSearchParams(window.location.search)); }, []);
  if (!q) return null;
  const phone = q.get("phone") === "1";
  const p = q.get("p");
  const legacy = q.has("r") || q.has("kept") || q.has("nudge") || q.has("page");
  if (p || !legacy) {
    const view = p === "landing" ? <LandingProto />
      : p === "paywall" ? <PaywallProto initialReason={q.get("r") ?? undefined} initialState={q.get("s") ?? undefined} phone={phone} />
      : p === "share" ? <ShareProto />
      : p === "pro" ? <ProProto from={q.get("from") ?? undefined} plan={q.get("plan") ?? undefined} />
      : <ProtoIndex />;
    return <>{view}<ProtoBar cur={p ?? ""} /></>;
  }
  if (q.get("page") === "pro") {
    const plan = q.get("plan");
    return <ProPricing preview={{ ...(PAGE[q.get("s") ?? "out"] ?? PAGE.out), from: q.get("from") ?? undefined,
      plan: plan === "pro" || plan === "premium" ? plan : undefined, msg: (q.get("msg") ?? "") as ProPagePreview["msg"] }} />;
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
