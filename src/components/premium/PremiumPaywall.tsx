"use client";
/**
 * myLand Premium (2026-12-10; vista nueva 2026-12-17):
 *  - <PremiumPaywall>: envoltorio de <SaleWindow> (components/sales/), con la firma de siempre.
 *  - <GiftDialog>: Premium para un @ o un link de regalo (solo con Paddle).
 *  - <ProEndedNotice>: envoltorio de <KeptNotice>.
 */
import React, { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { premiumList } from "@/lib/pro";
import { premiumPriceLabel } from "@/lib/premiumCore";
import { buyPremium, giftLink, premiumOpen, type BuyResult } from "@/lib/premiumBuy";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import type { LockedRow } from "@/lib/proLocked";
import { GiftIcon, OkIcon, PremiumBadge, SecurePay, UserIcon } from "./PremiumBits";
import { SaleWindow } from "@/components/sales/SaleWindow";
import { KeptNotice } from "@/components/sales/KeptNotice";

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

export type PremiumReason = "premium" | "ad" | "plans" | "effects" | "cardFx" | "stickers" | "images" | "postDesign" | "badge" | "publish" | "pocket" | "views" | "share";

function BuyStatus({ r }: { r: BuyResult | "waiting" | null }) {
  if (!r || r === "waiting") return r === "waiting" ? <p className="ml-prem__status" role="status"><span className="ml-prem__spin" aria-hidden />¡Gracias! Activando tu Premium…</p> : null;
  if (r.kind === "slow") return <p className="ml-prem__status" role="status">El pago salió bien. Tu Premium puede tardar unos minutos en activarse: recarga en un rato.</p>;
  if (r.kind === "failed") return <p className="ml-prem__status ml-prem__status--warn" role="alert">No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.</p>;
  return null;
}

/** Premium paywall (2026-12-17): la ventana de venta nueva (components/sales/SaleWindow). Mantiene la firma vieja. */
export function PremiumPaywall({ reason, onClose, onBought, ask }: { reason: PremiumReason; onClose: () => void; onBought?: () => void; ask?: string; compare?: boolean }) {
  return <SaleWindow reason={reason} onClose={onClose} onBought={onBought} ask={ask} />;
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

/** «Tu Pro terminó» (2026-12-17: KeptNotice). premium = sigue siendo Premium. */
export function ProEndedNotice({ row, onClose, premium = true }: { row: LockedRow; onClose: () => void; premium?: boolean }) {
  return <KeptNotice row={row} kind={premium ? "premium" : "exPro"} onClose={onClose} />;
}
