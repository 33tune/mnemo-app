"use client";
/**
 * Motor de conversión en el editor (2026-12-21; recortado el mismo día). Montado una vez en CanvasBoard. Solo resuelve
 * problemas de pago reales, con el aviso chico de la esquina (el de RecoveryNudge: no bloquea, se va solo):
 *  - «Tu pago quedó sin terminar» → «Retomar» abre el mismo checkout (un toque). Una vez por checkout pendiente.
 *  - «No pudimos cobrar tu Pro» (past_due / unpaid) → «Arreglar» lleva a /pro para actualizar la tarjeta. Cada 3 días.
 * Uno por carga como mucho, nunca con otro diálogo abierto. Se mide con paywall_nudge (from: checkout | past_due).
 * Sin encuestas ni modales: un aviso chico que se puede ignorar.
 */
import React, { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";
import { creemCheckout } from "@/lib/creemBuy";
import { PRO_BADGE } from "@/lib/proCore";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { afterNotice, checkoutError, decideNotice, pastDue, trialFrom, type Notice, type SubLite, type TrialInfo } from "@/lib/conversion/core";
import { loadConv, saveConv } from "@/lib/conversion/store";
import { CloseGlyph } from "./SaleWindow";

/** Mis suscripciones (Creem y Paddle, mis propias filas: RLS) y desde cuándo tengo Pro. */
export async function loadMySubs(uid: string): Promise<{ subs: SubLite[]; since: string | null }> {
  const sb = createClient();
  const none = Promise.resolve({ data: [] as unknown[] });
  const [m, c, p] = await Promise.all([
    sb.from("pro_members").select("since").eq("user_id", uid).maybeSingle(),
    CREEM_ON ? sb.from(CREEM_LIVE ? "creem_subscriptions" : "creem_test_subscriptions").select("status, trial, period_start, period_end, paid_until") : none,
    sb.from("paddle_subscriptions").select("status, period_end, cancel_at"),
  ]);
  const subs: SubLite[] = [
    ...((c.data as { status: string; trial: boolean; period_start: string | null; period_end: string | null; paid_until: string | null }[] | null) ?? [])
      .map(r => ({ provider: "creem" as const, status: r.status, trial: r.trial, period_start: r.period_start, period_end: r.paid_until ?? r.period_end })),
    ...((p.data as { status: string; period_end: string | null; cancel_at: string | null }[] | null) ?? [])
      .map(r => ({ provider: "paddle" as const, status: r.status, period_end: r.period_end, cancel_at: r.cancel_at })),
  ];
  return { subs, since: (m.data as { since?: string | null } | null)?.since ?? null };
}

/** La prueba de Pro de esta cuenta, si está en una (para que /pro diga hasta cuándo y qué se cobra después). */
export async function loadMyTrial(uid: string): Promise<TrialInfo | null> {
  const { subs, since } = await loadMySubs(uid);
  return trialFrom(subs, since, Date.now());
}

export function ConversionHost({ uid, ready, busy, onShown }: {
  uid: string | null;
  /** Editor cargado, con la card propia. */
  ready: boolean;
  /** Hay otro diálogo o aviso abierto. */
  busy: boolean;
  /** Salió un aviso (el recordatorio de paywalls no se suma en esta carga). */
  onShown: () => void;
}) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const tried = useRef(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    if (!ready || !uid || busy || tried.current) return;
    const t = window.setTimeout(() => {
      if (tried.current || busyRef.current) return;
      tried.current = true;
      void (async () => {
        const now = Date.now();
        const mem = loadConv(uid);
        const pro = !!myProNow()?.tier;
        // Solo quien tiene Pro puede tener un cobro de Pro pendiente de arreglar: los demás no consultan nada.
        const due = pro ? pastDue((await loadMySubs(uid).catch(() => ({ subs: [] }))).subs) : false;
        const n = decideNotice({ now, mem, premium: myPremiumNow(), pro, pastDue: due });
        if (!n || busyRef.current) return;
        saveConv(uid, afterNotice(mem, n, now));
        onShown();
        setNotice(n);
      })();
    }, 2500);
    return () => window.clearTimeout(t);
  }, [ready, uid, busy, onShown]);

  if (!notice) return null;
  return <PaymentNotice notice={notice} onClose={() => setNotice(null)} />;
}

/** El aviso de la esquina: retomar un pago pendiente o arreglar un cobro que no pasó. */
export function PaymentNotice({ notice, onClose, preview }: { notice: Notice; onClose: () => void; preview?: { phone?: boolean } }) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const acted = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const from = notice.kind === "pastDue" ? "past_due" : "checkout";
  const plan = notice.kind === "resume" && notice.pend.plan === "pro" ? "pro" : "premium";

  useEffect(() => {
    if (preview) return;
    track("paywall_nudge", { from, action: "show", plan });
    const timer = window.setTimeout(() => { if (!acted.current) closeRef.current(); }, 20_000);
    return () => window.clearTimeout(timer);
  }, [preview, from, plan]);

  const go = async () => {
    acted.current = true;
    if (preview) return;
    track("paywall_nudge", { from, action: "open", plan });
    if (notice.kind === "pastDue") { window.location.href = "/pro?from=past_due"; return; }
    setBusy(true); setErr(null);
    const r = await creemCheckout(plan, "resume");
    if (r.ok) return;
    setBusy(false);
    const e = checkoutError((r as { error: string }).error, lang);
    if (e.fix === "login") { window.location.href = `/login?mode=login&next=${encodeURIComponent(window.location.pathname)}`; return; }
    setErr(e.text);
  };
  const dismiss = () => { acted.current = true; if (!preview) track("paywall_nudge", { from, action: "dismiss", plan }); onClose(); };

  const [title, line] = notice.kind === "pastDue"
    ? (es ? ["No pudimos cobrar tu Pro", "Actualiza tu tarjeta para no perderlo."] : ["We couldn't charge your Pro", "Update your card to keep it."])
    : plan === "pro"
      ? (es ? ["Tu pago de Pro quedó sin terminar", "Puedes retomarlo donde lo dejaste."] : ["Your Pro payment didn't finish", "You can pick it up where you left off."])
      : (es ? ["Tu pago de Premium quedó sin terminar", "Puedes retomarlo donde lo dejaste."] : ["Your Premium payment didn't finish", "You can pick it up where you left off."]);

  return (
    <aside className="ml-nudge" data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} role="status" lang={lang}>
      <span className="ml-nudge__icon" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {plan === "pro" || notice.kind === "pastDue" ? <img src={PRO_BADGE} alt="" width={30} height={30} /> : <PremiumBadge size={30} title={null} />}
      </span>
      <span className="ml-nudge__txt"><b>{title}</b><span>{err ?? line}</span></span>
      <button type="button" className="ml-nudge__go" onClick={() => { void go(); }} disabled={busy}>
        {busy ? (es ? "Abriendo…" : "Opening…") : notice.kind === "pastDue" ? (es ? "Arreglar" : "Fix it") : (es ? "Retomar" : "Resume")}
      </button>
      <button type="button" className="ml-nudge__x" onClick={dismiss} aria-label={es ? "Cerrar" : "Close"}><CloseGlyph /></button>
    </aside>
  );
}
