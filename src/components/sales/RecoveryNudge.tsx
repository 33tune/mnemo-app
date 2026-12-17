"use client";
/**
 * Recordatorio liviano (2026-12-17): a quien cerró un paywall contextual hace entre 12 h y 14 días, una tarjetita en la
 * esquina (no bloquea nada) que le recuerda lo que quiso hacer. Sale en un momento tranquilo (justo después de que su
 * card se publicó), a lo sumo una cada 72 h y 3 en total (paywallMemory.decideNudge). Se va sola a los 14 s.
 * Tocarla abre el paywall de ese motivo; la X la cierra.
 */
import React, { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { rememberNudge } from "@/lib/paywallMemory";
import type { PaywallReason } from "@/components/pro/Paywall";
import { NudgeArt } from "./SaleDemos";

/** Motivos que se pueden recordar → el motivo del router que abre su paywall. */
export const NUDGE_TO_PAYWALL: Record<string, PaywallReason> = {
  cardFx: "cardFx", stickers: "stickers", proStickers: "stickers", images: "images", proImages: "images", postDesign: "postDesign",
  effects: "effects", publish: "publish", pocket: "pocket", music: "music", pets: "pets", notes: "notes",
};
const PREMIUM_NUDGE = new Set(["cardFx", "stickers", "images", "postDesign", "effects", "publish", "pocket"]);
export const nudgePlan = (r: string) => (PREMIUM_NUDGE.has(r) ? "premium" : "pro");

const TXT: Record<string, { es: [string, string]; en: [string, string] }> = {
  cardFx: { es: ["Tu card puede brillar", "El holo y el glitter que miraste siguen ahí."], en: ["Your card can shine", "The holo and glitter you looked at are still there."] },
  stickers: { es: ["¿Y esos stickers?", "Tu card publicada se vería así de decorada."], en: ["What about those stickers?", "Your published card could look this decorated."] },
  proStickers: { es: ["Más stickers para tu card", "Con Pro entran hasta 15."], en: ["More stickers for your card", "With Pro up to 15 fit."] },
  images: { es: ["Tu sala tiene lugar", "Las imágenes que querías poner te esperan."], en: ["Your space has room", "The images you wanted to add are waiting."] },
  proImages: { es: ["Más lugar en tu sala", "Con Pro entran hasta 15 imágenes."], en: ["More room in your space", "With Pro up to 15 images fit."] },
  postDesign: { es: ["Tus posts, con tu estilo", "El diseño que armaste sigue guardado."], en: ["Your posts, your style", "The design you made is still saved."] },
  effects: { es: ["Letras que brillan", "Los efectos de texto te esperan."], en: ["Letters that glow", "Text effects are waiting for you."] },
  publish: { es: ["Tu card, tal como la armaste", "Puedes publicarla con todo puesto."], en: ["Your card, just as you made it", "You can publish it with everything on."] },
  pocket: { es: ["Tu tema sigue listo", "Lo que probaste se aplica con Premium."], en: ["Your theme is still ready", "What you tried applies with Premium."] },
  music: { es: ["¿Le ponemos música?", "Tu canción puede sonar cuando entran a tu sala."], en: ["Add some music?", "Your song can play when people walk in."] },
  pets: { es: ["Una mascota para tu sala", "Camina, duerme y va a donde tocas."], en: ["A pet for your space", "It walks, naps and goes where you tap."] },
  notes: { es: ["Te siguen dejando notitas", "Con Pro vuelven a tu sala."], en: ["People keep leaving notes", "With Pro they come back to your space."] },
};

export function RecoveryNudge({ reason, onClose, preview }: { reason: string; onClose: () => void; preview?: { phone?: boolean } }) {
  const lang = useLang();
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const t = (TXT[reason] ?? TXT.cardFx)[lang];
  const acted = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (preview) return;
    rememberNudge(reason);
    track("paywall_nudge", { from: reason, action: "show" });
    const timer = window.setTimeout(() => { if (!acted.current) closeRef.current(); }, 14_000);
    return () => window.clearTimeout(timer);
  }, [preview, reason]);
  const open = () => {
    acted.current = true;
    if (!preview) track("paywall_nudge", { from: reason, action: "open" });
    onClose();
    const r = NUDGE_TO_PAYWALL[reason];
    if (r && !preview) window.setTimeout(() => window.dispatchEvent(new CustomEvent("mnemo:paywall", { detail: r })), 0);
  };
  const dismiss = () => { acted.current = true; if (!preview) track("paywall_nudge", { from: reason, action: "dismiss" }); onClose(); };
  return (
    <aside className={"ml-nudge"} data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} role="status" lang={lang}>
      <span className="ml-nudge__art" aria-hidden><NudgeArt reason={reason} /></span>
      <span className="ml-nudge__txt"><b>{t[0]}</b><span>{t[1]}</span></span>
      <button type="button" className="ml-nudge__go" onClick={open}>{lang === "es" ? "Ver" : "See"}</button>
      <button type="button" className="ml-nudge__x" onClick={dismiss} aria-label={lang === "es" ? "Cerrar" : "Close"}>×</button>
    </aside>
  );
}
