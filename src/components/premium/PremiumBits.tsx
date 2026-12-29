"use client";
/**
 * myLand Premium (2026-12-10): the badge (lime rosette with a check, docs/premium/mockups) and the small icons the
 * Premium screens share. Own SVG, no emojis.
 */
import React, { useId } from "react";
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";

/** The Premium verified badge, next to the @ of Premium / Pro / Fundador accounts. */
export function PremiumBadge({ size = 15, title = "Cuenta verificada", style }: { size?: number; title?: string | null; style?: React.CSSProperties }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-label={title ?? undefined} aria-hidden={title ? undefined : true}
      style={{ flex: "none", display: "inline-block", verticalAlign: "middle", ...style }}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={`pb${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EEFFB0" /><stop offset=".48" stopColor="#C6F432" /><stop offset=".52" stopColor="#A6D418" /><stop offset="1" stopColor="#D4F75A" />
        </linearGradient>
      </defs>
      <path fill={`url(#pb${id})`} stroke="#3E5200" strokeWidth=".7" d="M12 1.6l2.3 1.7 2.8-.4 1.1 2.6 2.6 1.1-.4 2.8 1.7 2.3-1.7 2.3.4 2.8-2.6 1.1-1.1 2.6-2.8-.4L12 22.4l-2.3-1.7-2.8.4-1.1-2.6-2.6-1.1.4-2.8L1.9 12.3l1.7-2.3-.4-2.8 2.6-1.1 1.1-2.6 2.8.4z" />
      <path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#243000" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Lime check in a soft circle (the lists of the paywall and /store). */
export function OkIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden style={{ flex: "none" }}>
      <circle cx="9" cy="9" r="9" fill="rgba(198,244,50,.16)" />
      <path d="M5 9.3l2.6 2.6L13 6.3" fill="none" stroke="#C6F432" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function NoIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden style={{ flex: "none" }}>
      <path d="M5.5 5.5l7 7M12.5 5.5l-7 7" stroke="rgba(245,245,247,.35)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
export function GiftIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: "none" }}>
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <rect x="3.5" y="9" width="17" height="4" rx="1" /><path d="M5 13v7.5h14V13M12 9v11.5" />
        <path d="M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z" />
      </g>
    </svg>
  );
}
export function UserIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: "none" }}>
      <g fill="currentColor"><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6z" /></g>
    </svg>
  );
}

/** The small «Premium» pill next to a locked option (Tarjeta › Efectos). */
export function PremiumChip() {
  return <span className="ml-premchip">Premium</span>;
}

/** Closed padlock (the «pago seguro» line before every checkout). */
export function LockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden style={{ flex: "none" }}>
      <rect x="2.5" y="7" width="11" height="7.5" rx="2" fill="#C6F432" />
      <path d="M5 7V5.2a3 3 0 0 1 6 0V7" fill="none" stroke="#C6F432" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="8" cy="10.6" r="1.2" fill="#1d2600" />
    </svg>
  );
}

/** 2026-12-10, pedido del usuario: que se sepa que el pago es seguro. Paddle's window (an iframe of paddle.com over
 * myLand) is where people type their card: say so before they open it. `full` = the longer version (/store). */
export function SecurePay({ full = false, lang = "es" }: { full?: boolean; lang?: "es" | "en" }) {
  // 2026-12-15: with the Creem test flag the payment page is Creem's (test mode, no real charge).
  const t = CREEM_LIVE
    ? lang === "en"
      ? { h: "Secure payment with Creem", l: "Creem's payment page opens: Creem is the company that handles payments for myLand." }
      : { h: "Pago seguro con Creem", l: "Se abre la página de pago de Creem: la empresa que cobra por myLand." }
    : CREEM_ON
    ? lang === "en"
      ? { h: "Test payment with Creem", l: "Creem's payment page opens in test mode: no real card is charged." }
      : { h: "Pago de prueba con Creem", l: "Se abre la página de pago de Creem en modo de prueba: no se cobra ninguna tarjeta real." }
    : lang === "en"
      ? { h: "Secure payment with Paddle", l: "A Paddle window opens: Paddle is the company that handles payments for myLand and thousands of apps." }
      : { h: "Pago seguro con Paddle", l: "Se abre una ventana de Paddle: la empresa que cobra por myLand y por miles de apps." };
  return (
    <div className={`ml-secure${full ? " ml-secure--full" : ""}`} data-no-i18n={lang === "en" ? "" : undefined}>
      <div className="ml-secure__row"><LockIcon /><b>{t.h}</b></div>
      {full && <p>{t.l}</p>}
    </div>
  );
}
