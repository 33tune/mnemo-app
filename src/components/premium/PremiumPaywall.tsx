"use client";
/**
 * myLand Premium paywall (2026-12-10, docs/premium/mockups 1, 3 and 5):
 *  - <PremiumPaywall>: glass window on the computer (card on the left, price and perks on the right), sheet from the
 *    bottom on the phone. «Comprar por 3,99 USD» opens Paddle's checkout right there; the gift button opens
 *    <GiftDialog>.
 *  - <GiftDialog>: Premium for an @ (it's given right away) or as a gift link.
 * Opened with openPaywall("premium" | "effects" | "postDesign" | "badge" …) through <PaywallHost/>.
 */
import React, { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { premiumList, myPremiumNow } from "@/lib/pro";
import { PREMIUM_PUBLISH, premiumPriceLabel } from "@/lib/premiumCore";
import { buyPremium, giftLink, premiumOpen, useProTrial, type BuyResult } from "@/lib/premiumBuy";
import { PRO_TRIAL_DAYS, priceLabel } from "@/lib/paddle";
import { LIMITS } from "@/lib/proCore";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import type { LockedRow } from "@/lib/proLocked";
import { GiftIcon, OkIcon, PremiumBadge, SecurePay, UserIcon } from "./PremiumBits";
import { CREEM_ON } from "@/lib/payProvider";
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";
import { creemStatus } from "@/lib/creemBuy";

const PRICE = premiumPriceLabel("es");

/** The shared glass window (desk) / bottom sheet (phone). Esc and the scrim close it. */
export function PremiumShell({ title, onClose, children, wide, labelId }: {
  title: string; onClose: () => void; children: React.ReactNode; wide?: boolean; labelId: string;
}) {
  const phone = usePhoneLayout();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="ml ml-prem__scrim" data-mnemo-ui="" data-export-skip="" data-phone={phone ? "" : undefined}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      {phone ? (
        <section role="dialog" aria-modal="true" aria-labelledby={labelId} className="ml-prem__sheet">
          <div className="ml-prem__grab" aria-hidden />
          {children}
        </section>
      ) : (
        <section role="dialog" aria-modal="true" aria-labelledby={labelId} className={`gf-win ml-glasswin ml-prem__win${wide ? " ml-prem__win--wide" : ""}`}>
          <div className="gf-head">
            <button type="button" className="ml-prem__x" onClick={onClose} aria-label="Cerrar" />
            <h2 className="gf-title" style={{ flex: 1 }}>{title}</h2>
          </div>
          <div className="ml-prem__body">{children}</div>
        </section>
      )}
    </div>
  );
}

/** The sample card of the mockups: holo, glitter, 2 stickers and the badge. */
function SampleCard() {
  return (
    <div className="ml-prem__card" aria-hidden>
      <span className="ml-prem__stk ml-prem__stk--a">xoxo</span>
      <span className="ml-prem__stk ml-prem__stk--b">luna</span>
      <div className="ml-prem__av" />
      <div className="ml-prem__name">luna</div>
      <div className="ml-prem__at">@lunita <PremiumBadge size={15} title={null} /></div>
      <div className="ml-prem__bio">hola, bienvenidx a mi myLand</div>
      <div className="ml-prem__links"><i /><i /><i /></div>
    </div>
  );
}

