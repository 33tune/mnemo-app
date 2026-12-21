"use client";
/**
 * Motor de conversión en el editor (2026-12-21). Montado una vez en CanvasBoard, junto a los otros diálogos. En cada
 * carga, cuando el editor está tranquilo (ningún otro diálogo abierto), decide UN momento como mucho (conversion/core ›
 * decideMoment) y lo muestra:
 *  - <RenewalNotice>: la prueba de Pro termina en 7 / 3 días. Qué se cobra, cuándo, y cómo cancelar sin cobro.
 *  - <CheckoutReturn>: volvió de un checkout sin pagar. «¿Qué pasó?» de un toque; si fue la tarjeta, cómo probar de nuevo.
 *  - <TrialChecklist>: «Tu mes Pro» durante la prueba: lo que ya puede usar y lo que le falta probar, con atajos.
 *  - Momento de logro: alguien le dio favorito o like y todavía no es Premium → el paywall «love» (con su card).
 * Mide con renewal_notice, checkout_feedback y trial_step (lista de public.track, migración 20261221120000).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myPremiumNow, myProNow } from "@/lib/pro";
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";
import { creemCheckout } from "@/lib/creemBuy";
import { autoPaywallAllowed } from "@/lib/paywallMemory";
import { OPEN_POST_DESIGNER } from "@/lib/postDesign";
import { wallAuthors } from "@/lib/wallAuthors";
import type { ProPlayer } from "@/types";
import {
  STEP_KEYS, achieveCheckDue, afterShown, decideMoment, stepsDone, stepsOf, trialFrom,
  type Moment, type StepKey, type Steps, type SubLite, type TrialInfo,
} from "@/lib/conversion/core";
import { loadConv, saveConv } from "@/lib/conversion/store";
import { HandCheck, Sparkle } from "./Fox";
import { Marked, PlanStamp, SaleShell, SaleWindow, salePrices } from "./SaleWindow";

/** La prueba de Pro de esta cuenta, si está en una (lee sus propias filas: RLS). */
export async function loadMyTrial(uid: string): Promise<TrialInfo | null> {
  const sb = createClient();
  const none = Promise.resolve({ data: [] as unknown[] });
  const [m, c, p] = await Promise.all([
    sb.from("pro_members").select("since").eq("user_id", uid).maybeSingle(),
    CREEM_ON ? sb.from(CREEM_LIVE ? "creem_subscriptions" : "creem_test_subscriptions").select("status, trial, period_start, period_end, paid_until") : none,
    sb.from("paddle_subscriptions").select("status, period_end, cancel_at"),
  ]);
  const since = (m.data as { since?: string | null } | null)?.since ?? null;
  const subs: SubLite[] = [
    ...((c.data as { status: string; trial: boolean; period_start: string | null; period_end: string | null; paid_until: string | null }[] | null) ?? [])
      .map(r => ({ provider: "creem" as const, status: r.status, trial: r.trial, period_start: r.period_start, period_end: r.paid_until ?? r.period_end })),
    ...((p.data as { status: string; period_end: string | null; cancel_at: string | null }[] | null) ?? [])
      .map(r => ({ provider: "paddle" as const, status: r.status, period_end: r.period_end, cancel_at: r.cancel_at })),
  ];
  return trialFrom(subs, since, Date.now());
}

async function loadSteps(uid: string, player: ProPlayer | undefined): Promise<Steps> {
  const { count } = await createClient().from("room_presets").select("id", { count: "exact", head: true }).eq("user_id", uid)
    .then(r => r, () => ({ count: 0 }));
  return stepsOf({ player, prefs: myProNow()?.prefs, presets: count ?? 0 });
}

/** El primer favorito o like recibido (para el momento de logro): el @ de quien fue. */
async function loadLove(): Promise<{ kind: "favorite" | "like"; handle: string } | null> {
  const sb = createClient();
  const { data, error } = await sb.rpc("my_activity", { p_before: null, p_limit: 15 });
  if (error || !Array.isArray(data)) return null;
  const row = (data as { kind: string; actor: string }[]).find(r => r.kind === "favorite" || r.kind === "like");
  if (!row) return null;
  const who = await wallAuthors(sb, [row.actor]).catch(() => new Map());
  const handle = (who.get(row.actor) as { handle?: string } | undefined)?.handle ?? "";
  return { kind: row.kind as "favorite" | "like", handle };
}

const fmtDay = (t: number, lang: "es" | "en") => new Date(t).toLocaleDateString(lang, { day: "numeric", month: "long" });

