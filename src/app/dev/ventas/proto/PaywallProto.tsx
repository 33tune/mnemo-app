"use client";
/** PROTOTIPO: el paywall de doble salida con un selector de motivo y de estado de la cuenta. */
import React, { useState } from "react";
import type { SalePreview } from "@/components/sales/SaleWindow";
import type { SaleReason } from "@/components/sales/salesCopy";
import { SaleWindowDirect } from "./SaleWindowDirect";

const REASONS: [SaleReason, string][] = [
  ["cardFx", "Efectos de card"], ["stickers", "Stickers"], ["images", "Imágenes"], ["postDesign", "Diseño de post"],
  ["music", "Música (Pro)"], ["pets", "Mascotas (Pro)"], ["ad", "Anuncio de entrada"],
];
const STATES: [string, string, Omit<SalePreview, "phone">][] = [
  ["bundle", "Gratis (con 30 días de Pro)", { premium: false, pro: false, bundle: true }],
  ["premium", "Gratis (ya tuvo prueba)", { premium: false, pro: false, bundle: false }],
  ["pro", "Ya es Premium", { premium: true, pro: false, bundle: false }],
];

export function PaywallProto({ initialReason, initialState, phone }: { initialReason?: string; initialState?: string; phone: boolean }) {
  const [reason, setReason] = useState<SaleReason>((REASONS.find(r => r[0] === initialReason)?.[0]) ?? "cardFx");
  const [st, setSt] = useState(STATES.find(s => s[0] === initialState)?.[0] ?? "bundle");
  const [open, setOpen] = useState(true);
  const state = STATES.find(s => s[0] === st)![2];
  return (
    <div className="px-stage px-stage--dark" data-no-i18n="">
      <div className="px-controls">
        <label>Motivo <select value={reason} onChange={e => { setReason(e.target.value as SaleReason); setOpen(true); }}>
          {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Cuenta <select value={st} onChange={e => { setSt(e.target.value); setOpen(true); }}>
          {STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        {!open && <button type="button" className="px-btn px-btn--pink" onClick={() => setOpen(true)}>Abrir de nuevo</button>}
      </div>
      {open && <SaleWindowDirect key={`${reason}-${st}`} reason={reason} preview={{ ...state, open: true, phone, nums: { haveImages: 3, haveStickers: 3 } }}
        detailsHref={`/dev/ventas?p=pro&from=${reason}&plan=${state.premium ? "pro" : "premium"}`} onClose={() => setOpen(false)} />}
    </div>
  );
}