const PERKS_DESK = [
  "Insignia verificada al lado de tu @",
  "Efectos de card: holo, glitter, aura, animaciones…",
  `${PREMIUM_PUBLISH.stickers} stickers en tu card y ${PREMIUM_PUBLISH.images} imágenes en tu sala`,
  "Posts con tu letra, colores, globo y animación",
  "Hasta 2 diseños de post guardados",
];
/** Lo que suma Pro (los 30 días de regalo con Premium). Números de LIMITS.pro. */
const PRO_PERKS = [
  `${LIMITS.pro.images} imágenes en tu sala y ${LIMITS.pro.stickers} stickers en tu card`,
  "Música en tu sala y reproductor (WMP, iPod, Cassette)",
  "Mascotas que pasean por tu sala y tus posts",
  `Posts de hasta ${LIMITS.pro.postChars} caracteres, con caja y blinkies`,
  "Estudio Pro, Mis salas y Note it",
  "Tus posts más arriba en el Feed e insignia Pro",
];
const PRO_PERKS_PHONE = [
  `${LIMITS.pro.images} imágenes y ${LIMITS.pro.stickers} stickers`,
  "Música y mascotas en tu sala",
  `Posts de ${LIMITS.pro.postChars} caracteres, caja y blinkies`,
  "Estudio Pro, Mis salas y más visibilidad",
];
const PERKS_PHONE = ["Insignia verificada al lado de tu @", "Efectos de card y animaciones", "3 stickers y 3 imágenes", "Posts con tu estilo"];

export type PremiumReason = "premium" | "ad" | "plans" | "effects" | "cardFx" | "stickers" | "images" | "postDesign" | "badge" | "publish" | "pocket";

/** Gratis · Premium · Pro en pocas filas (2026-12-17): sale cuando una cuenta nueva termina y publica su card. */
const PLAN_ROWS: { label: string; short: string; c: [boolean | string, boolean | string, boolean | string] }[] = [
  { label: "Insignia verificada al lado de tu @", short: "Insignia verificada", c: [false, true, true] },
  { label: "Efectos de card (holo, glitter, aura…)", short: "Efectos de card", c: [false, true, true] },
  { label: "Stickers en tu card", short: "Stickers", c: ["0", String(PREMIUM_PUBLISH.stickers), String(LIMITS.pro.stickers)] },
  { label: "Imágenes en tu sala", short: "Imágenes en la sala", c: ["0", String(PREMIUM_PUBLISH.images), String(LIMITS.pro.images)] },
  { label: "Posts con tu letra, color y animación", short: "Diseño de posts", c: [false, true, true] },
  { label: "Música, mascotas y reproductor en tu sala", short: "Música y mascotas", c: [false, false, true] },
  { label: "Tus posts llegan a más gente", short: "Más alcance", c: [false, false, true] },
];

function NoIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden style={{ flex: "none" }}>
      <circle cx="9" cy="9" r="9" fill="rgba(255,255,255,.06)" />
      <path d="M6.2 6.2l5.6 5.6M11.8 6.2l-5.6 5.6" fill="none" stroke="rgba(245,245,247,.38)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PlanTable({ phone, trialDays }: { phone: boolean; trialDays: number | null }) {
  const proPrice = CREEM_ON ? usdLabel(CREEM_USD.pro, "es") : priceLabel("pro", "es");
  const cell = (c: boolean | string, k: number) => (
    <td key={k} className={k === 1 ? "ml-prem__plhl" : undefined}>
      {typeof c === "boolean" ? (c ? <OkIcon size={16} /> : <NoIcon size={16} />) : <span className="ml-prem__plval">{c}</span>}
    </td>
  );
  return (
    <table className="ml-prem__plans">
      <thead>
        <tr>
          <th scope="col"><span className="ml-prem__sr">Qué incluye</span></th>
          <th scope="col">Gratis<small>0 USD</small></th>
          <th scope="col" className="ml-prem__plhl">Premium<small>{`${PRICE} USD una vez`}</small></th>
          <th scope="col">Pro<small>{`${proPrice} USD/mes`}</small></th>
        </tr>
      </thead>
      <tbody>
        {PLAN_ROWS.map(r => (
          <tr key={r.label}><th scope="row">{phone ? r.short : r.label}</th>{r.c.map(cell)}</tr>
        ))}
      </tbody>
      {trialDays && (
        <tfoot><tr><td colSpan={4}>{`Premium incluye ${trialDays} días de Pro gratis.`}</td></tr></tfoot>
      )}
    </table>
  );
}

