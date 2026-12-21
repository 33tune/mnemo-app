"use client";
/**
 * Anuncio "MYLAND PRO" (2026-12-01), personal: ProPitch (Paywall.tsx) tells each person what Pro improves in what
 * they do most. Only for people who are not Pro: on the first entry and then every
 * third one (proAdDue, counted per browser). (Before: 2026-11-28 posts con imágenes / Feed / Stickers.)
 */
import React, { useEffect } from "react";
import { ProPitch, type ProSegment } from "@/components/pro/Paywall";
import { autoPaywallAllowed } from "@/lib/paywallMemory";

/** Kept for the old "seen once" flag (CanvasBoard still marks it when closed). */
export const NEWS_KEY = "mnemo_news_2026_12_01_pro";
// 2026-12-19 (ventas v4): cuenta desde cero, así la próxima entrada de cada uno muestra el anuncio nuevo.
const COUNT_KEY = "mnemo_pro_ad_n_v4";

/** 2026-12-16: entre el 9 y el 16/12 una cuenta nueva podía no ver ningún paywall (el plan quedaba leído sin sesión).
 * Una vez por navegador, el anuncio sale en la próxima entrada aunque no toque por la cuenta de 1 de cada 3; a una
 * cuenta nueva sin Premium le sale el paywall de Premium («¿Todavía no tienes Premium?»). */
const CATCHUP_KEY = "mnemo_premium_catchup_2026_12_19";
export function premiumCatchUpDue(): boolean {
  try { return !localStorage.getItem(CATCHUP_KEY) && autoPaywallAllowed(); } catch { return false; }
}
export function premiumCatchUpSeen() {
  try { localStorage.setItem(CATCHUP_KEY, "1"); } catch { /* ignore */ }
}
/** Whether this entry's count (1, 4, 7…) asked for the ad; false before proAdDue() runs. */
export const proAdCounted = () => dueNow === true;

/** Counts this entry and says whether the ad shows now: entry 1, 4, 7… Call once per page load. */
let dueNow: boolean | null = null;
export function proAdDue(): boolean {
  if (dueNow !== null) return dueNow;
  dueNow = false;
  try {
    const n = (Number(localStorage.getItem(COUNT_KEY)) || 0) + 1;
    localStorage.setItem(COUNT_KEY, String(n));
    // 2026-12-17: además, si cerró el anuncio hace poco, espera (72 h, 7 días; desde el 3.er cierre no sale solo).
    dueNow = n % 3 === 1 && autoPaywallAllowed();
    return dueNow;
  } catch {
    return false;
  }
}

/** The "MYLAND PRO" ad, personal (2026-12-01): what Pro improves in what this person does most (ProPitch). */
export default function NewsDialog({ onClose, segment = "general" }: { onClose: () => void; segment?: ProSegment; onOpenFragments?: () => void }) {
  return <ProPitch segment={segment} onClose={onClose} />;
}

/** Nothing to show for this entry (an older account opened only for the 2026-12-16 catch-up): marks it and closes. */
export function CatchUpSkip({ onDone }: { onDone: () => void }) {
  useEffect(() => { onDone(); }, [onDone]);
  return null;
}
