"use client";
/**
 * Miniaturas guardadas en Supabase (2026-11-29): if a stored copy is not there yet (a picture the backfill has not
 * reached, or whose copies failed), any <img> that asked for it switches to /api/thumb, which makes the same
 * picture as before. One listener for the whole page (error events do not bubble: capture).
 */
import { useEffect } from "react";
import { variantFallback } from "@/lib/thumbVariants";

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

export default function ThumbFallback() {
  useEffect(() => {
    const onError = (e: Event) => {
      const img = e.target as HTMLImageElement | null;
      if (!img || img.tagName !== "IMG" || img.dataset.thumbFell) return;
      const fb = variantFallback(img.currentSrc || img.src, SB);
      if (!fb) return;
      img.dataset.thumbFell = "1";
      img.src = fb;
    };
    document.addEventListener("error", onError, true);
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}