function BuyStatus({ r }: { r: BuyResult | "waiting" | null }) {
  if (!r || r === "waiting") return r === "waiting" ? <p className="ml-prem__status" role="status"><span className="ml-prem__spin" aria-hidden />¡Gracias! Activando tu Premium…</p> : null;
  if (r.kind === "slow") return <p className="ml-prem__status" role="status">El pago salió bien. Tu Premium puede tardar unos minutos en activarse: recarga en un rato.</p>;
  if (r.kind === "failed") return <p className="ml-prem__status ml-prem__status--warn" role="alert">No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.</p>;
  return null;
}

export function PremiumPaywall({ reason, onClose, onBought, ask, compare }: { reason: PremiumReason; onClose: () => void; onBought?: () => void; ask?: string; compare?: boolean }) {
  const phone = usePhoneLayout();
  const [state, setState] = useState<BuyResult | "waiting" | null>(null);
  const [gift, setGift] = useState(false);
  const [done, setDone] = useState(false);
  const buyRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { track("paywall_open", { plan: "premium", from: reason }); }, [reason]);
  useEffect(() => { buyRef.current?.focus({ preventScroll: true }); }, []);
  const open = premiumOpen();
  const already = myPremiumNow();
  const trial = useProTrial() && !already;
  const [gotTrial, setGotTrial] = useState(false);
  // Creem: "Comprar" es el bundle (Premium + 30 días de Pro) si todavía puede tenerlo; la base lo dice.
  const [creemBundle, setCreemBundle] = useState(false);
  useEffect(() => { if (CREEM_ON && !already) void creemStatus().then(st => setCreemBundle(st.bundle_ok), () => {}); }, [already]);

  // Paddle: la prueba de Pro va si la cuenta puede tenerla. Creem: si el bundle está disponible para esta cuenta.
  const showTrial = !already && (CREEM_ON ? creemBundle : trial);

  const buy = async () => {
    setState(null);
    const r = await buyPremium({ from: reason, onPaid: () => setState("waiting") });
    if (r.kind === "premium") { setGotTrial(showTrial); setDone(true); setState(null); onBought?.(); return; }
    if (r.kind === "closed" || r.kind === "login") { setState(null); return; }
    setState(r);
  };

  if (gift) return <GiftDialog onClose={onClose} from={reason} />;

  if (done) {
    return (
      <PremiumShell title="Premium" onClose={onClose} labelId="ml-prem-done">
        <div className="ml-prem__done">
          <PremiumBadge size={64} title={null} />
          <h3 id="ml-prem-done">Ya eres Premium</h3>
          <p>Tu insignia ya está al lado de tu @. Publica tu card para que se vean tus efectos y stickers.</p>
          {gotTrial && <p className="ml-prem__trialdone">{`Y tienes ${PRO_TRIAL_DAYS} días de Pro gratis: música, mascotas, más imágenes y stickers, Estudio Pro y salas sin límite.`}</p>}
          <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" onClick={onClose}>Listo</button>
        </div>
      </PremiumShell>
    );
  }

  const info = (
    <div className={compare ? "ml-prem__info ml-prem__info--cmp" : "ml-prem__info"}>
      {ask && <p className="ml-prem__ask">{ask}</p>}
      <div className="ml-prem__brand"><PremiumBadge size={phone ? 34 : 40} title={null} /><h2 id="ml-prem-title">Premium</h2></div>
      <p className="ml-prem__price"><b>{PRICE} USD</b><span>/ de por vida</span></p>
      <p className="ml-prem__once"><b>Pago único.</b> Pagas una vez y Premium es tuyo para siempre.</p>
      {compare && <PlanTable phone={phone} trialDays={showTrial ? (CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS) : null} />}
      {!compare && showTrial && (
        <div className="ml-prem__trial">
          <b>{`Además, incluye ${CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS} días de Pro`}</b>
          <span>Con Pro tienes todavía más:</span>
          <ul className="ml-prem__prolist">{(phone ? PRO_PERKS_PHONE : PRO_PERKS).map(x => <li key={x}><OkIcon />{x}</li>)}</ul>
        </div>
      )}
      {!compare && !phone && <p className="ml-prem__lead">Tu insignia verificada y toda la personalización de myLand: efectos, stickers y posts con tu estilo.</p>}
      {!compare && <ul className="ml-prem__checks">{(phone ? PERKS_PHONE : PERKS_DESK).map(x => <li key={x}><OkIcon />{x}</li>)}</ul>}
      <div className="ml-prem__buyrow">
        <button ref={buyRef} type="button" className="ml-prem__gel" disabled={!open || already || state === "waiting"} onClick={buy}>
          {already ? "Ya eres Premium" : !open ? "Muy pronto" : state === "waiting" ? "Activando…" : `Comprar por ${PRICE} USD`}
        </button>
        {!CREEM_ON && <button type="button" className="ml-prem__gift" onClick={() => setGift(true)} aria-label="Regalar Premium" title="Regalar Premium" disabled={!open}><GiftIcon /></button>}
      </div>
      <SecurePay />
      <BuyStatus r={state} />
      {phone && <button type="button" className="ml-prem__later" onClick={onClose}>Ahora no</button>}
      <p className="ml-prem__fine">
        {phone ? "+ impuestos" : "+ impuestos de tu país"} · 14 días de garantía · <a href={`/pro?from=${reason}`}>{phone ? "Ver planes" : "Compara los planes"}</a>
        {trial && <><br />{`Después de los ${PRO_TRIAL_DAYS} días, Pro sigue a ${priceLabel("pro", "es")} USD al mes si no lo cancelas. Cancelas cuando quieras en myland.lol/pro.`}</>}
        {CREEM_ON && creemBundle && <><br />{`${usdLabel(CREEM_USD.premium, "es")} USD hoy: Premium de por vida + ${CREEM_TRIAL_DAYS} días de Pro. Después, Pro sigue a ${usdLabel(CREEM_USD.pro, "es")} USD al mes si no lo cancelas. Cancelas cuando quieras en myland.lol/pro (Administrar) y conservas Premium.`}</>}
        {CREEM_ON && <><br />Si dejas el pago sin terminar, Creem puede mandarte un correo para recordártelo.</>}
      </p>
    </div>
  );

  return (
    <PremiumShell title="Mejorar a Premium" onClose={onClose} wide labelId="ml-prem-title">
      {phone ? info : (
        <div className="ml-prem__split">
          <div className="ml-prem__show">
            <SampleCard />
            <span className="ml-prem__caption">Así queda tu card con Premium</span>
          </div>
          {info}
        </div>
      )}
    </PremiumShell>
  );
}

