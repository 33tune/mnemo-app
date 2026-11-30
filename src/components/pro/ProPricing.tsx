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
import { LIMITS, FREE_LIMITS, PRO_BADGE, FOUNDER_BADGE, serialLabel, type ProTier } from "@/lib/proCore";
import { PADDLE_TOKEN, priceLabel, loadPaddle, openCheckout } from "@/lib/paddle";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { LangSwitch, LegalLinks } from "@/components/site/LegalPage";

type Me = { tier: ProTier; serial: number | null; until: string | null; source: string } | null;
type SubRow = { tier: ProTier; status: string; period_end: string | null; cancel_at: string | null; cancel_url: string | null; update_url: string | null };

const P = LIMITS.pro, F = LIMITS.founder, G = FREE_LIMITS;

const TXT = {
  es: {
    name: { pro: "Pro", founder: "Fundador" },
    lead: { pro: "Todo lo de myLand, con más lugar y tu estilo en cada post.", founder: "Todo lo de Pro, más lo que solo tienen los primeros." },
    perks: {
      pro: [
        `Posts de hasta ${P.postChars} caracteres (gratis: ${G.postChars})`,
        `${P.images} imágenes y ${P.stickers} stickers por sala (gratis: ${G.images} y ${G.stickers})`,
        `${P.spaceMb} MB para tus archivos (gratis: ${G.spaceMb})`,
        "Insignia Pro al lado de tu @",
        "Estudio Pro: cajas, blinkies, mascota y diseños guardados para tus posts",
        "Fuentes góticas al escribir",
        `Reproductor retro con hasta ${P.songs} canciones`,
        "Tus posts llegan a más gente en el Feed",
      ],
      founder: [
        "Todo lo de Pro",
        `Posts de hasta ${F.postChars} caracteres`,
        `${F.images} imágenes y ${F.stickers} stickers por sala`,
        `${F.spaceMb} MB para tus archivos`,
        "Insignia Fundador con tu número (#0002, #0003…)",
        "Tu @ con la fuente y el degradé de tu card",
        "Anillo animado en tu foto",
        "Marco de luz en Explorar",
      ],
    },
    enter: "Entrar", myCard: "Ir a mi card",
    heroSub: "Tu card ya es tuya. Con Pro tienes más lugar, más estilo y apoyas a que myLand siga creciendo.",
    already: (t: string) => `Ya eres ${t}`,
    ends: (d: string) => `Se termina el ${d}. No se te va a volver a cobrar.`,
    pastDue: "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro.",
    renews: (d: string) => `Se renueva el ${d}.`,
    manual: "Activado a mano.",
    card: "Cambiar tarjeta", cancel: "Cancelar",
    activating: "¡Gracias! Activando tu Pro…",
    slow: "El pago salió bien. Tu Pro puede tardar unos minutos en activarse: recarga esta página en un rato.",
    failed: "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.",
    month: "/mes", tax: "Más impuestos según tu país. Cancelas cuando quieras.",
    yours: "Tu plan", soon: "Muy pronto", opening: "Abriendo…", hasPlan: "Ya tienes un plan",
    enterBuy: (n: string) => `Entrar y hacerme ${n}`, buy: (n: string) => `Hacerme ${n}`,
    change: "¿Quieres cambiar de plan? Cancela el que tienes (sigue hasta el final del mes pago) y después elige el otro.",
    howTitle: "Cómo funciona",
    how1: <>El pago lo procesa <b>Paddle</b>, nuestro revendedor oficial (Merchant of Record): aparece en tu resumen y se encarga de los impuestos y las facturas.</>,
    how2: "Es una suscripción mensual. Se renueva sola cada mes y la puedes cancelar cuando quieras: sigues con Pro hasta el final del mes que ya pagaste.",
    how3: <>Si no te convence, te devolvemos el dinero dentro de los 14 días del primer pago. Mira la <a href="/reembolsos">política de reembolsos</a>.</>,
    locale: "es",
  },
  en: {
    name: { pro: "Pro", founder: "Founder" },
    lead: { pro: "Everything in myLand, with more room and your style in every post.", founder: "Everything in Pro, plus what only the first ones get." },
    perks: {
      pro: [
        `Posts up to ${P.postChars} characters (free: ${G.postChars})`,
        `${P.images} images and ${P.stickers} stickers per room (free: ${G.images} and ${G.stickers})`,
        `${P.spaceMb} MB for your files (free: ${G.spaceMb})`,
        "Pro badge next to your @",
        "Pro Studio: boxes, blinkies, a pet and saved designs for your posts",
        "Gothic fonts when you write",
        `Retro player with up to ${P.songs} songs`,
        "Your posts reach more people in the Feed",
      ],
      founder: [
        "Everything in Pro",
        `Posts up to ${F.postChars} characters`,
        `${F.images} images and ${F.stickers} stickers per room`,
        `${F.spaceMb} MB for your files`,
        "Founder badge with your number (#0002, #0003…)",
        "Your @ in your card's font and gradient",
        "Animated ring around your photo",
        "Light frame in Explore",
      ],
    },
    enter: "Log in", myCard: "Go to my card",
    heroSub: "Your card is already yours. With Pro you get more room, more style, and you help myLand keep growing.",
    already: (t: string) => `You're ${t}`,
    ends: (d: string) => `Ends on ${d}. You won't be charged again.`,
    pastDue: "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => `Renews on ${d}.`,
    manual: "Activated manually.",
    card: "Update card", cancel: "Cancel",
    activating: "Thank you! Activating your Pro…",
    slow: "Your payment went through. Pro can take a few minutes to activate: reload this page in a bit.",
    failed: "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    month: "/month", tax: "Plus taxes depending on your country. Cancel anytime.",
    yours: "Your plan", soon: "Coming soon", opening: "Opening…", hasPlan: "You already have a plan",
    enterBuy: (n: string) => `Log in and get ${n}`, buy: (n: string) => `Get ${n}`,
    change: "Want to switch plans? Cancel the one you have (it lasts until the end of the paid month) and then pick the other.",
    howTitle: "How it works",
    how1: <>Payments are processed by <b>Paddle</b>, our official reseller (Merchant of Record): it shows on your statement and handles taxes and invoices.</>,
    how2: "It's a monthly subscription. It renews automatically every month and you can cancel anytime: you keep Pro until the end of the month you already paid for.",
    how3: <>If you're not happy, we refund you within 14 days of your first payment. See the <a href="/reembolsos">refund policy</a>.</>,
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

  return (
    <main className="ml-pro" data-no-i18n lang={lang}>
      <style>{CSS}</style>
      <header className="ml-pro__top">
        <a href="/" className="ml-pro__brand">myLand</a>
        <div className="ml-pro__topr">
          <LangSwitch lang={lang} />
          {user ? <a href="/dashboard" className="ml-pro__ghost">{t.myCard}</a> : user === null ? <a href="/login?mode=login&next=%2Fpro" className="ml-pro__ghost">{t.enter}</a> : null}
        </div>
      </header>

      <section className="ml-pro__hero">
        <h1>myLand <span>Pro</span></h1>
        <p>{t.heroSub}</p>
      </section>

      {me && (
        <div className="ml-pro__status" role="status">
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
      {waiting && <div className="ml-pro__status" role="status"><span className="ml-pro__spin" aria-hidden /> <div><strong>{t.activating}</strong></div></div>}
      {msg && <div className="ml-pro__msg" role="alert">{t[msg]}</div>}

      <section className="ml-pro__plans">
        {(["pro", "founder"] as ProTier[]).map(tier => {
          const name = t.name[tier];
          const mine = me?.tier === tier;
          const disabled = !open || user === undefined || (!!user && (hasSub || !!me || busy !== null || waiting));
          return (
            <article key={tier} className={`ml-pro__plan${tier === "founder" ? " ml-pro__plan--gold" : ""}`}>
              <div className="ml-pro__planhead">
                <img src={BADGE[tier]} alt="" width={40} height={40} />
                <h2>{name}</h2>
              </div>
              <p className="ml-pro__price"><b>{priceLabel(tier, lang)}</b> USD<small>{t.month}</small></p>
              <p className="ml-pro__tax">{t.tax}</p>
              <p className="ml-pro__lead">{t.lead[tier]}</p>
              <ul>{t.perks[tier].map(x => <li key={x}>{x}</li>)}</ul>
              <button type="button" className="ml-pro__buy" disabled={disabled} onClick={() => buy(tier)}>
                {mine ? t.yours : !open ? t.soon : !user ? t.enterBuy(name) : busy === tier ? t.opening : (hasSub || me) ? t.hasPlan : t.buy(name)}
              </button>
            </article>
          );
        })}
      </section>

      {hasSub && <p className="ml-pro__note">{t.change}</p>}

      <section className="ml-pro__faq">
        <h3>{t.howTitle}</h3>
        <p>{t.how1}</p>
        <p>{t.how2}</p>
        <p>{t.how3}</p>
      </section>

      <LegalLinks lang={lang} />
    </main>
  );
}

const CSS = `
.ml-pro{min-height:100dvh;background:#0d0e10;color:#ececec;font-family:var(--font-gf),Inter,system-ui,sans-serif;padding:0 16px 40px;box-sizing:border-box}
.ml-pro *{box-sizing:border-box}
.ml-pro a{color:inherit}
.ml-pro__top{max-width:960px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;padding:18px 0;gap:12px}
.ml-pro__topr{display:flex;align-items:center;gap:10px}
.ml-pro__brand{font-weight:700;font-size:18px;text-decoration:none;letter-spacing:-.02em}
.ml-pro__ghost{font-size:14px;text-decoration:none;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18)}
.ml-pro__hero{max-width:640px;margin:24px auto 28px;text-align:center}
.ml-pro__hero h1{font-size:clamp(36px,8vw,56px);font-weight:300;letter-spacing:-.03em;margin:0 0 10px}
.ml-pro__hero h1 span{color:#C6F432;font-weight:600}
.ml-pro__hero p{color:rgba(236,236,236,.72);font-size:16px;line-height:1.5;margin:0}
.ml-pro__status,.ml-pro__msg{max-width:960px;margin:0 auto 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;border-radius:16px;background:rgba(198,244,50,.08);border:1px solid rgba(198,244,50,.35)}
.ml-pro__status div{display:flex;flex-direction:column;gap:2px;font-size:14px}
.ml-pro__status span{color:rgba(236,236,236,.72)}
.ml-pro__manage{margin-left:auto;display:flex;gap:12px;font-size:14px}
.ml-pro__msg{background:rgba(255,180,80,.08);border-color:rgba(255,180,80,.4);font-size:14px}
.ml-pro__spin{width:18px;height:18px;border-radius:50%;border:2px solid rgba(198,244,50,.3);border-top-color:#C6F432;animation:mlprospin .8s linear infinite}
@keyframes mlprospin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ml-pro__spin{animation:none}}
.ml-pro__plans{max-width:960px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
.ml-pro__plan{background:#16181b;border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:24px;display:flex;flex-direction:column}
.ml-pro__plan--gold{border-color:rgba(232,196,104,.55);background:linear-gradient(180deg,rgba(232,196,104,.08),#16181b 40%)}
.ml-pro__planhead{display:flex;align-items:center;gap:10px}
.ml-pro__planhead h2{margin:0;font-size:22px;font-weight:600}
.ml-pro__price{margin:16px 0 2px;font-size:15px;color:rgba(236,236,236,.8)}
.ml-pro__price b{font-size:40px;font-weight:600;color:#fff;letter-spacing:-.02em;margin-right:4px}
.ml-pro__tax{margin:0 0 12px;font-size:12px;color:rgba(236,236,236,.55)}
.ml-pro__lead{margin:0 0 12px;font-size:14px;color:rgba(236,236,236,.8);line-height:1.45}
.ml-pro__plan ul{list-style:none;margin:0 0 20px;padding:0;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.4;flex:1}
.ml-pro__plan li{padding-left:22px;position:relative}
.ml-pro__plan li::before{content:"";position:absolute;left:2px;top:5px;width:10px;height:6px;border-left:2px solid #C6F432;border-bottom:2px solid #C6F432;transform:rotate(-45deg)}
.ml-pro__buy{appearance:none;border:0;border-radius:999px;padding:14px 18px;font:inherit;font-weight:600;font-size:15px;cursor:pointer;background:#C6F432;color:#111;box-shadow:inset 0 1px 0 rgba(255,255,255,.6)}
.ml-pro__buy:disabled{background:rgba(255,255,255,.1);color:rgba(236,236,236,.6);box-shadow:none;cursor:default}
.ml-pro__buy:focus-visible,.ml-pro a:focus-visible,.ml-pro button:focus-visible{outline:2px solid #C6F432;outline-offset:3px}
.ml-pro__note{max-width:960px;margin:14px auto 0;font-size:13px;color:rgba(236,236,236,.6);text-align:center}
.ml-pro__faq{max-width:640px;margin:40px auto 0;font-size:14px;line-height:1.55;color:rgba(236,236,236,.75)}
.ml-pro__faq h3{color:#fff;font-size:16px;font-weight:600;margin:0 0 8px}
.ml-pro__faq p{margin:0 0 10px}
.ml-pro__faq a{color:#C6F432}
`;
