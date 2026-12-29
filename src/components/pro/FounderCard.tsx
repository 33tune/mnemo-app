"use client";
/**
 * Fundador en la Store (2026-12-29): 10 USD una sola vez: el nombre en dorado con la corona, y el borde de oro en los posts. No trae nada de
 * Premium ni de Pro (lo aclaran las preguntas y los términos). El número que se ve es el próximo libre de verdad (founder_status()).
 */
import React from "react";
import type { Lang } from "@/lib/i18n/lang";
import { FIRST_FOUNDERS, GoldName, GoldRing, PixelText, pad4 } from "@/components/badges/StatusTag";
import { NameBadges } from "@/components/badges/BadgeIcon";
import { PerkIcon } from "@/components/sales/Fox";
import { Px, StoreButton } from "@/components/pro/StoreParts";

export const founderPrice = (lang: Lang) => (lang === "es" ? "10 USD" : "$10");
export const founderCta = (lang: Lang, no: number | null) => (no ? (lang === "es" ? `Quiero el ${pad4(no)}` : `I want ${pad4(no)}`) : lang === "es" ? "Quiero ser Fundador" : "Become a Founder");

export const founderPerks = (lang: Lang, no: number | null): [string, string, string][] => (lang === "es"
  ? [["crown", "Tu nombre en dorado, con corona", "En el Feed, los muros y tu perfil"], ["posts", "Borde de oro en tus posts", "En los que publicas sin un tema"], ["lock", no ? `El ${pad4(no)}, tuyo para siempre` : "Tu número, para siempre", "Nadie más va a tener ese número"]]
  : [["crown", "Your name in gold, with a crown", "In the Feed, on walls and on your profile"], ["posts", "Gold border on your posts", "On the ones you post without a theme"], ["lock", no ? `${pad4(no)}, yours forever` : "Your number, forever", "Nobody else will ever have that number"]]);

export function FounderCard({ lang, handle, mine, next, open, busy, disabled, onBuy }: {
  lang: Lang; handle: string; mine: number | null; next: number | null; open: boolean; busy: string | null; disabled?: boolean; onBuy: () => void;
}) {
  const es = lang === "es", no = mine ?? next, left = !mine && next && next <= FIRST_FOUNDERS ? FIRST_FOUNDERS - next + 1 : 0;
  const row = (h: string, say: string, tone: string) => <div className="sto-mini"><p>{say}</p><span><i style={{ background: tone }} />@{h}</span></div>;
  return (
    <section className="sto-fd" id="fundador" aria-labelledby="sto-fd-t">
      <div className="sto-fd__art" aria-hidden>
        <i className="sto-rays" />
        <Px n="crown" s={208} className="sto-fd__crown" />
        <div className="sto-fd__no"><PixelText text={no ? pad4(no) : "#"} px={8} /></div>
      </div>
      <div className="sto-fd__txt">
        <h2 id="sto-fd-t">{es ? "Fundador" : "Founder"}</h2>
        <p className="sto-fd__lead">{es ? "Que se note quién estuvo desde el principio." : "Let everyone see who was here from the start."}</p>
        <ul className="sto-perks">{founderPerks(lang, no).map(([k, t, s]) => <li key={t}><PerkIcon k={k} size={20} /><span><b>{t}</b><small>{s}</small></span></li>)}</ul>
        <div className="sto-fd__buy">
          {mine ? <p className="sto-owned" data-kind="founder"><PerkIcon k="check" size={18} />{es ? `Ya es tuyo · ${pad4(mine)}` : `Already yours · ${pad4(mine)}`}</p>
            : open ? <StoreButton kind="founder" solid label={founderCta(lang, no)} sub={es ? `${founderPrice(lang)}, una sola vez` : `${founderPrice(lang)}, one time`} busy={busy} disabled={disabled} onClick={onBuy} />
            : <p className="sto-note">{es ? "Muy pronto" : "Coming soon"}</p>}
          {left > 0 && <p className="sto-fine">{es ? <>A los primeros {FIRST_FOUNDERS} les pasa un brillo por el nombre. <b>Quedan {left}.</b></> : <>The first {FIRST_FOUNDERS} get a shine across their name. <b>{left} left.</b></>}</p>}
        </div>
      </div>
      <div className="sto-fd__feed" aria-hidden>
        <p className="sto-fd__cap">{es ? "Así te ven en el Feed" : "How the Feed sees you"}</p>
        {row("mateo", es ? "qué escuchan hoy" : "what are you listening to", "#5b7cfa")}
        <div className="sto-mini" data-gold=""><GoldRing /><p>{es ? "llegué antes que todos" : "got here before everyone"}</p><span><i style={{ background: "#ff4f9a" }} /><GoldName no={no ?? 1}>@{handle}</GoldName><NameBadges arts={[`fd:${no ?? 1}`]} /></span></div>
        {row("vale", es ? "nuevo fondo en mi sala" : "new wallpaper in my room", "#39c6a0")}
      </div>
    </section>
  );
}