type Who = { user_id: string; handle: string; display_name: string | null; premium: boolean } | null;

/** Regalar Premium (mockup 5): to an @ (given right away) or a gift link to pass along. */
export function GiftDialog({ onClose, from = "gift", to }: { onClose: () => void; from?: string; to?: string }) {
  const phone = usePhoneLayout();
  const [mode, setMode] = useState<"user" | "link">("user");
  const [handle, setHandle] = useState(to ?? "");
  const [who, setWho] = useState<Who | "none" | "loading">(null);
  const [msg, setMsg] = useState("");
  const [state, setState] = useState<BuyResult | "waiting" | null>(null);
  const [copied, setCopied] = useState(false);
  const open = premiumOpen();

  useEffect(() => {
    const h = handle.trim().replace(/^@/, "").toLowerCase();
    if (mode !== "user" || h.length < 2) { setWho(null); return; }
    setWho("loading");
    let live = true;
    const t = window.setTimeout(async () => {
      const { data } = await createClient().from("profiles").select("user_id, handle, display_name").eq("handle", h).maybeSingle();
      if (!live) return;
      if (!data) { setWho("none"); return; }
      const d = data as { user_id: string; handle: string; display_name: string | null };
      const prem = await premiumList();
      if (live) setWho({ ...d, premium: prem.has(d.user_id) });
    }, 350);
    return () => { live = false; window.clearTimeout(t); };
  }, [handle, mode]);

  const target = mode === "user" && who && typeof who === "object" && !who.premium ? who : null;
  const canPay = open && state !== "waiting" && (mode === "link" || !!target);

  const pay = async () => {
    setState(null);
    const r = await buyPremium({ from, gift: { giftTo: target?.user_id ?? null, message: msg.trim() || null }, onPaid: () => setState("waiting") });
    if (r.kind === "closed" || r.kind === "login") { setState(null); return; }
    setState(r);
  };

  const result = state && state !== "waiting" && state.kind === "gift" ? state : null;
  const segN = 2, segI = mode === "user" ? 0 : 1;

  return (
    <PremiumShell title="Regalar Premium" onClose={onClose} wide labelId="ml-gift-title">
      <div className={phone ? "ml-prem__giftbody" : "ml-prem__split"}>
        {!phone && (
          <div className="ml-prem__show ml-prem__show--gift">
            <span className="ml-prem__bigift"><GiftIcon size={120} /></span>
            <p className="ml-prem__giftnote">Regala <b>Premium</b> de por vida: insignia, efectos, stickers y posts con estilo.</p>
          </div>
        )}
        <div className="ml-prem__info ml-prem__form">
          {phone && <h2 id="ml-gift-title" className="ml-prem__h2">Regalar Premium</h2>}
          {!phone && <span id="ml-gift-title" hidden>Regalar Premium</span>}
          {result ? (
            <div className="ml-prem__given" role="status">
              <PremiumBadge size={48} title={null} />
              {result.given ? (
                <><h3>¡Listo! @{target?.handle ?? handle.replace(/^@/, "")} ya es Premium</h3><p>Le llega con tu mensaje la próxima vez que entre.</p></>
              ) : (
                <><h3>Tu link de regalo</h3><p>Mándaselo a quien quieras. Sirve una sola vez.</p>
                  <div className="ml-prem__link"><input readOnly value={giftLink(result.code)} onFocus={e => e.currentTarget.select()} aria-label="Link de regalo" />
                    <button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={() => { void navigator.clipboard?.writeText(giftLink(result.code)).then(() => setCopied(true), () => {}); }}>{copied ? "Copiado" : "Copiar"}</button></div></>
              )}
              <button type="button" className="ml-btn ml-btn--secondary" onClick={onClose}>Cerrar</button>
            </div>
          ) : (<>
            <div className="ml-seg ml-prem__seg" role="tablist" style={{ ["--ml-seg-n" as string]: segN, ["--ml-seg-i" as string]: segI } as React.CSSProperties}>
              <span className="ml-seg__pill" aria-hidden />
              <button type="button" role="tab" className="ml-seg__tab" aria-selected={mode === "user"} onClick={() => setMode("user")}>Regalar a un @</button>
              <button type="button" role="tab" className="ml-seg__tab" aria-selected={mode === "link"} onClick={() => setMode("link")}>Link de regalo</button>
            </div>
            {mode === "user" && (
              <label className="ml-prem__field">
                <span>Para</span>
                <span className="ml-prem__input"><UserIcon /><input value={handle} onChange={e => setHandle(e.target.value)} placeholder="@usuario" autoComplete="off" spellCheck={false} maxLength={40} /></span>
                {who === "none" && <small className="ml-prem__warn">No encontramos ese @.</small>}
                {who && typeof who === "object" && who.premium && (
                  <small className="ml-prem__warn">@{who.handle} ya tiene Premium. Puedes regalar un link para otra persona.
                    {" "}<button type="button" className="ml-prem__textbtn" onClick={() => setMode("link")}>Usar link</button></small>
                )}
                {target && <small className="ml-prem__okline"><OkIcon size={14} />{`@${target.handle}`}</small>}
              </label>
            )}
            <label className="ml-prem__field">
              <span>Mensaje (opcional)</span>
              <textarea value={msg} onChange={e => setMsg(e.target.value.slice(0, 140))} placeholder="¡Feliz cumple! Ponle brillo a tu card" rows={3} />
            </label>
            <div className="ml-prem__field">
              <span>Tu regalo</span>
              <div className="ml-prem__opt ml-prem__opt--on" aria-checked="true" role="radio">
                <i className="ml-prem__radio" aria-hidden />
                <div><b>Premium de por vida</b><small>Insignia verificada, efectos, stickers y posts con estilo</small></div>
                <strong>{PRICE} USD</strong>
              </div>
              <div className="ml-prem__opt" aria-disabled="true" aria-checked="false" role="radio">
                <i className="ml-prem__radio" aria-hidden />
                <div><b>Pro · 1 mes</b><small>Más adelante</small></div>
                <strong>3,49 USD</strong>
              </div>
            </div>
            <button type="button" className="ml-prem__gel ml-prem__gel--block" disabled={!canPay} onClick={pay}>
              {!open ? "Muy pronto" : state === "waiting" ? "Preparando tu regalo…" : "Continuar al pago"}
            </button>
            <SecurePay />
            <BuyStatus r={state === "waiting" ? null : state} />
            {state === "waiting" && <p className="ml-prem__status" role="status"><span className="ml-prem__spin" aria-hidden />¡Gracias! Preparando tu regalo…</p>}
            <p className="ml-prem__fine">Si ya tiene Premium, el link de regalo queda para que lo use otra persona.</p>
            {phone && <button type="button" className="ml-prem__later" onClick={onClose}>Ahora no</button>}
          </>)}
        </div>
      </div>
    </PremiumShell>
  );
}

