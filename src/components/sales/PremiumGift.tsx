"use client";
/**
 * Regalar Premium (Navidad, 2026-12-24), en la hoja de planes de siempre (SaleShell, sales.css) con rojo y pino:
 *  - XmasAd: el anuncio al entrar (una vez por día, hasta 3) → GiftForm.
 *  - GiftForm: la etiqueta del regalo ES el formulario (Para / De / mensaje). A un @ o por link. Paga en Creem.
 *  - GiftPaid: al volver de pagar (/pro?gift=ref): listo + link para compartir.
 *  - PremiumGiftOpen: quien lo recibe (aviso al entrar, o /regalo/<código>) lo abre: Premium de por vida.
 * Textos en los dos idiomas acá mismo (como el resto de las pantallas de venta).
 */
import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { loadMyPro, myPremiumNow } from "@/lib/pro";
import { usdLabel } from "@/lib/creemCore";
import { premiumUsd, premiumWasUsd } from "@/lib/payProvider";
import { GIFT_MSG_MAX, GIFT_ON, adDue, cleanGiftHandle, xmasOn, type AdMem } from "@/lib/premiumGift";
import { HandPrice, Marked, SaleShell } from "./SaleWindow";
import { HandCheck, Sparkle } from "./Fox";

const AD_KEY = "ml_xmas_2026";
const readAd = (): AdMem | null => { try { return JSON.parse(localStorage.getItem(AD_KEY) ?? "null") as AdMem | null; } catch { return { n: 9, at: 0 }; } };
const writeAd = (m: AdMem) => { try { localStorage.setItem(AD_KEY, JSON.stringify(m)); } catch { /* blocked */ } };
export const xmasAdDue = () => xmasOn() && adDue(readAd(), Date.now());

const price = (lang: Lang) => (lang === "es" ? `${usdLabel(premiumUsd(), lang)} USD` : `$${usdLabel(premiumUsd(), lang)}`);
const was = (lang: Lang) => { const n = premiumWasUsd(); return n == null ? undefined : lang === "es" ? usdLabel(n, lang) : `$${usdLabel(n, lang)}`; };
const giftLink = (code: string) => `${window.location.origin}/regalo/${code}`;

