"use client";
/**
 * Moderador de imágenes (2026-11-29): applies the moderator's decisions on every page — a doubtful picture is
 * blurred, a deleted one disappears (also from caches and light copies) — with one <style> built from the
 * public list (/api/moderation/hidden, src/lib/moderationCss.ts). Refreshed every minute and on coming back.
 */
import { useEffect, useState } from "react";
import { moderationCss, type HiddenFile } from "@/lib/moderationCss";

export default function ModerationShield() {
  const [css, setCss] = useState("");
  useEffect(() => {
    let on = true;
    const load = () => fetch("/api/moderation/hidden").then(r => (r.ok ? r.json() : null)).then((j: { files?: HiddenFile[] } | null) => {
      if (on && j?.files) setCss(moderationCss(j.files));
    }, () => {});
    load();
    const iv = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 60_000);
    const vis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { on = false; window.clearInterval(iv); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return css ? <style id="ml-moderation" dangerouslySetInnerHTML={{ __html: css }} /> : null;
}