/** «Tu Pro terminó» (maqueta 7): an ex-Pro with Premium (2 months in a row, or bought) stays Premium; one without it
 * goes back to Gratis. What doesn't fit waits 3 days in pro_locked. */
export function ProEndedNotice({ row, onClose, premium = true }: { row: LockedRow; onClose: () => void; premium?: boolean }) {
  const d = new Date(row.until).toLocaleDateString("es", { day: "numeric", month: "long" });
  const chips = [
    row.stickers.length ? `${row.stickers.length} ${row.stickers.length === 1 ? "sticker" : "stickers"}` : "",
    row.images.length ? `${row.images.length} ${row.images.length === 1 ? "imagen" : "imágenes"}` : "",
    row.music?.url ? "Música de la sala" : "",
  ].filter(Boolean);
  return (
    <PremiumShell title="Tu Pro terminó" onClose={onClose} labelId="ml-proend-title">
      <div className="ml-proend">
        <div className="ml-proend__head">
          <PremiumBadge size={44} title={null} />
          {premium ? (
            <div>
              <h3 id="ml-proend-title">Sigues siendo Premium</h3>
              <p>Tu insignia y tus efectos se quedan para siempre.</p>
            </div>
          ) : (
            <div>
              <h3 id="ml-proend-title">Volviste al plan gratis</h3>
              <p>Con Premium ({premiumPriceLabel()} USD una vez) te quedas con la insignia y los efectos.</p>
            </div>
          )}
        </div>
        <div className="ml-proend__box">
          {premium
            ? <p>Premium tiene lugar para {PREMIUM_PUBLISH.stickers} stickers y {PREMIUM_PUBLISH.images} imágenes. Guardamos lo demás por <em>3 días</em>:</p>
            : <p>Guardamos lo que tenías con Pro por <em>3 días</em>:</p>}
          <div className="ml-premuse__chips">{chips.map(c => <span key={c}>{c}</span>)}</div>
        </div>
        <p className="ml-proend__note">Si vuelves a Pro antes del {d}, todo vuelve a su lugar. Después se borra.</p>
        <div className="ml-proend__btns">
          {premium
            ? <button type="button" className="ml-btn ml-proend__ok" onClick={onClose}>Entendido</button>
            : <button type="button" className="ml-btn ml-proend__ok" onClick={() => { onClose(); window.setTimeout(() => window.dispatchEvent(new CustomEvent("mnemo:paywall", { detail: "premium" })), 0); }}>Comprar Premium</button>}
          <a className="ml-prem__white" href="/pro?from=pro_ended" onClick={() => track("paywall_open", { plan: "pro", from: "pro_ended" })}>Volver a Pro</a>
        </div>
      </div>
    </PremiumShell>
  );
}