function txt(lang: Lang) {
  const es = lang === "es", p = price(lang);
  return {
    saleTitle: es ? `Descuento de Navidad: *Premium a ${usdLabel(premiumUsd(), lang)}*` : `Christmas sale: *Premium for ${p}*`,
    saleSub: es ? "Para ti o para regalar. Pagas una vez y es para siempre." : "For you or as a gift. Pay once, keep it forever.",
    myPerks: es ? ["Insignia al lado de tu @", "Efectos para tu card", "Stickers, imágenes y posts con estilo"] : ["Badge next to your @", "Effects for your card", "Stickers, images and styled posts"],
    adTitle: es ? "Esta Navidad, *regala Premium*" : "This Christmas, *gift Premium*",
    adSub: es ? "Para un amigo, tu crush o alguien que recién llega. Le queda para siempre." : "For a friend, your crush or someone who just joined. It's theirs forever.",
    perks: es ? ["Insignia al lado de su @", "Efectos para su card", "Stickers, imágenes y posts con estilo"] : ["Badge next to their @", "Effects for their card", "Stickers, images and styled posts"],
    pick: es ? "Elegir a quién" : "Choose who", later: es ? "Ahora no" : "Not now", forMe: es ? "Lo quiero para mí" : "I want it for me", giveIt: es ? "Regalárselo a alguien" : "Gift it to someone",
    once: es ? "una sola vez" : "one time", note: es ? "¡de por vida!" : "for life!",
    formTitle: es ? "Regalar *Premium*" : "Gift *Premium*",
    toAt: es ? "A una cuenta" : "To an account", toLink: es ? "Con un link" : "With a link",
    para: es ? "Para" : "To", de: es ? "De" : "From", anyone: es ? "quien abra el link" : "whoever opens the link",
    ph: es ? "nombre de usuario" : "username", msg: es ? "Escribe un mensaje (opcional)" : "Write a message (optional)",
    how: es ? "Lo ve al entrar a su myLand. Premium le queda para siempre." : "They see it when they open myLand. Premium is theirs forever.",
    howLink: es ? "Te damos un link para mandárselo por donde quieras. Lo usa una sola persona." : "You get a link to send anywhere. Only one person can use it.",
    pay: es ? `Pagar el regalo · ${p}` : `Pay for the gift · ${p}`, paying: es ? "Abriendo el pago…" : "Opening checkout…",
    fine: es ? "Pago único con Creem · + impuestos de tu país · 14 días de garantía" : "One payment with Creem · + your country's taxes · 14-day guarantee",
    err: {
      no_user: es ? "No existe una cuenta con ese @." : "There's no account with that @.",
      self: es ? "Ese @ es el tuyo." : "That @ is yours.",
      has_premium: es ? "Ya es Premium. Elige otra cuenta o regálalo con un link." : "They're already Premium. Pick another account or gift it with a link.",
      empty: es ? "Escribe el @ de la persona." : "Type the person's @.",
    } as Record<string, string>,
    failed: es ? "No se pudo abrir el pago. No se cobró nada: prueba de nuevo en un rato." : "Couldn't open the checkout. You weren't charged: try again in a bit.",
    waiting: es ? "Preparando tu regalo…" : "Wrapping your gift…",
    paidTitle: es ? "¡Tu regalo está *listo*!" : "Your gift is *ready*!",
    paidAt: (h: string) => (es ? `@${h} lo va a ver cuando entre a myLand. Si quieres avisarle ya, mándale este link:` : `@${h} will see it when they open myLand. Want to tell them now? Send this link:`),
    paidLink: es ? "Mándale este link a quien quieras. Funciona una sola vez." : "Send this link to anyone. It works once.",
    slow: es ? "El pago salió bien, pero el regalo puede tardar unos minutos. Lo vas a ver en «Tus regalos», en la página de planes." : "Your payment went through, but the gift can take a few minutes. You'll see it in «Your gifts» on the plans page.",
    copy: es ? "Copiar link" : "Copy link", copied: es ? "Copiado" : "Copied", ok: es ? "Listo" : "Done",
    secTitle: es ? "Regala *Premium* por Navidad" : "Gift *Premium* for Christmas", secTitleAll: es ? "Regala *Premium*" : "Gift *Premium*",
    secSub: es ? "Para otra persona, de por vida. Es un pago único: no se te suscribe a nada." : "For someone else, for life. It's one payment: you're not subscribed to anything.",
    give: es ? "Regalar ·" : "Gift it ·",
    mine: es ? "Tus regalos" : "Your gifts", used: es ? "abierto" : "opened", open: es ? "sin abrir" : "not opened", back: es ? "cancelado" : "canceled", byLink: es ? "Link" : "Link",
    gotTitle: (h: string) => (es ? `*${h}* te regaló Premium` : `*${h}* gifted you Premium`), someone: es ? "Alguien" : "Someone",
    gotSub: es ? "Insignia, efectos de card, stickers y posts con tu estilo. Para siempre." : "Badge, card effects, stickers and posts in your style. Forever.",
    opn: es ? "Abrir mi regalo" : "Open my gift", opening: es ? "Abriendo…" : "Opening…", keep: es ? "Después" : "Later",
    gotFine: es ? "No tienes que pagar nada." : "You don't pay anything.",
    doneTitle: es ? "¡Ya eres *Premium*!" : "You're *Premium*!",
    doneSub: es ? "Tu insignia ya está al lado de tu @. Prende un efecto y estrénalo." : "Your badge is already next to your @. Turn on an effect and show it off.", go: es ? "Ir a mi card" : "Go to my card",
    badTitle: es ? "Este link no sirve" : "This link doesn't work", badSub: es ? "El regalo no existe, se canceló o ya se usó." : "The gift doesn't exist, was canceled or was already used.",
    signup: es ? "Crear mi cuenta y abrirlo" : "Create my account and open it", login: es ? "Ya tengo cuenta" : "I have an account",
    redeem: {
      already_premium: es ? "Ya eres Premium. Si te llegó por link, pásaselo a otra persona." : "You're already Premium. If you got a link, pass it on to someone else.",
      not_yours: es ? "Este regalo es para otra cuenta. Entra con la cuenta que lo recibió." : "This gift is for another account. Log in with the one that received it.",
      own_gift: es ? "Este regalo lo compraste tú: mándale el link a otra persona." : "You bought this gift: send the link to someone else.",
      used: es ? "Este regalo ya se usó." : "This gift was already used.", bad_code: es ? "Este regalo ya no sirve." : "This gift no longer works.",
    } as Record<string, string>,
    redeemFail: es ? "No se pudo abrir. Prueba de nuevo en un rato." : "Couldn't open it. Try again in a bit.",
  };
}

