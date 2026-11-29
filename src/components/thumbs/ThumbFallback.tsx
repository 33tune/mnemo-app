"use client";
/**
 * Miniaturas guardadas en Supabase (2026-11-29): if a stored copy is not there (not lighter than the original, or not
 * made yet), any <img> that asked for it shows the original from Supabase instead (Vercel stays out). One listener for the whole page (error events do not bubble: capture).
 */
import { useEffect } from "react";
import { variantOriginal } from "@/lib/thumbVariants";

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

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
    };
    document.addEventListener("error", onError, true);
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}