export function ConversionHost({ uid, ready, busy, autoShown, player, onOpenWidgets, onOpenRooms }: {
  uid: string | null;
  /** Editor cargado, card propia, sin modo visitante. */
  ready: boolean;
  /** Hay otro diálogo abierto o por abrirse. */
  busy: boolean;
  /** Ya salió un paywall automático en esta carga. */
  autoShown: () => boolean;
  player?: ProPlayer;
  onOpenWidgets: () => void;
  onOpenRooms: () => void;
}) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const [extra, setExtra] = useState<{ steps?: Steps; love?: { kind: "favorite" | "like"; handle: string } }>({});
  const tried = useRef(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const playerRef = useRef(player);
  playerRef.current = player;

  useEffect(() => {
    if (!ready || !uid || busy || tried.current) return;
    const t = window.setTimeout(() => {
      if (tried.current || busyRef.current) return;
      tried.current = true;
      void (async () => {
        const now = Date.now();
        let mem = loadConv(uid);
        const pro = !!myProNow()?.tier;
        const premium = myPremiumNow();
        const trial = pro ? await loadMyTrial(uid).catch(() => null) : null;
        const steps = trial ? await loadSteps(uid, playerRef.current).catch(() => null) : null;
        let love: { kind: "favorite" | "like"; handle: string } | null = null;
        if (achieveCheckDue(mem, premium, pro, now) && autoPaywallAllowed() && !autoShown()) {
          love = await loadLove().catch(() => null);
          mem = { ...mem, achAt: now };
          saveConv(uid, mem);
        }
        let m = decideMoment({ now, mem, trial, steps, premium, pro, gotLove: !!love });
        // Lo que no es aviso de la prueba no se suma a un paywall automático que ya salió en esta carga.
        if (m && m.kind !== "renewal" && m.kind !== "trial" && autoShown()) m = null;
        if (!m || busyRef.current) return;
        saveConv(uid, afterShown(mem, m, now));
        setExtra({ steps: steps ?? undefined, love: love ?? undefined });
        setMoment(m);
      })();
    }, 2500);
    return () => window.clearTimeout(t);
  }, [ready, uid, busy, autoShown]);

  const close = useCallback(() => setMoment(null), []);
  if (!moment) return null;
  if (moment.kind === "renewal") return <RenewalNotice trial={moment.trial} stage={moment.stage} steps={extra.steps} onClose={close} />;
  if (moment.kind === "ret") return <CheckoutReturn plan={moment.plan} from={moment.from} onClose={close} />;
  if (moment.kind === "trial" && extra.steps) return <TrialChecklist trial={moment.trial} steps={extra.steps} onClose={close} onOpenWidgets={onOpenWidgets} onOpenRooms={onOpenRooms} />;
  if (moment.kind === "achieve" && extra.love) return <LoveWindow love={extra.love} onClose={close} />;
  return null;
}

/** Momento de logro: el paywall «love» con quién fue arriba. */
function LoveWindow({ love, onClose }: { love: { kind: "favorite" | "like"; handle: string }; onClose: () => void }) {
  const es = useLang() === "es";
  const h = love.handle ? `@${love.handle}` : null;
  const ask = love.kind === "favorite"
    ? (h ? (es ? `${h} agregó tu card a favoritos` : `${h} added your card to favorites`) : (es ? "Alguien agregó tu card a favoritos" : "Someone added your card to favorites"))
    : (h ? (es ? `A ${h} le gustó tu post` : `${h} liked your post`) : (es ? "A alguien le gustó tu post" : "Someone liked your post"));
  return <SaleWindow reason="love" ask={ask} onClose={onClose} />;
}

/* ── Aviso de renovación ─────────────────────────────────────────────────────────────────────── */

const STEP_TXT: Record<StepKey, { es: [string, string]; en: [string, string] }> = {
  pro: { es: ["Pro activado", "Más lugar y tus posts más arriba"], en: ["Pro is on", "More room and your posts higher up"] },
  music: { es: ["Pon tu canción", "Reproductor en tu sala"], en: ["Add your song", "A player in your room"] },
  pet: { es: ["Suelta una mascota", "Pasea por tu sala"], en: ["Let a pet loose", "It roams your room"] },
  box: { es: ["Dale una caja a tus posts", "Que se vean distintos en el Feed"], en: ["Give your posts a box", "Stand out in the Feed"] },
  room: { es: ["Guarda tu sala", "En Mis salas, para volver a ponerla"], en: ["Save your room", "In My rooms, to put it back later"] },
};
const USED: Record<StepKey, [string, string]> = {
  pro: ["más lugar", "more room"], music: ["tu música", "your music"], pet: ["una mascota", "a pet"],
  box: ["cajas en tus posts", "post boxes"], room: ["Mis salas", "My rooms"],
};
const stepName = (k: StepKey, es: boolean) => USED[k][es ? 0 : 1];

