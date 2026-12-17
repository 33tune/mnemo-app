"use client";
/**
 * Recordatorio liviano (2026-12-17, v2): a quien cerró un paywall contextual hace entre 12 h y 14 días, un aviso del
 * sistema en la esquina (no bloquea nada) que le recuerda lo que quiso hacer. Sale en un momento tranquilo (justo
 * después de que su card se publicó), a lo sumo uno cada 72 h y 3 en total (paywallMemory.decideNudge). Se va solo a
 * los 14 s. «Ver» abre el paywall de ese motivo; la X lo cierra. Solo la insignia real del plan, sin ilustraciones.
 */
import React, { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n/useLang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { rememberNudge } from "@/lib/paywallMemory";
import { PRO_BADGE } from "@/lib/proCore";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import type { PaywallReason } from "@/components/pro/Paywall";
import { CloseGlyph } from "./SaleWindow";

/** Motivos que se pueden recordar → el motivo del router que abre su paywall. */
export const NUDGE_TO_PAYWALL: Record<string, PaywallReason> = {
  cardFx: "cardFx", stickers: "stickers", proStickers: "stickers", images: "images", proImages: "images", postDesign: "postDesign",
  effects: "effects", publish: "publish", pocket: "pocket", music: "music", pets: "pets", notes: "notes",
};
const PREMIUM_NUDGE = new Set(["cardFx", "stickers", "images", "postDesign", "effects", "publish", "pocket"]);
export const nudgePlan = (r: string) => (PREMIUM_NUDGE.has(r) ? "premium" : "pro");

const TXT: Record<string, { es: [string, string]; en: [string, string] }> = {
  cardFx: { es: ["Tu card puede brillar", "El holo y el glitter vienen con Premium."], en: ["Your card can shine", "Holo and glitter come with Premium."] },
  stickers: { es: ["¿Y esos stickers?", "Vienen con Premium."], en: ["What about those stickers?", "They come with Premium."] },
  proStickers: { es: ["Más stickers para tu card", "Con Pro entran hasta 15."], en: ["More stickers for your card", "With Pro up to 15 fit."] },
  images: { es: ["Decora alrededor de tu card", "Las imágenes vienen con Premium."], en: ["Decorate around your card", "Images come with Premium."] },
  proImages: { es: ["Más lugar para imágenes", "Con Pro entran hasta 15."], en: ["More room for images", "With Pro up to 15 fit."] },
  postDesign: { es: ["Tus posts, con tu estilo", "El diseño que armaste sigue guardado."], en: ["Your posts, your style", "The design you made is still saved."] },
  effects: { es: ["Letras que brillan", "Los efectos de texto vienen con Premium."], en: ["Letters that glow", "Text effects come with Premium."] },
  publish: { es: ["Tu card, tal como la armaste", "Puedes publicarla con todo puesto."], en: ["Your card, just as you made it", "You can publish it with everything on."] },
  pocket: { es: ["Tu tema sigue listo", "Lo que probaste se aplica con Premium."], en: ["Your theme is still ready", "What you tried applies with Premium."] },
  music: { es: ["¿Le ponemos música?", "Tu canción puede sonar en tu perfil."], en: ["Add some music?", "Your song can play on your profile."] },
  pets: { es: ["Una mascota para tu perfil", "Viene con Pro."], en: ["A pet for your profile", "It comes with Pro."] },
  notes: { es: ["Te siguen dejando notitas", "Con Pro, Note it queda siempre activa."], en: ["People keep leaving notes", "With Pro, Note it stays on."] },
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
    <aside className="ml-nudge" data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} role="status" lang={lang}>
      <span className="ml-nudge__icon" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {nudgePlan(reason) === "pro" ? <img src={PRO_BADGE} alt="" width={30} height={30} /> : <PremiumBadge size={30} title={null} />}
      </span>
      <span className="ml-nudge__txt"><b>{t[0]}</b><span>{t[1]}</span></span>
      <button type="button" className="ml-nudge__go" onClick={open}>{lang === "es" ? "Ver" : "See"}</button>
      <button type="button" className="ml-nudge__x" onClick={dismiss} aria-label={lang === "es" ? "Cerrar" : "Close"}><CloseGlyph /></button>
    </aside>
  );
}
