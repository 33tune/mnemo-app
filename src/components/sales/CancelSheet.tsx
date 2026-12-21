"use client";
/**
 * Antes de cancelar Pro (2026-12-21, motor de conversión): en /pro, «Administrar» abre primero esta hoja, con lo que
 * pasa de verdad si cancela (sin trucos: «Ir a administrar» siempre está a la vista y lleva al portal del proveedor).
 *  - En la prueba: todavía no se cobró Pro; cancelar en la prueba puede cortar Pro en el momento (así pasa con Creem),
 *    así que si quiere usarla hasta el final le conviene cancelar más cerca (le avisamos 3 días antes).
 *  - Pagando: no se vuelve a cobrar; lo que tenga de más queda guardado 3 días (pro_locked) y Premium queda.
 * Un motivo opcional de un toque y la decisión se miden con cancel_flow.
 */
import React, { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n/lang";
import { track } from "@/lib/track";
import type { TrialInfo } from "@/lib/conversion/core";

type Why = "price" | "unused" | "bug" | "other";
const WHY: { k: Why; es: string; en: string }[] = [
  { k: "price", es: "Es caro para mí", en: "It's too expensive" },
  { k: "unused", es: "No lo uso", en: "I don't use it" },
  { k: "bug", es: "Algo no anda", en: "Something's broken" },
  { k: "other", es: "Otra cosa", en: "Something else" },
];

export function CancelSheet({ lang, trial, renewsOn, keepsPremium, onKeep, onManage, busy }: {
  lang: Lang;
  trial: TrialInfo | null;
  /** Fin del período pago (texto ya formateado), si no está en prueba. */
  renewsOn: string | null;
  keepsPremium: boolean;
  onKeep: () => void;
  onManage: () => void;
  busy?: boolean;
}) {
  const es = lang === "es";
  const [why, setWhy] = useState<Why | null>(null);
  const sent = useRef(false);
  useEffect(() => { track("cancel_flow", { action: "show", trial: !!trial, days: trial?.daysLeft }); }, [trial]);
  const decide = (action: "keep" | "portal") => {
    if (!sent.current) { sent.current = true; track("cancel_flow", { action, why: why ?? undefined, trial: !!trial, days: trial?.daysLeft }); }
    if (action === "keep") onKeep(); else onManage();
  };
  const day = trial ? new Date(trial.endsAt).toLocaleDateString(lang, { day: "numeric", month: "long" }) : null;
  return (
    <section className="pp-cancel" aria-labelledby="pp-cancel-t">
      <h3 id="pp-cancel-t">{es ? "Antes de cancelar" : "Before you cancel"}</h3>
      {trial ? (
        <p>{es
          ? `Estás en la prueba gratis hasta el ${day}: todavía no se te cobró nada de Pro. Si cancelas ahora, Pro puede terminarse en el momento. Si quieres usarlo hasta el ${day}, cancela más cerca de esa fecha: te avisamos 3 días antes.`
          : `You're on the free trial until ${day}: you haven't been charged for Pro yet. If you cancel now, Pro may end right away. To use it until ${day}, cancel closer to that date: we'll remind you 3 days before.`}</p>
      ) : (
        <p>{es
          ? `Si cancelas, no se te vuelve a cobrar.${renewsOn ? ` Pro sigue hasta el ${renewsOn}.` : ""}`
          : `If you cancel, you won't be charged again.${renewsOn ? ` Pro lasts until ${renewsOn}.` : ""}`}</p>
      )}
      <ul>
        <li>{es ? "Las imágenes y los stickers que pasen del límite y tu música quedan guardados 3 días; si vuelves a Pro, vuelven a su lugar." : "Images and stickers over the limit and your music are kept for 3 days; if you come back to Pro, they go back in place."}</li>
        {keepsPremium && <li>{es ? "Premium es tuyo para siempre: la insignia y los efectos se quedan." : "Premium is yours forever: the badge and effects stay."}</li>}
      </ul>
      <div className="pp-cancel__why" role="group" aria-label={es ? "¿Por qué? (opcional)" : "Why? (optional)"}>
        {WHY.map(w => <button key={w.k} type="button" className="sh-chip" aria-pressed={why === w.k} onClick={() => setWhy(why === w.k ? null : w.k)}>{es ? w.es : w.en}</button>)}
      </div>
      <div className="pp-cancel__row">
        <button type="button" className="pp-btn" onClick={() => decide("keep")}>{es ? "Seguir con Pro" : "Keep Pro"}</button>
        <button type="button" className="pp-btn" onClick={() => decide("portal")} disabled={busy}>{busy ? (es ? "Abriendo…" : "Opening…") : (es ? "Ir a administrar" : "Go to manage")}</button>
      </div>
    </section>
  );
}
