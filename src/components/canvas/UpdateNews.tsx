"use client";
/**
 * «Lo nuevo» (2026-12-29, pedido del usuario; antes contaba Pocket OS 2): una vez por navegador, a quien entra a su sala: las insignias, los
 * premios por invitar, Fundador y la Store. Sale antes que el anuncio de Navidad (que vuelve en la entrada siguiente): si no, nadie lo vería.
 */
import React, { useEffect, useRef } from "react";
import { BadgeIcon, NameBadges } from "@/components/badges/BadgeIcon";
import { GoldName } from "@/components/badges/StatusTag";
import { FOUNDER_ON } from "@/lib/payProvider";

export const UPDATE_NEWS_KEY = "mnemo_news_2026_12_29_badges";
export function updateNewsDue(): boolean { try { return !localStorage.getItem(UPDATE_NEWS_KEY); } catch { return false; } }
const markSeen = () => { try { localStorage.setItem(UPDATE_NEWS_KEY, "1"); } catch { /* blocked */ } };

export default function UpdateNews({ phone, handle, founder = FOUNDER_ON, onClose, onInvite, onStore }: {
  phone: boolean; handle: string; /** Fundador está a la venta. */ founder?: boolean; onClose: () => void; onInvite?: () => void; onStore: () => void;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => { markSeen(); onClose(); };
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const store = <button key="s" ref={onInvite ? undefined : btn} type="button" className={`ml-btn ml-btn--${onInvite ? "secondary" : "primary"}`} onClick={() => { close(); onStore(); }}>Ver la Store</button>;
  return (
    <div data-mnemo-ui="" data-export-skip="" className="ml won upn" data-desk={!phone || undefined} onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="won__box" role="dialog" aria-modal="true" aria-labelledby="mnemo-update-title">
        <button type="button" className="upn__x" aria-label="Cerrar" onClick={close}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
        </button>
        <div className="upn__names" aria-hidden>
          <span><b>@{handle}</b><NameBadges arts={["gem", "flame-3"]} size={24} /></span>
          {founder && <span><b><GoldName no={1}>@{handle}</GoldName></b><NameBadges arts={["crown"]} size={24} /></span>}
        </div>
        <h1 id="mnemo-update-title">Llegaron las insignias</h1>
        <p>Se ven en tu card y al lado de tu @ en el Feed.</p>
        <ul className="upn__list">
          <li><BadgeIcon art="flame-3" size={32} /><span><b>Invita y gana premios</b><small>5 invitados: un marco para tus posts. 10: fuego y luz en tu card.</small></span></li>
          {founder && <li><BadgeIcon art="crown" size={32} /><span><b>Hazte Fundador</b><small>Tu @ en dorado, con corona, para siempre. 10 USD una sola vez.</small></span></li>}
          <li><BadgeIcon art="gem" size={32} /><span><b>Estrenamos la Store</b><small>Todos los planes en un solo lugar, con lo que trae cada uno.</small></span></li>
        </ul>
        {onInvite && <button ref={btn} type="button" className="ml-btn ml-btn--primary" onClick={() => { close(); onInvite(); }}>Invitar con mi link</button>}
        {store}
      </div>
    </div>
  );
}
