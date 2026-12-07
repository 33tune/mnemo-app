"use client";
/**
 * /pro (2026-11-30): the two plans + Paddle checkout, in Spanish and English (ES/EN switch at the top). The webhook
 * (Supabase `paddle-webhook`) is what makes someone Pro; this page only opens the checkout (with the user id in
 * customData) and waits until pro_members says so.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { LIMITS, PRO_BADGE, FOUNDER_BADGE, serialLabel, type ProTier } from "@/lib/proCore";
import { PADDLE_TOKEN, priceLabel, loadPaddle, openCheckout } from "@/lib/paddle";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { LangSwitch, LegalLinks } from "@/components/site/LegalPage";
import { Badges, SamplePost } from "./ProShowcase";

type Me = { tier: ProTier; serial: number | null; until: string | null; source: string } | null;
type SubRow = { tier: ProTier; status: string; period_end: string | null; cancel_at: string | null; cancel_url: string | null; update_url: string | null };

const P = LIMITS.pro, F = LIMITS.founder;

const TXT = {
  es: {
    name: { pro: "Pro", founder: "Fundador" },
    lead: { pro: "Tu estilo en cada post.", founder: "Para los primeros de myLand." },
    perks: {
      pro: [
        "Estudio Pro: cajas, blinkies y mascota para tus posts",
        `Posts de hasta ${P.postChars} caracteres`,
        `${P.images} imágenes, ${P.stickers} stickers y ${P.spaceMb} MB`,
        "Insignia Pro, fuentes góticas y reproductor retro",
        "Tus posts llegan a más gente",
      ],
      founder: [
        "Todo lo de Pro",
        `Posts de hasta ${F.postChars} caracteres`,
        `${F.images} imágenes, ${F.stickers} stickers y ${F.spaceMb} MB`,
        "Insignia Fundador con tu número",
        "Tu @ con el estilo de tu card y anillo animado",
      ],
    },
    enter: "Entrar", myCard: "Ir a mi card",
    heroSub: "Cajas, blinkies y una mascota para tus posts, más lugar en tu sala y tu insignia al lado de tu @.",
    already: (t: string) => `Ya eres ${t}`,
    ends: (d: string) => `Se termina el ${d}. No se te va a volver a cobrar.`,
    pastDue: "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro.",
    renews: (d: string) => `Se renueva el ${d}.`,
    manual: "Activado a mano.",
    card: "Cambiar tarjeta", cancel: "Cancelar",
    activating: "¡Gracias! Activando tu Pro…",
    slow: "El pago salió bien. Tu Pro puede tardar unos minutos en activarse: recarga esta página en un rato.",
    failed: "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.",
    month: "al mes", tax: "+ impuestos de tu país",
    yours: "Tu plan", soon: "Muy pronto", opening: "Abriendo…", hasPlan: "Ya tienes un plan",
    enterBuy: (n: string) => `Entrar y hacerme ${n}`, buy: (n: string) => `Hacerme ${n}`,
    change: "¿Quieres cambiar de plan? Cancela el que tienes (sigue hasta el final del mes pago) y después elige el otro.",
    seePlans: "Ver planes", from: (x: string) => `Desde ${x} USD al mes`, sample: "Así se ven los posts Pro",
    howTitle: "Cómo funciona",
    how1: <>Pagas con <b>Paddle</b>, nuestro revendedor oficial: se encarga de los impuestos y las facturas.</>,
    how2: "Se renueva cada mes y la cancelas cuando quieras: sigues con Pro hasta el final del mes pagado.",
    how3: <>¿No te convence? Te devolvemos el dinero en los primeros 14 días (<a href="/reembolsos">reembolsos</a>).</>,
    locale: "es",
  },
  en: {
    name: { pro: "Pro", founder: "Founder" },
    lead: { pro: "Your style in every post.", founder: "For myLand's first ones." },
    perks: {
      pro: [
        "Pro Studio: boxes, blinkies and a pet for your posts",
        `Posts up to ${P.postChars} characters`,
        `${P.images} images, ${P.stickers} stickers and ${P.spaceMb} MB`,
        "Pro badge, gothic fonts and a retro player",
        "Your posts reach more people",
      ],
      founder: [
        "Everything in Pro",
        `Posts up to ${F.postChars} characters`,
        `${F.images} images, ${F.stickers} stickers and ${F.spaceMb} MB`,
        "Founder badge with your number",
        "Your @ in your card's style and an animated ring",
      ],
    },
    enter: "Log in", myCard: "Go to my card",
    heroSub: "Boxes, blinkies and a pet for your posts, more room in your space and a badge next to your @.",
    already: (t: string) => `You're ${t}`,
    ends: (d: string) => `Ends on ${d}. You won't be charged again.`,
    pastDue: "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => `Renews on ${d}.`,
    manual: "Activated manually.",
    card: "Update card", cancel: "Cancel",
    activating: "Thank you! Activating your Pro…",
    slow: "Your payment went through. Pro can take a few minutes to activate: reload this page in a bit.",
    failed: "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    month: "a month", tax: "+ your country's taxes",
    yours: "Your plan", soon: "Coming soon", opening: "Opening…", hasPlan: "You already have a plan",
    enterBuy: (n: string) => `Log in and get ${n}`, buy: (n: string) => `Get ${n}`,
    change: "Want to switch plans? Cancel the one you have (it lasts until the end of the paid month) and then pick the other.",
    seePlans: "See plans", from: (x: string) => `From ${x} USD a month`, sample: "This is what Pro posts look like",
    howTitle: "How it works",
    how1: <>You pay through <b>Paddle</b>, our official reseller: it handles taxes and invoices.</>,
    how2: "It renews every month and you can cancel anytime: you keep Pro until the end of the paid month.",
    how3: <>Not happy? We refund you within the first 14 days (<a href="/reembolsos">refunds</a>).</>,
    locale: "en",
  },
};

const BADGE: Record<ProTier, string> = { pro: PRO_BADGE, founder: FOUNDER_BADGE };

const fmtDate = (s: string | null, lang: Lang) => (s ? new Date(s).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : "");

export function ProPricing() {
  const sb = useRef(createClient()).current;
  const lang = useLang();
  const t = TXT[lang];
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me>(null);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [busy, setBusy] = useState<ProTier | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [msg, setMsg] = useState<"" | "slow" | "failed">("");

  const refresh = useCallback(async (u: User) => {
    const [m, s] = await Promise.all([
      sb.from("pro_members").select("tier, serial, until, source").eq("user_id", u.id).maybeSingle(),
      sb.from("paddle_subscriptions").select("tier, status, period_end, cancel_at, cancel_url, update_url").order("updated_at", { ascending: false }),
    ]);
    const row = m.data as Me;
    const active = row && (!row.until || new Date(row.until) > new Date()) ? row : null;
    setMe(active);
    setSubs((s.data as SubRow[] | null) ?? []);
    return active;
  }, [sb]);

  useEffect(() => {
    let alive = true;
    sessionUser(sb).then(u => { if (!alive) return; setUser(u); if (u) void refresh(u); }).catch(() => alive && setUser(null));
    return () => { alive = false; };
  }, [sb, refresh]);

  // After paying: Paddle tells the webhook, the webhook writes pro_members; poll until it shows (max ~1 min).
  const waitForPro = useCallback(async (u: User) => {
    setWaiting(true);
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 2000));
      if (await refresh(u).catch(() => null)) { setWaiting(false); return; }
    }
    setWaiting(false);
    setMsg("slow");
  }, [refresh]);

  const buy = async (tier: ProTier) => {
    if (!user) { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro")}`; return; }
    setMsg(""); setBusy(tier);
    try {
      const Pd = await loadPaddle(e => { if (e.name === "checkout.completed") void waitForPro(user); });
      openCheckout(Pd, tier, { id: user.id, email: user.email }, lang);
    } catch {
      setMsg("failed");
    } finally {
      setBusy(null);
    }
  };

  const live = subs.find(s => s.status === "active" || s.status === "trialing" || s.status === "past_due");
  const hasSub = !!live;
  const open = !!PADDLE_TOKEN;

  const Bar = ({ title }: { title: string }) => (
    <div className="ml-pro__bar" aria-hidden><i /><i /><i /><span>{title}</span></div>
  );

  return (
    <main className="ml-pro" data-no-i18n lang={lang}>
      <style>{CSS}</style>
      <header className="ml-pro__top">
        <a href="/" className="ml-pro__brand">myLand</a>
        <div className="ml-pro__topr">
          <LangSwitch lang={lang} />
          {user ? <a href="/dashboard" className="gf-btn">{t.myCard}</a> : user === null ? <a href="/login?mode=login&next=%2Fpro" className="gf-btn">{t.enter}</a> : null}
        </div>
      </header>

      <section className="ml-pro__win ml-pro__hero">
        <Bar title="myLand Pro" />
        <div className="ml-pro__herobody">
          <div className="ml-pro__herotext">
            <Badges size={72} />
            <h1>myLand <span>PRO</span></h1>
            <p>{t.heroSub}</p>
            <div className="ml-pro__ctas">
              <a href="#planes" className="gf-btn gf-btn--lima ml-pro__cta">{t.seePlans}</a>
              <span>{t.from(priceLabel("pro", lang))}</span>
            </div>
          </div>
          <div className="ml-pro__screen" aria-label={t.sample}>
            <div className="ml-pro__s ml-pro__s--0"><SamplePost i={0} /></div>
            <div className="ml-pro__s ml-pro__s--1"><SamplePost i={1} /></div>
            <div className="ml-pro__s ml-pro__s--2"><SamplePost i={2} /></div>
          </div>
        </div>
      </section>

      {me && (
        <div className="gf-group ml-pro__status" role="status">
          <img src={BADGE[me.tier]} alt="" width={28} height={28} />
          <div>
            <strong>{t.already(me.tier === "founder" ? `${t.name.founder} ${serialLabel(me.serial)}` : t.name.pro)}</strong>
            {live?.cancel_at ? <span>{t.ends(fmtDate(live.cancel_at, lang))}</span>
              : live?.status === "past_due" ? <span>{t.pastDue}</span>
              : live?.period_end ? <span>{t.renews(fmtDate(live.period_end, lang))}</span>
              : me.source === "manual" ? <span>{t.manual}</span> : null}
          </div>
          {live && (
            <div className="ml-pro__manage">
              {live.update_url && <a href={live.update_url} target="_blank" rel="noopener noreferrer">{t.card}</a>}
              {live.cancel_url && !live.cancel_at && <a href={live.cancel_url} target="_blank" rel="noopener noreferrer">{t.cancel}</a>}
            </div>
          )}
        </div>
      )}
      {waiting && <div className="gf-group ml-pro__status" role="status"><span className="ml-pro__spin" aria-hidden /> <div><strong>{t.activating}</strong></div></div>}
      {msg && <div className="gf-group ml-pro__status ml-pro__status--warn" role="alert">{t[msg]}</div>}

      <section className="ml-pro__plans" id="planes">
        {(["pro", "founder"] as ProTier[]).map(tier => {
          const name = t.name[tier];
          const mine = me?.tier === tier;
          const disabled = !open || user === undefined || (!!user && (hasSub || !!me || busy !== null || waiting));
          const gold = tier === "founder";
          return (
            <article key={tier} className={`ml-pro__win ml-pro__plan${gold ? " ml-pro__plan--gold" : ""}`}>
              <Bar title={name} />
              <div className="ml-pro__planbody">
                <div className="ml-pro__planhead">
                  <img src={BADGE[tier]} alt="" width={56} height={56} />
                  <div>
                    <h2>{name}</h2>
                    <p>{t.lead[tier]}</p>
                  </div>
                </div>
                <p className="ml-pro__price"><b>{priceLabel(tier, lang)}</b> USD {t.month}<small>{t.tax}</small></p>
                <ul>{t.perks[tier].map(x => <li key={x}>{x}</li>)}</ul>
                <button type="button" className={`gf-btn ${gold ? "ml-pro__gold" : "gf-btn--lima"} ml-pro__buy`} disabled={disabled} onClick={() => buy(tier)}>
                  {mine ? t.yours : !open ? t.soon : !user ? t.enterBuy(name) : busy === tier ? t.opening : (hasSub || me) ? t.hasPlan : t.buy(name)}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {hasSub && <p className="ml-pro__note">{t.change}</p>}

      <section className="gf-group ml-pro__faq">
        <h3>{t.howTitle}</h3>
        <p>{t.how1}</p>
        <p>{t.how2}</p>
        <p>{t.how3}</p>
      </section>

      <LegalLinks lang={lang} />
    </main>
  );
}

/* Grafito (the app's own look, 2026-12-01): Mac OS X / iPhone 2000s — pinstripes, windows with a title bar, gel buttons. */
const CSS = `
.ml-pro{--gf-gel:linear-gradient(180deg,#fdfdfd,#e4e6e9 50%,#d8dbde 51%,#e8eaec);--gf-gel-edge:inset 0 1px 0 #fff,0 0 0 .5px rgba(0,0,0,.3),0 1px 2px rgba(0,0,0,.08);--gf-gel-ink:#2c2f33;--gf-gel-shadow:0 1px 0 #fff;--gf-group:#fff;--gf-group-edge:0 0 0 .5px rgba(0,0,0,.14),0 1px 2px rgba(0,0,0,.05);--gf-ink:#15171a;min-height:100dvh;color:#15171a;font:400 15px/1.45 var(--gf-font);letter-spacing:-.01em;padding:0 16px 40px;box-sizing:border-box;
  background:repeating-linear-gradient(180deg,rgba(255,255,255,.55) 0 1px,transparent 1px 3px),radial-gradient(80% 50% at 50% 0%,rgba(74,168,245,.25),transparent 70%),linear-gradient(180deg,#eef0f2,#dfe2e6)}
.ml-pro *{box-sizing:border-box}
.ml-pro a{color:inherit}
.ml-pro__top{max-width:1000px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;padding:16px 0;gap:12px}
.ml-pro__topr{display:flex;align-items:center;gap:10px}
.ml-pro__topr .gf-btn{text-decoration:none;height:32px;padding:0 14px;border-radius:999px}
.ml-pro__brand{font-weight:800;font-size:19px;text-decoration:none;letter-spacing:-.03em;text-shadow:0 1px 0 #fff}
.ml-pro__win{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 0 0 .5px rgba(0,0,0,.28),0 22px 50px -12px rgba(0,0,0,.35)}
.ml-pro__bar{height:30px;display:flex;align-items:center;gap:7px;padding:0 12px;background:linear-gradient(180deg,#f7f8f9,#dfe2e5 50%,#d3d6da 51%,#e3e5e8);border-bottom:.5px solid rgba(0,0,0,.25);position:relative}
.ml-pro__bar i{width:12px;height:12px;border-radius:50%;background:radial-gradient(circle at 50% 30%,#fff9 0 2px,transparent 3px),linear-gradient(#ff8a80,#ff3b30);box-shadow:inset 0 0 0 .5px rgba(0,0,0,.35)}
.ml-pro__bar i:nth-child(2){background:radial-gradient(circle at 50% 30%,#fff9 0 2px,transparent 3px),linear-gradient(#ffe08a,#ffb300)}
.ml-pro__bar i:nth-child(3){background:radial-gradient(circle at 50% 30%,#fff9 0 2px,transparent 3px),linear-gradient(#d6fb5e,#8fc400)}
.ml-pro__bar span{position:absolute;left:0;right:0;text-align:center;font-size:13px;font-weight:600;color:#3a3d42;text-shadow:0 1px 0 #fff;pointer-events:none}
.ml-pro__hero{max-width:1000px;margin:4px auto 26px}
.ml-pro__herobody{display:grid;grid-template-columns:1.05fr 1fr;gap:28px;padding:34px 34px 34px 40px;align-items:center}
.ml-pro__herotext h1{font-size:clamp(44px,7vw,68px);font-weight:300;letter-spacing:-.045em;line-height:1;margin:14px 0 12px}
.ml-pro__herotext h1 span{display:inline-block;font-weight:800;letter-spacing:-.02em;padding:0 .22em .04em;border-radius:.28em;color:#2b3a00;text-shadow:0 1px 0 rgba(255,255,255,.6);
  background:var(--gf-gel-lima);box-shadow:var(--gf-gel-lima-edge)}
.ml-pro__herotext p{margin:0;color:rgba(21,23,26,.66);font-size:16.5px;max-width:420px}
.ml-pro__ctas{display:flex;align-items:center;gap:14px;margin-top:22px;flex-wrap:wrap}
.ml-pro__ctas span{font-size:13.5px;color:rgba(21,23,26,.55)}
.ml-pro__cta{height:44px;padding:0 24px;border-radius:999px;text-decoration:none;font-size:15px}
.ml-pro__screen{position:relative;height:340px;border-radius:18px;background:linear-gradient(180deg,#232429,#141519);box-shadow:inset 0 2px 8px rgba(0,0,0,.6),0 0 0 .5px rgba(0,0,0,.5);overflow:hidden}
.ml-pro__s{position:absolute;width:300px}
.ml-pro__s--0{left:22px;top:22px;transform:rotate(-2deg)}
.ml-pro__s--1{right:18px;top:120px;transform:rotate(2deg);width:280px}
.ml-pro__s--2{left:40px;bottom:16px;width:270px}
.ml-pro__plans{max-width:860px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px}
.ml-pro__planbody{padding:22px 22px 20px;display:flex;flex-direction:column;height:calc(100% - 30px)}
.ml-pro__planhead{display:flex;align-items:center;gap:12px}
.ml-pro__planhead h2{margin:0;font-size:22px;font-weight:700;letter-spacing:-.02em}
.ml-pro__planhead p{margin:0;font-size:13.5px;color:rgba(21,23,26,.58)}
.ml-pro__price{margin:18px 0 14px;font-size:14px;color:rgba(21,23,26,.6)}
.ml-pro__price b{font-size:40px;font-weight:700;color:#15171a;letter-spacing:-.03em}
.ml-pro__price small{display:block;font-size:12px;color:rgba(21,23,26,.45)}
.ml-pro__plan ul{list-style:none;margin:0 0 20px;padding:12px 14px;display:flex;flex-direction:column;gap:9px;font-size:14px;line-height:1.35;flex:1;
  border-radius:12px;background:#f4f5f7;box-shadow:inset 0 1px 2px rgba(0,0,0,.08)}
.ml-pro__plan li{padding-left:24px;position:relative}
.ml-pro__plan li::before{content:"";position:absolute;left:0;top:1px;width:16px;height:16px;border-radius:50%;background:var(--gf-gel-lima);box-shadow:var(--gf-gel-lima-edge)}
.ml-pro__plan li::after{content:"";position:absolute;left:5px;top:5px;width:6px;height:3.5px;border-left:2px solid #2b3a00;border-bottom:2px solid #2b3a00;transform:rotate(-45deg)}
.ml-pro__plan--gold li::before{background:linear-gradient(180deg,#fff3c4,#f2cf5b 50%,#e0b43a 52%,#f1d06a);box-shadow:inset 0 1px 0 #fff,0 0 0 .5px rgba(120,80,0,.6)}
.ml-pro__plan--gold li::after{border-color:#4a3300}
.ml-pro__buy{height:46px;border-radius:999px;font-size:15px;justify-content:center;width:100%}
.ml-pro__gold{color:#3f2c00;font-weight:600;text-shadow:0 1px 0 rgba(255,255,255,.5);background:linear-gradient(180deg,#fff3c4 0%,#f6d872 45%,#e8bd3f 52%,#f3d36b 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 .5px rgba(120,80,0,.6),0 2px 8px rgba(220,170,0,.25)}
.ml-pro__buy:disabled{opacity:.55;cursor:default;filter:saturate(.4)}
.ml-pro__buy:focus-visible,.ml-pro a:focus-visible,.ml-pro button:focus-visible{outline:2px solid #8fc400;outline-offset:3px}
.ml-pro__status{max-width:860px;margin:0 auto 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;font-size:14px}
.ml-pro__status div{display:flex;flex-direction:column;gap:2px}
.ml-pro__status span{color:rgba(21,23,26,.6)}
.ml-pro__status--warn{box-shadow:0 0 0 1px rgba(255,150,0,.5)}
.ml-pro__manage{margin-left:auto;display:flex;gap:12px}
.ml-pro__manage a{color:#4b6a00;font-weight:600}
.ml-pro__spin{width:18px;height:18px;border-radius:50%;border:2px solid rgba(140,190,0,.3);border-top-color:#8fc400;animation:mlprospin .8s linear infinite}
@keyframes mlprospin{to{transform:rotate(360deg)}}
.ml-pro__note{max-width:860px;margin:14px auto 0;font-size:13px;color:rgba(21,23,26,.55);text-align:center}
.ml-pro__faq{max-width:860px;margin:24px auto 0;padding:16px 20px;font-size:13.5px;color:rgba(21,23,26,.68)}
.ml-pro__faq h3{margin:0 0 6px;font-size:14px;font-weight:700;color:#15171a}
.ml-pro__faq p{margin:0 0 4px}
.ml-pro__faq a{color:#4b6a00;font-weight:600}
@media (max-width:760px){
  .ml-pro__herobody{grid-template-columns:1fr;padding:24px 18px;gap:22px;text-align:center}
  .ml-pro__herotext p{margin:0 auto}
  .ml-pro__ctas{justify-content:center}
  .ml-pro__screen{height:auto;display:grid;gap:12px;padding:14px;text-align:left}
  .ml-pro__s{position:static;width:auto;transform:none!important}
  .ml-pro__s--2{display:none}
  .ml-pro__plans{grid-template-columns:1fr 1fr;gap:10px}
  .ml-pro__bar span{font-size:12px}
  .ml-pro__planbody{padding:14px 12px 12px}
  .ml-pro__planhead{flex-direction:column;align-items:flex-start;gap:6px}
  .ml-pro__planhead img{width:40px;height:40px}
  .ml-pro__planhead h2{font-size:18px}
  .ml-pro__planhead p{font-size:12px}
  .ml-pro__price{margin:10px 0 10px;font-size:12px}
  .ml-pro__price b{font-size:28px}
  .ml-pro__plan ul{padding:10px 8px;gap:7px;font-size:12px}
  .ml-pro__plan li{padding-left:20px}
  .ml-pro__plan li::before{width:14px;height:14px}
  .ml-pro__plan li::after{left:4px;top:4px;width:5px;height:3px}
  .ml-pro__buy{height:40px;font-size:13px;padding:0 6px}
}
@media (prefers-reduced-motion:reduce){.ml-pro__spin{animation:none}}
`;