/** La etiqueta de regalo: agujero, hilo y Para / De. */
function Tag({ children }: { children: React.ReactNode }) {
  return <div className="xg-tag"><span className="xg-tag__hole" aria-hidden />{children}</div>;
}
function CopyLink({ code, lang }: { code: string; lang: Lang }) {
  const t = txt(lang), [ok, setOk] = useState(false);
  const url = giftLink(code);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setOk(true); window.setTimeout(() => setOk(false), 2000); }
    catch { document.querySelector<HTMLInputElement>(`[data-gift="${code}"]`)?.select(); }
  };
  return (
    <div className="xg-link">
      <input readOnly value={url} data-gift={code} aria-label="Link" onFocus={e => e.currentTarget.select()} />
      <button type="button" onClick={() => { void copy(); }}>{ok ? t.copied : t.copy}</button>
    </div>
  );
}

export interface GiftPreview { phone?: boolean; me?: string; premium?: boolean }

/** El formulario (adentro de una SaleShell). */
function GiftFormBody({ from, preview }: { from: string; preview?: GiftPreview }) {
  const lang = useLang(), t = txt(lang);
  const [mode, setMode] = useState<"at" | "link">("at");
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState("");
  const [me, setMe] = useState<string | null>(preview?.me ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (preview) return;
    const sb = createClient();
    sessionUser(sb).then(async u => { if (!u) return; const { data } = await sb.from("profiles").select("handle").eq("user_id", u.id).maybeSingle(); setMe((data as { handle: string } | null)?.handle ?? null); }).catch(() => undefined);
  }, [preview]);
  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    const handle = mode === "at" ? cleanGiftHandle(to) : "";
    if (mode === "at" && !handle) { setErr(t.err.empty); setBad(true); return; }
    if (preview) return;
    setErr(""); setBad(false); setBusy(true);
    try {
      const r = await fetch("/api/creem/gift", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ to: handle, message: msg }) });
      const j = await r.json().catch(() => ({})) as { url?: string; error?: string };
      if (r.status === 401) { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro?regalar=1")}`; return; }
      if (!r.ok || !j.url) { setErr(t.err[j.error ?? ""] ?? t.failed); setBad(!!t.err[j.error ?? ""]); setBusy(false); return; }
      track("checkout_open", { plan: "gift", from, provider: "creem" });
      window.location.href = j.url;
    } catch { setErr(t.failed); setBusy(false); }
  };
  return (
    <form className="xg" onSubmit={e => { void pay(e); }} noValidate>
      <h2 className="sh-title" id="xg-h"><Marked text={t.formTitle} /></h2>
      <div className="xg-seg" role="group" aria-label={t.para}>
        {(["at", "link"] as const).map(m => <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setErr(""); setBad(false); }}>{m === "at" ? t.toAt : t.toLink}</button>)}
      </div>
      <Tag>
        <label className="xg-row"><span>{t.para}</span>
          {mode === "at"
            ? <span className="xg-at">@<input value={to} onChange={e => { setTo(e.target.value.replace(/^@/, "")); setErr(""); setBad(false); }} placeholder={t.ph} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" aria-invalid={bad || undefined} aria-describedby="xg-err" /></span>
            : <span className="xg-fix">{t.anyone}</span>}
        </label>
        <p className="xg-row"><span>{t.de}</span><span className="xg-fix">{me ? `@${me}` : "…"}</span></p>
        <textarea value={msg} onChange={e => setMsg(e.target.value)} maxLength={GIFT_MSG_MAX} rows={2} placeholder={t.msg} aria-label={t.msg} />
      </Tag>
      <p className="xg-err" id="xg-err" role="alert">{err}</p>
      <p className="xg-how">{mode === "at" ? t.how : t.howLink}</p>
      <button type="submit" className="sh-btn sh-btn--xmas" disabled={busy}>{busy ? t.paying : t.pay}</button>
      <p className="sh-fine">{t.fine}</p>
    </form>
  );
}

