"use client";
/**
 * Moderador de imágenes (2026-11-29): applies the moderator's decisions on every page — a doubtful picture is
 * blurred, a deleted one disappears (also from caches and light copies) — with one <style> built from the
 * public list (/api/moderation/hidden, src/lib/moderationCss.ts). Refreshed every minute and on coming back.
 */
import { useEffect, useState } from "react";
import { moderationCss, type HiddenFile } from "@/lib/moderationCss";
import { createClient } from "@/lib/supabase/client";

export default function ModerationShield() {
  const [css, setCss] = useState("");
  useEffect(() => {
    let on = true;
    // 2026-11-30 (Vercel's bill): straight from Supabase, never through a Vercel route; every 3 minutes.
    const load = () => createClient().rpc("moderation_hidden").then(({ data }) => {
      if (on && Array.isArray(data)) setCss(moderationCss(data as HiddenFile[]));
    }, () => {});
    load();
    const iv = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 180_000);
    const vis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { on = false; window.clearInterval(iv); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return css ? <style id="ml-moderation" dangerouslySetInnerHTML={{ __html: css }} /> : null;
}
