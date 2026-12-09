"use client";

// myLand Premium (2026-12-10) — «Probar antes de pagar» (maqueta 2). A free account of the Premium era can switch on
// everything in its editor; what is Premium only shows there. This bar says so and offers the two ways out:
// «Publicar sin ellas» (strip the Premium things from the editor too) or «Desbloquear · 3,99 USD».
import React from "react";
import { premiumChips, premiumPriceLabel, type PremiumUse } from "@/lib/premiumCore";
import { PremiumBadge } from "./PremiumBits";

export function PremiumUseBar({ use, onStrip, onUnlock, onClose }: {
  use: PremiumUse; onStrip: () => void; onUnlock: () => void; onClose: () => void;
}) {
  const chips = premiumChips(use);
  if (!chips.length) return null;
  return (
    <div className="ml-premuse" role="region" aria-label="Tu card usa cosas Premium">
      <PremiumBadge size={34} title={null} />
      <div className="ml-premuse__text">
        <b>Tu card usa cosas Premium</b>
        <div className="ml-premuse__chips">{chips.map(c => <span key={c}>{c}</span>)}</div>
      </div>
      <div className="ml-premuse__btns">
        <button type="button" className="ml-btn" onClick={() => {
          if (window.confirm("Se quitan de tu card los efectos Premium, los stickers y las imágenes de la sala. ¿Seguir?")) onStrip();
        }}>Publicar sin ellas</button>
        <button type="button" className="ml-prem__gel" onClick={onUnlock}>Desbloquear · {premiumPriceLabel()} USD</button>
      </div>
      <button type="button" className="ml-premuse__close" aria-label="Cerrar" onClick={onClose}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}