export function GiftForm({ from, onClose, preview }: { from: string; onClose: () => void; preview?: GiftPreview }) {
  const live = usePhoneLayout(), phone = preview?.phone ?? live;
  return <SaleShell onClose={onClose} labelId="xg-h" phone={phone} fox="navidad" plan="xmas"><GiftFormBody from={from} preview={preview} /></SaleShell>;
}

/** El anuncio de Navidad. */
export function XmasAd({ onClose, preview }: { onClose: () => void; preview?: GiftPreview }) {
  const lang = useLang(), t = txt(lang);
  const live = usePhoneLayout(), phone = preview?.phone ?? live;
  const [form, setForm] = useState(false);
  // Quien no es Premium ve el descuento para sí; quien ya lo es, solo regalar. Se espera a saberlo para no cambiar en pantalla.
  const [prem, setPrem] = useState<boolean | null>(preview ? !!preview.premium : null);
  useEffect(() => {
    if (preview) return;
    void loadMyPro().then(() => setPrem(myPremiumNow()), () => setPrem(myPremiumNow()));
    const m = readAd(); writeAd({ n: (m?.n ?? 0) + 1, at: Date.now() });
    track("paywall_open", { plan: "gift", from: "xmas", v: 6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => { if (!preview) track("paywall_close", { plan: "gift", from: "xmas", how: form ? "form" : "later" }); onClose(); };
  if (prem === null) return null;
  return (
    <SaleShell onClose={close} labelId="xg-h" phone={phone} fox="navidad" plan="xmas">
      {form ? <GiftFormBody from="xmas" preview={preview} /> : <>
        <h2 className="sh-title" id="xg-h"><Marked text={prem ? t.adTitle : t.saleTitle} /></h2>
        <p className="sh-sub">{prem ? t.adSub : t.saleSub}</p>
        <ul className="sh-list">{(prem ? t.perks : t.myPerks).map(x => <li key={x}><HandCheck className="sh-list__check" /><span><b>{x}</b></span></li>)}</ul>
        <HandPrice amount={price(lang)} per={t.once} note={t.note} was={was(lang)} />
        {prem ? <button type="button" className="sh-btn sh-btn--xmas" onClick={() => setForm(true)}><Sparkle className="sh-btn__spark" />{t.pick}</button> : <>
          <button type="button" className="sh-btn sh-btn--xmas" onClick={() => { if (preview) return; track("paywall_close", { plan: "premium", from: "xmas", how: "buy", to: "pro_page" }); window.location.href = "/pro?from=premium&plan=premium&back=%2Fdashboard"; }}><Sparkle className="sh-btn__spark" />{t.forMe}</button>
          <button type="button" className="sh-btn xg-second" onClick={() => setForm(true)}>{t.giveIt}</button>
        </>}
        <button type="button" className="sh-later" onClick={close}>{t.later}</button>
      </>}
    </SaleShell>
  );
}

type GiftRow = { id: string; code: string; to_user: string | null; message: string | null; created_at: string; redeemed_at: string | null; revoked_at: string | null };

/** Al volver de pagar: espera al webhook y muestra el link. */
export function GiftPaid({ giftRef, onClose, preview }: { giftRef: string; onClose: () => void; preview?: GiftPreview & { code: string; to?: string } }) {
  const lang = useLang(), t = txt(lang);
  const live = usePhoneLayout(), phone = preview?.phone ?? live;
  const [st, setSt] = useState<{ code: string; to: string | null } | "wait" | "slow">(preview ? { code: preview.code, to: preview.to ?? null } : "wait");
  useEffect(() => {
    if (preview) return;
    let alive = true;
    const sb = createClient();
    void (async () => {
      for (let i = 0; i < 25 && alive; i++) {
        const { data } = await sb.from("premium_gifts").select("code, to_user").eq("ref", giftRef).maybeSingle();
        const g = data as { code: string; to_user: string | null } | null;
        if (g) {
          const { data: p } = g.to_user ? await sb.from("profiles").select("handle").eq("user_id", g.to_user).maybeSingle() : { data: null };
          if (!alive) return;
          setSt({ code: g.code, to: (p as { handle: string } | null)?.handle ?? null });
          writeAd({ n: 9, at: Date.now(), done: true });
          track("checkout_done", { plan: "gift", provider: "creem" });
          return;
        }
        await new Promise(r => setTimeout(r, 2000));
      }
      if (alive) setSt("slow");
    })();
    return () => { alive = false; };
  }, [giftRef, preview]);
  return (
    <SaleShell onClose={onClose} labelId="xg-h" phone={phone} fox="navidad" plan="xmas">
      {st === "wait" ? <h2 className="sh-title" id="xg-h" role="status">{t.waiting}</h2>
        : st === "slow" ? <><h2 className="sh-title" id="xg-h"><Marked text={t.paidTitle.replace(/[*]/g, "")} /></h2><p className="sh-sub" role="status">{t.slow}</p></>
        : <><h2 className="sh-title" id="xg-h"><Marked text={t.paidTitle} /></h2><p className="sh-sub">{st.to ? t.paidAt(st.to) : t.paidLink}</p><CopyLink code={st.code} lang={lang} /></>}
      {st !== "wait" && <button type="button" className="sh-btn sh-btn--xmas" onClick={onClose}>{t.ok}</button>}
    </SaleShell>
  );
}

/** La sección de /pro: regalar + los regalos que ya hizo (con su link, para no perderlo). */
export function GiftSection({ signedIn, preview, xmas }: { signedIn: boolean; preview?: GiftPreview; xmas: boolean }) {
  const lang = useLang(), t = txt(lang);
  const [form, setForm] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const [mine, setMine] = useState<(GiftRow & { to: string | null })[]>([]);
  useEffect(() => {
    if (preview) return;
    const sp = new URLSearchParams(window.location.search), r = sp.get("gift");
    if (r && /^[0-9a-f-]{36}$/i.test(r)) setRef(r);
    if (sp.get("regalar")) setForm(true);
    if (r || sp.get("regalar")) try { window.history.replaceState(null, "", window.location.pathname); } catch { /* da igual */ }
  }, [preview]);
  useEffect(() => {
    if (preview || !signedIn || ref) return;
    let alive = true;
    const sb = createClient();
    void (async () => {
      const { data } = await sb.from("premium_gifts").select("id, code, to_user, message, created_at, redeemed_at, revoked_at").order("created_at", { ascending: false }).limit(20);
      const rows = (data as GiftRow[] | null) ?? [];
      const ids = [...new Set(rows.map(g => g.to_user).filter((x): x is string => !!x))];
      const { data: ps } = ids.length ? await sb.from("profiles").select("user_id, handle").in("user_id", ids) : { data: [] };
      const by = new Map(((ps as { user_id: string; handle: string }[] | null) ?? []).map(p => [p.user_id, p.handle]));
      if (alive) setMine(rows.map(g => ({ ...g, to: g.to_user ? by.get(g.to_user) ?? null : null })));
    })();
    return () => { alive = false; };
  }, [signedIn, preview, ref]);
  const start = () => {
    if (!preview && !signedIn) { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro?regalar=1")}`; return; }
    if (!preview) track("paywall_open", { plan: "gift", from: "pro_page", v: 6 });
    setForm(true);
  };
  return (
    <section className="pp-gift" aria-labelledby="pp-gift-t">
      <div className="pp-gift__main">
        <div>
          <h2 id="pp-gift-t"><Marked text={xmas ? t.secTitle : t.secTitleAll} /></h2>
          <p>{t.secSub}</p>
        </div>
        <button type="button" className="sh-btn sh-btn--xmas" onClick={start}><span>{t.give} {was(lang) && <s>{was(lang)}</s>} {price(lang)}</span></button>
      </div>
      {mine.length > 0 && (
        <details className="pp-gift__mine">
          <summary>{t.mine} ({mine.length})</summary>
          <ul>{mine.map(g => (
            <li key={g.id}><b>{g.to ? `@${g.to}` : t.byLink}</b><span>{g.revoked_at ? t.back : g.redeemed_at ? t.used : t.open}</span>
              {!g.redeemed_at && !g.revoked_at && <CopyLink code={g.code} lang={lang} />}</li>))}</ul>
        </details>
      )}
      {form && <GiftForm from="pro_page" onClose={() => setForm(false)} preview={preview} />}
      {ref && <GiftPaid giftRef={ref} onClose={() => setRef(null)} />}
    </section>
  );
}

export interface GotGift { code: string; from: string | null; message: string | null }
/** El regalo recibido: abrirlo da Premium. */
export function PremiumGiftOpen({ gift, onClose, preview, signedOut, done0 }: { gift: GotGift; onClose: () => void; preview?: GiftPreview; signedOut?: { signup: () => void; next: string }; done0?: boolean }) {
  const lang = useLang(), t = txt(lang);
  const live = usePhoneLayout(), phone = preview?.phone ?? live;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(!!done0);
  const open = async () => {
    if (preview) return;
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("redeem_premium_gift", { p_code: gift.code });
    if (error) { const k = Object.keys(t.redeem).find(x => error.message.includes(x)); setErr(k ? t.redeem[k] : t.redeemFail); setBusy(false); return; }
    track("gift_redeem", { plan: "premium" });
    await loadMyPro(true);
    setDone(true); setBusy(false);
  };
  return (
    <SaleShell onClose={onClose} labelId="xg-h" phone={phone} fox={done ? "boba" : "navidad"} plan="xmas">
      {done ? <>
        <h2 className="sh-title" id="xg-h"><Marked text={t.doneTitle} /></h2>
        <p className="sh-sub">{t.doneSub}</p>
        <button type="button" className="sh-btn sh-btn--xmas" onClick={onClose}>{t.go}</button>
      </> : <>
        <h2 className="sh-title" id="xg-h" data-no-i18n><Marked text={t.gotTitle(gift.from ? `@${gift.from}` : t.someone)} /></h2>
        <p className="sh-sub">{t.gotSub}</p>
        {gift.message && <Tag><p className="xg-msg">{gift.message}</p></Tag>}
        <p className="xg-err" role="alert">{err}</p>
        {signedOut ? <>
          <a className="sh-btn sh-btn--xmas" href={`/login?mode=register&next=${signedOut.next}`} onClick={signedOut.signup}>{t.signup}</a>
          <a className="sh-details" href={`/login?mode=login&next=${signedOut.next}`}>{t.login}</a>
        </> : <button type="button" className="sh-btn sh-btn--xmas" disabled={busy} onClick={() => { void open(); }}>{busy ? t.opening : t.opn}</button>}
        <p className="sh-fine">{t.gotFine}</p>
      </>}
    </SaleShell>
  );
}

type Info = { from: string | null; message: string | null; status: "open" | "used" | "revoked" };
/** /regalo/<código> de un Premium de regalo. */
export function PremiumGiftPage({ code, onSignup }: { code: string; onSignup: () => void }) {
  const lang = useLang(), t = txt(lang), phone = usePhoneLayout();
  const [st, setSt] = useState<{ info: Info | null; user: boolean } | null>(null);
  useEffect(() => {
    const sb = createClient();
    void Promise.all([sessionUser(sb).catch(() => null), sb.rpc("premium_gift_info", { p_code: code }).then(r => (r.data as Info | null) ?? null, () => null)])
      .then(([u, info]) => setSt({ info, user: !!u }));
  }, [code]);
  const home = () => { window.location.href = st?.user ? "/dashboard" : "/"; };
  if (!st) return null;
  if (!st.info || st.info.status !== "open") {
    return <SaleShell onClose={home} labelId="xg-h" phone={phone} fox="sleep" plan="xmas"><h1 className="sh-title" id="xg-h">{t.badTitle}</h1><p className="sh-sub">{t.badSub}</p><button type="button" className="sh-btn sh-btn--xmas" onClick={home}>{t.ok}</button></SaleShell>;
  }
  return <PremiumGiftOpen gift={{ code, from: st.info.from, message: st.info.message }} onClose={home} signedOut={st.user ? undefined : { signup: onSignup, next: encodeURIComponent(`/regalo/${code}`) }} />;
}

/** El regalo que me espera: una lectura por pestaña, solo con los regalos prendidos. */
export async function myWaitingGift(): Promise<GotGift | null> {
  if (!GIFT_ON) return null;
  try { if (sessionStorage.getItem("ml_gift_seen")) return null; sessionStorage.setItem("ml_gift_seen", "1"); } catch { /* blocked */ }
  const { data, error } = await createClient().rpc("my_premium_gift");
  return error ? null : (data as GotGift | null);
}
