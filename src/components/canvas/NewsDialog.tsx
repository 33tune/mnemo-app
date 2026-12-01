"use client";
/**
 * Anuncio "MYLAND PRO" (2026-12-01), personal: ProPitch (Paywall.tsx) tells each person what Pro improves in what
 * they do most. Only for people who are not Pro: on the first entry and then every
 * third one (proAdDue, counted per browser). (Before: 2026-11-28 posts con imágenes / Feed / Stickers.)
 */
import React from "react";
import { ProPitch, type ProSegment } from "@/components/pro/Paywall";

/** Kept for the old "seen once" flag (CanvasBoard still marks it when closed). */
export const NEWS_KEY = "mnemo_news_2026_12_01_pro";
const COUNT_KEY = "mnemo_pro_ad_n";

/** Counts this entry and says whether the ad shows now: entry 1, 4, 7… Call once per page load. */
let dueNow: boolean | null = null;
export function proAdDue(): boolean {
  if (dueNow !== null) return dueNow;
  dueNow = false;
  try {
    const n = (Number(localStorage.getItem(COUNT_KEY)) || 0) + 1;
    localStorage.setItem(COUNT_KEY, String(n));
    dueNow = n % 3 === 1;
    return dueNow;
  } catch {
    return false;
  }
}

/** The "MYLAND PRO" ad, personal (2026-12-01): what Pro improves in what this person does most (ProPitch). */
export default function NewsDialog({ onClose, segment = "general" }: { onClose: () => void; segment?: ProSegment; onOpenFragments?: () => void }) {
  return <ProPitch segment={segment} onClose={onClose} />;
}
