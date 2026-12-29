"use client";
/** Una insignia (dibujo de 16×16) y las filas chicas donde sale: la card y al lado del @. Todo en píxeles del dibujo (--p). */
import React from "react";
import { StatusTag, founderNo, isTag, pad4 } from "./StatusTag";
import { FEED_BADGES, badgeDef, badgeGaps, badgeSize, badgeTip, badgeW, type BadgeId, type BadgeLook } from "@/lib/badges";

const TINT: Record<string, string> = { "flame-1": "#FF8A3D", "flame-2": "#FF8A3D", "flame-3": "#FF4A3D", "flame-4": "#4DB4FF", "flame-5": "#DCE6FF", "flame-6": "#FFC93D", plus: "#fff" };
/** Las de los planes brillan y sueltan chispas; las ganadas, solo resplandor. */
const PAID = ["gem", "star", "crown"];
const idOf = (art: string) => art.split("-")[0] as BadgeId;

/** `art` = el dibujo: «gem», «flame-3»… `label` = al pasar el mouse (o tocarla) dice cuál es. */
export function BadgeIcon({ art, size = 16, white, glow, label, tip }: { art: string; size?: number; white?: boolean; glow?: boolean; label?: boolean | "down"; tip?: string }) {
  const w = badgeW(art, size), src = `/insignias/${art}${white ? "-w" : ""}.png`, fx = glow && PAID.includes(art);
  const def = art === "plus" ? undefined : badgeDef(idOf(art)), alt = label && def ? tip ?? badgeTip(art) : "";
  return (
    <span className="bfx" data-glow={glow || undefined} data-tip={alt || undefined} data-down={label === "down" || undefined}
      style={{ width: w, height: size, "--t": white ? "rgba(255,255,255,.85)" : TINT[art] ?? def?.tint, "--u": `url(${src})`, "--p": `${size / 16}px`, "--d": `${PAID.indexOf(art) * 0.5}s` } as React.CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={w} height={size} draggable={false} />
      {fx && <><i className="bfx__shine" /><i className="bfx__spark" /><i className="bfx__spark bfx__spark--b" /></>}
    </span>
  );
}

/** El bloque de la card. */
export function CardBadges({ arts, look, selected }: { arts: readonly string[]; look?: Omit<BadgeLook, "on">; selected?: boolean }) {
  if (!arts.length) return null;
  const { gap, px, py } = badgeGaps(look), size = badgeSize(look);
  return (
    <div className="bdgcard" data-pill={!look?.noPill || undefined} data-sel={selected || undefined} style={{ gap, padding: `${py}px ${px}px` }}>
      {arts.map(a => <BadgeIcon key={a} art={a} size={size} white={look?.white} glow={!look?.noGlow} label />)}
    </div>
  );
}

/** Al lado del @ (Feed, muros, respuestas): hasta 3. Fundador («fd:7») = su corona; el número solo sale al pasar el mouse (ocupaba mucho). */
export function NameBadges({ arts, size = 16, down }: { arts: readonly string[]; size?: number; /** El nombre sale abajo (una barra pegada arriba). */ down?: boolean }) {
  return arts.length ? <span className="bdgname">{arts.slice(0, FEED_BADGES).map(a => a.startsWith("fd:") ? <BadgeIcon key={a} art="crown" size={size} glow label={down ? "down" : true} tip={`${badgeTip("crown")} ${pad4(founderNo([a])!)}`} /> : isTag(a) ? <StatusTag key={a} tag={a} /> : <BadgeIcon key={a} art={a} size={size} label={down ? "down" : true} />)}</span> : null;
}
