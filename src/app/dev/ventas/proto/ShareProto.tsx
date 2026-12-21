"use client";
/**
 * PROTOTIPO del aviso al compartir: la hoja REAL «¡Tu card está lista!» (CardReadySheet) dentro de un celular. En una
 * cuenta gratis, tocar «Copiar link para tu bio» copia igual y, arriba, sale un aviso chico que no bloquea nada
 * (se va solo a los 9 s). «Ver» abre el paywall de doble salida. En la app real sería un onCopy de la hoja; acá se
 * escucha el clic del botón para no tocar el componente.
 */
import React, { useEffect, useState } from "react";
import { CardReadySheet } from "@/components/explore/PhoneGuide";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { CloseGlyph } from "@/components/sales/SaleWindow";
import { SaleWindowDirect } from "./SaleWindowDirect";

export function ShareHint({ onSee, onClose }: { onSee: () => void; onClose: () => void }) {
  useEffect(() => { const t = window.setTimeout(onClose, 9000); return () => window.clearTimeout(t); }, [onClose]);
  return (
    <aside className="px-sharehint" role="status">
      <PremiumBadge size={26} title={null} />
      <span>Dale brillo holo e insignia verificada antes de compartir tu link</span>
      <button type="button" className="px-sharehint__go" onClick={onSee}>Ver</button>
      <button type="button" className="px-sharehint__x" onClick={onClose} aria-label="Cerrar"><CloseGlyph /></button>
    </aside>
  );
}

export function ShareProto() {
  const [open, setOpen] = useState(true);
  const [hint, setHint] = useState(false);
  const [sale, setSale] = useState(false);
  return (
    <div className="px-stage" data-no-i18n="">
      <div className="px-phone"
        onClickCapture={e => {
          const b = (e.target as HTMLElement).closest("button");
          if (b?.textContent?.startsWith("Copiar link")) setHint(true);
        }}>
        <div className="px-phone__room"><img src="/landing/ld-card-krystal.png" alt="" /></div>
        {open && <CardReadySheet handle="luna" onClose={() => setOpen(false)} />}
        {hint && !sale && <ShareHint onClose={() => setHint(false)} onSee={() => { setHint(false); setSale(true); }} />}
        {sale && <SaleWindowDirect reason="cardFx" detailsHref="/dev/ventas?p=pro&from=cardFx&plan=premium"
          preview={{ premium: false, pro: false, bundle: true, open: true, phone: true }} onClose={() => setSale(false)} />}
        {!open && <button type="button" className="px-btn px-btn--pink px-phone__again" onClick={() => { setOpen(true); setHint(false); }}>Volver a abrir la hoja</button>}
      </div>
      <p className="px-caption">Cuenta gratis · toca «Copiar link para tu bio»</p>
    </div>
  );
}
