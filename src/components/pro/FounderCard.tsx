"use client";
/**
 * Fundador en la Store (2026-12-29): 10 USD una sola vez, solo estatus: el número al lado del @ y el borde de oro en los posts. No trae
 * nada de Premium ni de Pro, y lo dice. El número que se ve es el próximo libre de verdad (founder_status()).
 */
import React from "react";
import type { Lang } from "@/lib/i18n/lang";
import { GoldRing, PixelText, StatusTag, pad4 } from "@/components/badges/StatusTag";
import { HandCheck, PerkIcon, Sparkle } from "@/components/sales/Fox";

/** Los primeros llevan un brillo en la placa (StatusTag usa el mismo número). */
export const FIRST_FOUNDERS = 100;

export function FounderCard({ lang, handle, mine, next, open, busy, disabled, wanted, onBuy }: {
  lang: Lang; handle: string; mine: number | null; next: number | null; open: boolean; busy: string | null; disabled?: boolean; wanted?: boolean; onBuy: () => void;
}) {
  const es = lang === "es", no = mine ?? next, left = !mine && next && next <= FIRST_FOUNDERS ? FIRST_FOUNDERS - next + 1 : 0;
  const perks = es
    ? [["Tu número al lado de tu @", "En el Feed, los muros y tu perfil, antes que cualquier insignia"], ["Borde de oro en tus posts", "En los que publicas sin un tema"], ["Es tuyo para siempre", "Nadie más va a tener ese número"]]
    : [["Your number next to your @", "In the Feed, on walls and on your profile, before any badge"], ["Gold border on your posts", "On the ones you post without a theme"], ["Yours forever", "Nobody else will ever have that number"]];
  return (
    <article className="pf-card" id="fundador" aria-labelledby="pp-founder" data-wanted={wanted || undefined}>
      <div className="pf-show" aria-hidden>
        <div className="pf-no"><PixelText text={no ? pad4(no) : "#"} px={9} /></div>
        <p className="pf-hand">{mine ? (es ? "este es tu número" : "this is your number") : no ? (es ? "este todavía no es de nadie" : "nobody owns this one yet") : (es ? "tu número, para siempre" : "your number, forever")}</p>
        <div className="pf-post"><GoldRing /><p>{es ? "llegué antes que todos" : "got here before everyone"}</p>
          <span><i /><b>@{handle}</b>{no && <StatusTag tag={`fd:${no}`} />}</span></div>
      </div>
      <div className="pf-body">
        <h2 id="pp-founder">{es ? "Fundador" : "Founder"}</h2>
        <p className="pf-pitch">{es ? "Solo estatus. No trae funciones: para eso están Premium y Pro." : "Pure status. It adds no features: Premium and Pro are for that."}</p>
        <p className="pf-price"><b>{es ? "10 USD" : "$10"}</b><span>{es ? "una sola vez" : "one time"}</span></p>
        <ul className="pp-list pf-list">{perks.map(([t, s]) => <li key={t}><HandCheck className="pp-list__check" /><span className="pp-list__t"><b>{t}</b><small>{s}</small></span></li>)}</ul>
        {left > 0 && <p className="pf-left">{es ? <>Los primeros {FIRST_FOUNDERS} llevan un brillo en la placa. <b>Quedan {left}.</b></> : <>The first {FIRST_FOUNDERS} get a shine on their plate. <b>{left} left.</b></>}</p>}
        <div className="pp-plan__foot pf-foot">
          {mine ? <p className="pp-owned pf-owned"><PerkIcon k="check" size={18} />{es ? `Ya es tuyo · ${pad4(mine)}` : `Already yours · ${pad4(mine)}`}</p>
            : open ? <button type="button" className="sh-btn sh-btn--big pf-btn" onClick={onBuy} disabled={disabled || !!busy}>{!busy && <Sparkle className="sh-btn__spark" />}
              {busy ? <span>{busy}</span> : <span className="sh-btn__txt"><span>{no ? (es ? `Quiero el ${pad4(no)}` : `I want ${pad4(no)}`) : (es ? "Quiero mi número" : "I want my number")}</span><small>{es ? "10 USD · pago único, no se renueva" : "$10 · one payment, never renews"}</small></span>}</button>
            : <p className="pp-plan__note pf-soon">{es ? "Muy pronto" : "Coming soon"}</p>}
        </div>
      </div>
    </article>
  );
}