export function RenewalNotice({ trial, stage, steps, onClose, preview }: {
  trial: TrialInfo; stage: "d7" | "d3"; steps?: Steps; onClose: () => void; preview?: { phone?: boolean };
}) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const p = salePrices(lang);
  const day = fmtDay(trial.endsAt, lang);
  const used = steps ? STEP_KEYS.filter(k => k !== "pro" && steps[k]) : [];
  const done = useRef(false);
  useEffect(() => {
    if (!preview) track("renewal_notice", { stage, action: "show", days: trial.daysLeft, used: used.length, provider: trial.provider });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const act = (action: "keep" | "manage" | "close") => {
    if (!done.current && !preview) { done.current = true; track("renewal_notice", { stage, action, days: trial.daysLeft }); }
    if (action === "manage" && !preview) { window.location.href = "/pro?from=renewal"; return; }
    onClose();
  };
  const title = stage === "d7"
    ? (es ? `Tu prueba de Pro termina *en ${trial.daysLeft} días*` : `Your Pro trial ends *in ${trial.daysLeft} days*`)
    : (es ? `Tu prueba de Pro termina *el ${day}*` : `Your Pro trial ends *on ${day}*`);
  const usedLine = used.length
    ? (es ? `Este mes usaste: ${used.map(k => stepName(k, true)).join(", ")}.` : `This month you used: ${used.map(k => stepName(k, false)).join(", ")}.`)
    : null;
  return (
    <SaleShell onClose={() => act("close")} labelId="ml-ren-title" phone={phone} fox="alert" plan="pro">
      <PlanStamp plan="pro" />
      <h2 id="ml-ren-title" className="sh-title"><Marked text={title} /></h2>
      <p className="sh-sub">
        {es ? `El ${day} se cobran ${p.pro} USD + impuestos y sigues con Pro, un mes a la vez. Si no lo quieres, cancélalo antes: no se te cobra nada y Premium queda para siempre.`
          : `On ${day} you'll be charged $${p.pro} + tax and keep Pro, one month at a time. If you don't want it, cancel before then: you won't be charged and Premium stays forever.`}
      </p>
      {usedLine && <p className="sh-note sh-ren__used">{usedLine}</p>}
      <button type="button" className="sh-btn sh-btn--pro" data-sale-go="" onClick={() => act("keep")}>
        <Sparkle className="sh-btn__spark" /><span>{es ? "Seguir con Pro" : "Keep Pro"}</span>
      </button>
      <button type="button" className="sh-later" onClick={() => act("manage")}>{es ? "ver mi plan o cancelar" : "see my plan or cancel"}</button>
    </SaleShell>
  );
}

/* ── Volvió de un checkout sin pagar ─────────────────────────────────────────────────────────── */

type Why = "card" | "price" | "unclear" | "later" | "looking";
const WHY: { k: Why; es: string; en: string }[] = [
  { k: "card", es: "Mi tarjeta no pasó", en: "My card didn't go through" },
  { k: "price", es: "Es mucho para mí ahora", en: "It's too much for me right now" },
  { k: "unclear", es: "No me quedó claro qué incluye", en: "I wasn't sure what's included" },
  { k: "later", es: "Lo hago después", en: "I'll do it later" },
  { k: "looking", es: "Solo estaba mirando", en: "I was just looking" },
];

export function CheckoutReturn({ plan, from, onClose, preview }: { plan: string; from: string; onClose: () => void; preview?: { phone?: boolean } }) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const [why, setWhy] = useState<Why | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const isPro = plan === "pro";
  const pick = (k: Why) => {
    setWhy(k);
    if (!preview) track("checkout_feedback", { plan, from, why: k });
    if (k === "looking" || k === "price") window.setTimeout(onClose, 1600);
  };
  const retry = async () => {
    if (preview) return;
    if (!CREEM_ON) { window.location.href = `/pro?from=retry&plan=${isPro ? "pro" : "premium"}`; return; }
    setBusy(true); setFailed(false);
    track("checkout_feedback", { plan, from, why: why ?? "none", action: "retry" });
    const r = await creemCheckout(isPro ? "pro" : "premium", "retry");
    if (!r.ok) { setBusy(false); setFailed(true); }
  };
  const close = () => { if (!why && !preview) track("checkout_feedback", { plan, from, why: "skip" }); onClose(); };
  return (
    <SaleShell onClose={close} labelId="ml-ret-title" phone={phone} fox={why === "card" ? "dizzy" : "peek"} plan={isPro ? "pro" : "premium"}>
      <h2 id="ml-ret-title" className="sh-title"><Marked text={es ? "¿Qué pasó con el *pago*?" : "What happened with the *payment*?"} /></h2>
      {!why ? (
        <>
          <p className="sh-sub">{es ? "Viste el pago y no se completó. Un toque nos ayuda a arreglarlo." : "You opened the checkout and it didn't finish. One tap helps us fix it."}</p>
          <div className="sh-why" role="group" aria-label={es ? "Motivo" : "Reason"}>
            {WHY.map(w => <button key={w.k} type="button" className="sh-chip" onClick={() => pick(w.k)}>{es ? w.es : w.en}</button>)}
          </div>
        </>
      ) : (
        <>
          <p className="sh-sub">
            {why === "card" ? (es ? "Pasa seguido: revisa que tu tarjeta tenga habilitadas las compras internacionales y en línea, o prueba con otra. El pago es en dólares." : "It happens a lot: check that your card allows international and online purchases, or try another one. The charge is in US dollars.")
              : why === "unclear" ? (es ? "En Planes está todo: qué trae cada plan, qué se cobra y cuándo." : "The Plans page has it all: what each plan includes, what's charged and when.")
              : why === "later" ? (es ? "¡Dale! Queda todo como lo dejaste." : "Sure! Everything stays as you left it.")
              : (es ? "¡Gracias por contarnos!" : "Thanks for telling us!")}
          </p>
          {why === "card" || why === "later" ? (
            <button type="button" className={`sh-btn sh-btn--${isPro ? "pro" : "premium"}`} data-sale-go="" onClick={() => { void retry(); }} disabled={busy}>
              {!busy && <Sparkle className="sh-btn__spark" />}<span>{busy ? (es ? "Abriendo el pago…" : "Opening checkout…") : (es ? "Probar de nuevo" : "Try again")}</span>
            </button>
          ) : why === "unclear" ? (
            <a className={`sh-btn sh-btn--${isPro ? "pro" : "premium"}`} href={`/pro?from=${encodeURIComponent(from || "retry")}&plan=${isPro ? "pro" : "premium"}`}>
              <Sparkle className="sh-btn__spark" /><span>{es ? "Ver los planes" : "See the plans"}</span>
            </a>
          ) : null}
          {failed && <p className="sh-err" role="alert">{es ? "No se pudo abrir el pago. Prueba en un rato." : "Couldn't open the checkout. Try again in a bit."}</p>}
        </>
      )}
      <button type="button" className="sh-later" onClick={close}>{es ? "cerrar" : "close"}</button>
    </SaleShell>
  );
}

