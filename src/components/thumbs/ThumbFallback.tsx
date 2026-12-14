"use client";
/**
 * Miniaturas guardadas en Supabase (2026-11-29): if a stored copy is not there (not lighter than the original, or not
 * made yet), any <img> that asked for it shows the original from Supabase instead (Vercel stays out). One listener for the whole page (error events do not bubble: capture).
 *
 * 2026-12-14 (egress): the missing copy is remembered in this browser for 1 day (thumbMissing.ts), so the next
 * renders ask for the original directly instead of failing first. If the picture is the signed-in person's own, its
 * copies are asked for once more (/api/media/thumbs, owner only, at most once per 30 days per picture): copies lost
 * when the upload-time request failed get made, and everyone else stops falling back.
 */
import { useEffect } from "react";
import { VARIANT_RE, bucketName, variantOriginal } from "@/lib/thumbVariants";
import { claimRepair, markMissing } from "@/lib/thumbMissing";

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

let me: Promise<string | null> | null = null;
function myId(): Promise<string | null> {
  if (!me) {
    me = (async () => {
      try {
        const [{ createClient }, { sessionUser }] = await Promise.all([
          import("@/lib/supabase/client"), import("@/lib/supabase/sessionUser"),
        ]);
        return (await sessionUser(createClient()))?.id ?? null;
      } catch { return null; }
    })();
  }
  return me;
}

async function repairOwn(variantName: string) {
  const original = variantName.replace(VARIANT_RE, "");
  const uid = original.split("/")[0];
  if (!uid || uid === original) return;
  if ((await myId()) !== uid || !claimRepair(original)) return;
  fetch("/api/media/thumbs", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ path: original }),
  }).catch(() => {});
}

export default function ThumbFallback() {
  useEffect(() => {
    const onError = (e: Event) => {
      const img = e.target as HTMLImageElement | null;
      if (!img || img.tagName !== "IMG" || img.dataset.thumbFell) return;
      const src = img.currentSrc || img.src;
      const fb = variantOriginal(src, SB);
      if (!fb || fb === src) return;
      img.dataset.thumbFell = "1";
      img.src = fb;
      const name = bucketName(src, SB);
      if (name) {
        markMissing(name);
        void repairOwn(name);
      }
    };
    document.addEventListener("error", onError, true);
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}
