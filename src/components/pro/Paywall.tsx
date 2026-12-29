"use client";
/**
 * Paywalls (2026-12-01; vista nueva 2026-12-17 con <SaleWindow>, components/sales/):
 *  - openPaywall(reason) / askPaywall(reason) → <PaywallHost/> (montado una vez en el editor) muestra la ventana de venta
 *    del motivo. El enrutamiento no cambió: stickers/imágenes de una cuenta de la era Premium sin Premium y los motivos
 *    Premium van a Premium; el resto (más de lo que da Premium: música, mascotas, Note it, límites de Pro) a Pro.
 *  - <ProPitch segment>: el anuncio automático para cuentas viejas (poster / decorator / general).
 *  - <LockedNotice>: cuentas gratis con cosas guardadas 3 días en pro_locked.
 */
import React from "react";
import { decoLockedForMe, myPremiumNow } from "@/lib/pro";
import type { LockedRow } from "@/lib/proLocked";
import { GiftDialog, PremiumPaywall, type PremiumReason } from "@/components/premium/PremiumPaywall";
import { CREEM_ON } from "@/lib/payProvider";
import { SaleWindow } from "@/components/sales/SaleWindow";
import { GiftForm } from "@/components/sales/PremiumGift";
import { GIFT_ON } from "@/lib/premiumGift";
import { KeptNotice } from "@/components/sales/KeptNotice";
import type { SaleReason } from "@/components/sales/salesCopy";

/** Pro reasons (images, stickers, music, notes, pets: more than Premium gives) and, since 2026-12-10, Premium ones
 * (premium, cardFx, postDesign, badge, publish, effects — text effects are Premium now) plus "gift". */
export type PaywallReason = "images" | "stickers" | "music" | "effects" | "notes" | "pets" | "themes" | "myboard" | "roomWidgets"
  | "premium" | "cardFx" | "postDesign" | "badge" | "publish" | "gift" | "pocket" | "pocketStickers" | "views" | "share";
const PREMIUM_REASONS = new Set<PaywallReason>(["premium", "cardFx", "postDesign", "badge", "publish", "effects", "pocket", "pocketStickers", "views", "share"]);
/** Somebody is there to show it (a public profile has no paywall of its own: go to /store instead). */
export const paywallHere = () => hosts > 0;
export type ProSegment = "poster" | "decorator" | "general";
const EVT = "mnemo:paywall";
export const openPaywall = (reason: PaywallReason) => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVT, { detail: reason })); };
const EVT_CLOSED = "mnemo:paywall-closed";
let hosts = 0;
/** Pocket OS (2026-12-14): open the paywall and know when it closes (bought or not: the caller checks the plan again,
 * from the database-backed store, and applies or reverts what was being tried). Resolves at once without a host. */
export function askPaywall(reason: PaywallReason): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { window.removeEventListener(EVT_CLOSED, done); window.clearTimeout(t); resolve(); };
    // No host mounted (a page without the editor): don't leave the caller hanging.
    const t = window.setTimeout(() => { if (!hosts) done(); }, 0);
    window.addEventListener(EVT_CLOSED, done);
    openPaywall(reason);
  });
}

/** El motivo del router → el texto de venta. Stickers e imágenes: Premium para quien no lo tiene; si no, el
 * límite de Pro («Usaste tus N…»). */
export function saleReasonFor(reason: PaywallReason): SaleReason {
  if (reason === "stickers") return decoLockedForMe() ? "stickers" : "proStickers";
  if (reason === "images") return decoLockedForMe() ? "images" : "proImages";
  if (reason === "gift") return "premium";
  return reason;
}

export function PaywallHost() {
  const [reason, setReason] = React.useState<PaywallReason | null>(null);
  React.useEffect(() => {
    const on = (e: Event) => setReason((e as CustomEvent<PaywallReason>).detail);
    window.addEventListener(EVT, on);
    hosts++;
    return () => { hosts--; window.removeEventListener(EVT, on); };
  }, []);
  if (!reason) return null;
  const close = () => { setReason(null); window.setTimeout(() => window.dispatchEvent(new Event(EVT_CLOSED)), 0); };
  // Regalar Premium: el formulario de Creem (o el viejo, con Paddle). Nunca la venta de Premium para uno mismo.
  if (reason === "gift" && GIFT_ON) return <GiftForm from="badge" onClose={close} />;
  if (reason === "gift" && !CREEM_ON) return <GiftDialog onClose={close} />;
  // Efectos de texto para alguien que ya es Premium (no debería pasar): la ventana de Premium dice que ya lo tiene.
  if (PREMIUM_REASONS.has(reason) && !(reason === "effects" && myPremiumNow())) return <PremiumPaywall reason={reason as PremiumReason} onClose={close} />;
  return <SaleWindow key={reason} reason={saleReasonFor(reason)} onClose={close} />;
}

/** El paywall de un motivo (lo usan las maquetas de /dev). */
export function Paywall({ reason, onClose }: { reason: PaywallReason; onClose: () => void }) {
  return <SaleWindow reason={saleReasonFor(reason)} onClose={onClose} />;
}

/** El anuncio automático para cuentas viejas: lo que Pro mejora en lo que esta persona hace más. */
export function ProPitch({ segment, onClose }: { segment: ProSegment; onClose: () => void }) {
  return <SaleWindow reason={segment} onClose={onClose} />;
}

/** Cuentas gratis con cosas guardadas aparte: qué se guardó y hasta cuándo. */
export function LockedNotice({ row, onClose }: { row: LockedRow; onClose: () => void }) {
  return <KeptNotice row={row} kind="free" onClose={onClose} />;
}