/* ── Tu mes Pro ──────────────────────────────────────────────────────────────────────────────── */

export function TrialChecklist({ trial, steps, onClose, onOpenWidgets, onOpenRooms, preview }: {
  trial: TrialInfo; steps: Steps; onClose: () => void; onOpenWidgets: () => void; onOpenRooms: () => void; preview?: { phone?: boolean };
}) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const n = stepsDone(steps);
  useEffect(() => {
    if (!preview) track("trial_step", { action: "show", done: n, days: trial.daysLeft });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (k: StepKey) => {
    if (!preview) track("trial_step", { action: "go", step: k, done: n });
    onClose();
    if (preview) return;
    if (k === "music" || k === "pet") onOpenWidgets();
    else if (k === "box") window.setTimeout(() => window.dispatchEvent(new Event(OPEN_POST_DESIGNER)), 0);
    else if (k === "room") onOpenRooms();
  };
  const close = () => { if (!preview) track("trial_step", { action: "close", done: n }); onClose(); };
  return (
    <SaleShell onClose={close} labelId="ml-trial-title" phone={phone} fox="music" plan="pro">
      <PlanStamp plan="pro" />
      <h2 id="ml-trial-title" className="sh-title"><Marked text={es ? "Tu mes *Pro*" : "Your Pro *month*"} /></h2>
      <p className="sh-sub">
        {es ? `Te quedan ${trial.daysLeft} días de prueba. Probaste ${n} de ${STEP_KEYS.length}:` : `${trial.daysLeft} trial days left. You've tried ${n} of ${STEP_KEYS.length}:`}
      </p>
      <ul className="sh-steps">
        {STEP_KEYS.map(k => {
          const t = es ? STEP_TXT[k].es : STEP_TXT[k].en;
          return (
            <li key={k} data-done={steps[k] ? "" : undefined}>
              <span className="sh-steps__mark" aria-hidden>{steps[k] ? <HandCheck className="sh-list__check" /> : <span className="sh-steps__dot" />}</span>
              <span className="sh-steps__t"><b>{t[0]}</b><small>{t[1]}</small></span>
              {!steps[k] && <button type="button" className="sh-steps__go" onClick={() => go(k)}>{es ? "Probar" : "Try"}</button>}
            </li>
          );
        })}
      </ul>
      <button type="button" className="sh-later" onClick={close}>{es ? "después" : "later"}</button>
    </SaleShell>
  );
}
