"use client";
/**
 * /pro (2026-11-30): the two plans + Paddle checkout. The webhook (Supabase `paddle-webhook`) is what makes someone
 * Pro; this page only opens the checkout (with the user id in customData) and waits until pro_members says so.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { LIMITS, FREE_LIMITS, PRO_BADGE, FOUNDER_BADGE, serialLabel, type ProTier } from "@/lib/proCore";
import { PADDLE_TOKEN, PRICE_LABEL, loadPaddle, openCheckout } from "@/lib/paddle";
import { LegalLinks } from "@/components/site/LegalPage";

type Me = { tier: ProTier; serial: number | null; until: string | null; source: string } | null;
type SubRow = { tier: ProTier; status: string; period_end: string | null; cancel_at: string | null; cancel_url: string | null; update_url: string | null };

const PLANS: { tier: ProTier; name: string; badge: string; lead: string; perks: string[] }[] = [
  {
    tier: "pro", name: "Pro", badge: PRO_BADGE, lead: "Todo lo de myLand, con más lugar y tu estilo en cada post.",
    perks: [
      `Posts de hasta ${LIMITS.pro.postChars} caracteres (gratis: ${FREE_LIMITS.postChars})`,
      `${LIMITS.pro.images} imágenes y ${LIMITS.pro.stickers} stickers por sala (gratis: ${FREE_LIMITS.images} y ${FREE_LIMITS.stickers})`,
      `${LIMITS.pro.spaceMb} MB para tus archivos (gratis: ${FREE_LIMITS.spaceMb})`,
      "Insignia Pro al lado de tu @",
      "Estudio Pro: cajas, blinkies, mascota y diseños guardados para tus posts",
      "Fuentes góticas al escribir",
      `Reproductor retro con hasta ${LIMITS.pro.songs} canciones`,
      "Tus posts llegan a más gente en el Feed",
    ],
  },
  {
    tier: "founder", name: "Fundador", badge: FOUNDER_BADGE, lead: "Todo lo de Pro, más lo que solo tienen los primeros.",
    perks: [
      "Todo lo de Pro",
      `Posts de hasta ${LIMITS.founder.postChars} caracteres`,
      `${LIMITS.founder.images} imágenes y ${LIMITS.founder.stickers} stickers por sala`,
      `${LIMITS.founder.spaceMb} MB para tus archivos`,
      "Insignia Fundador con tu número (#0002, #0003…)",
      "Tu @ con la fuente y el degradé de tu card",
      "Anillo animado en tu foto",
      "Marco de luz en Explorar",
    ],
  },
];

const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }) : "");

export function ProPricing() {
  const sb = useRef(createClient()).current;
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me>(null);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [busy, setBusy] = useState<ProTier | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [msg, setMsg] = useState("");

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
    setMsg("El pago salió bien. Tu Pro puede tardar unos minutos en activarse: recarga esta página en un rato.");
  }, [refresh]);

  const buy = async (tier: ProTier) => {
    if (!user) { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro")}`; return; }
    setMsg(""); setBusy(tier);
    try {
      const P = await loadPaddle(e => {
        if (e.name === "checkout.completed") void waitForPro(user);
        if (e.name === "checkout.closed") setBusy(null);
      });
      openCheckout(P, tier, { id: user.id, email: user.email });
    } catch {
      setMsg("No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  const live = subs.find(s => s.status === "active" || s.status === "trialing" || s.status === "past_due");
  const hasSub = !!live;
  const open = !!PADDLE_TOKEN;

  return (
    <main className="ml-pro">
      <style>{CSS}</style>
      <header className="ml-pro__top">
        <a href="/" className="ml-pro__brand">myLand</a>
        {user ? <a href="/dashboard" className="ml-pro__ghost">Ir a mi card</a> : user === null ? <a href="/login?mode=login&next=%2Fpro" className="ml-pro__ghost">Entrar</a> : null}
      </header>

      <section className="ml-pro__hero">
        <h1>myLand <span>Pro</span></h1>
        <p>Tu card ya es tuya. Con Pro tienes más lugar, más estilo y apoyas a que myLand siga creciendo.</p>
      </section>

      {me && (
        <div className="ml-pro__status" role="status">
          <img src={me.tier === "founder" ? FOUNDER_BADGE : PRO_BADGE} alt="" width={28} height={28} />
          <div>
            <strong>Ya eres {me.tier === "founder" ? `Fundador ${serialLabel(me.serial)}` : "Pro"}</strong>
            {live?.cancel_at ? <span>Se termina el {fmtDate(live.cancel_at)}. No se te va a volver a cobrar.</span>
              : live?.status === "past_due" ? <span>No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro.</span>
              : live?.period_end ? <span>Se renueva el {fmtDate(live.period_end)}.</span>
              : me.source === "manual" ? <span>Activado a mano.</span> : null}
          </div>
          {live && (
            <div className="ml-pro__manage">
              {live.update_url && <a href={live.update_url} target="_blank" rel="noopener noreferrer">Cambiar tarjeta</a>}
              {live.cancel_url && !live.cancel_at && <a href={live.cancel_url} target="_blank" rel="noopener noreferrer">Cancelar</a>}
            </div>
          )}
        </div>
      )}
      {waiting && <div className="ml-pro__status" role="status"><span className="ml-pro__spin" aria-hidden /> <div><strong>¡Gracias! Activando tu Pro…</strong></div></div>}
      {msg && <div className="ml-pro__msg" role="alert">{msg}</div>}

      <section className="ml-pro__plans">
        {PLANS.map(p => {
          const mine = me?.tier === p.tier;
          const disabled = !open || user === undefined || (!!user && (hasSub || !!me || busy !== null || waiting));
          return (
            <article key={p.tier} className={`ml-pro__plan${p.tier === "founder" ? " ml-pro__plan--gold" : ""}`}>
              <div className="ml-pro__planhead">
                <img src={p.badge} alt="" width={40} height={40} />
                <h2>{p.name}</h2>
              </div>
              <p className="ml-pro__price"><b>{PRICE_LABEL[p.tier]}</b> USD<small>/mes</small></p>
              <p className="ml-pro__tax">Más impuestos según tu país. Cancelas cuando quieras.</p>
              <p className="ml-pro__lead">{p.lead}</p>
              <ul>{p.perks.map(x => <li key={x}>{x}</li>)}</ul>
              <button type="button" className="ml-pro__buy" disabled={disabled} onClick={() => buy(p.tier)}>
                {mine ? "Tu plan" : !open ? "Muy pronto" : !user ? `Entrar y hacerme ${p.name}` : busy === p.tier ? "Abriendo…" : (hasSub || me) ? "Ya tienes un plan" : `Hacerme ${p.name}`}
              </button>
            </article>
          );
        })}
      </section>

      {hasSub && (
        <p className="ml-pro__note">¿Quieres cambiar de plan? Cancela el que tienes (sigue hasta el final del mes pago) y después elige el otro.</p>
      )}

      <section className="ml-pro__faq">
        <h3>Cómo funciona</h3>
        <p>El pago lo procesa <b>Paddle</b>, nuestro revendedor oficial (Merchant of Record): aparece en tu resumen y se encarga de los impuestos y las facturas.</p>
        <p>Es una suscripción mensual. Se renueva sola cada mes y la puedes cancelar cuando quieras: sigues con Pro hasta el final del mes que ya pagaste.</p>
        <p>Si no te convence, te devolvemos el dinero dentro de los 14 días del primer pago. Mira la <a href="/reembolsos">política de reembolsos</a>.</p>
      </section>

      <LegalLinks />
    </main>
  );
}

const CSS = `
.ml-pro{min-height:100dvh;background:#0d0e10;color:#ececec;font-family:var(--font-gf),Inter,system-ui,sans-serif;padding:0 16px 40px;box-sizing:border-box}
.ml-pro *{box-sizing:border-box}
.ml-pro a{color:inherit}
.ml-pro__top{max-width:960px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;padding:18px 0}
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
.ml-pro__buy:focus-visible,.ml-pro a:focus-visible{outline:2px solid #C6F432;outline-offset:3px}
.ml-pro__note{max-width:960px;margin:14px auto 0;font-size:13px;color:rgba(236,236,236,.6);text-align:center}
.ml-pro__faq{max-width:640px;margin:40px auto 0;font-size:14px;line-height:1.55;color:rgba(236,236,236,.75)}
.ml-pro__faq h3{color:#fff;font-size:16px;font-weight:600;margin:0 0 8px}
.ml-pro__faq p{margin:0 0 10px}
`;
