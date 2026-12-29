"use client";
/**
 * Piezas de la Store (2026-12-29): cada plan es un paquete coleccionable colgado en la pared de un local. Adentro, el @ de quien mira con la
 * insignia del plan puesta y la lista de lo que trae, con dibujos en píxeles (public/store/, se hacen con docs/store/iconos.py). El usuario
 * no quiso ver ahí las cosas de verdad achicadas (la card, el reproductor). Estilos: store.css.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n/lang";
import { GoldName, PixelText, pad4 } from "@/components/badges/StatusTag";
import { BadgeIcon } from "@/components/badges/BadgeIcon";
import { Fox, type FoxPose } from "@/components/sales/Fox";
import type { PerkKey } from "@/components/sales/salesCopy";
import { PETS } from "@/lib/pets";

export type Toy = "premium" | "pro" | "founder";

/** Un dibujo de 16 × 16, en grande y sin borronearse. */
export const Px = ({ n, s, className, style }: { n: string; s: number; className?: string; style?: React.CSSProperties }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/insignias/${n}.png`} alt="" width={s} height={s} draggable={false} className={`sto-px${className ? ` ${className}` : ""}`} style={style} />
);
/** Un renglón de lo que trae: su dibujo y qué es. `key` = para poner primero lo que la persona vino a buscar. */
export interface PackRow { key: string; icon: string; text: string; sub?: string }
export type PackNums = { images: number; stickers: number; proImages: number; proStickers: number; days: number };
const own = (n: string) => `/store/${n}.png`, bdg = (n: string) => `/insignias/${n}.png`;

/** Lo que trae cada plan, con números de verdad (salen de las constantes). `trial` = Premium viene con los días de Pro. */
export function packRows(toy: Toy, lang: Lang, n: PackNums, trial: boolean): PackRow[] {
  const es = lang === "es";
  if (toy === "premium") return [
    { key: "fx", icon: own("fx"), text: es ? "Holo, glitter y aura" : "Holo, glitter and aura" },
    { key: "deco", icon: own("pic"), text: es ? `${n.stickers} stickers y ${n.images} imágenes` : `${n.stickers} stickers, ${n.images} images` },
    { key: "views", icon: bdg("eye-2"), text: es ? "Contador de visitas" : "Visit counter" },
    { key: "posts", icon: own("pencil"), text: es ? "Posts con tu estilo" : "Posts in your style" },
    { key: "theme", icon: own("theme"), text: es ? "Temas e íconos" : "Themes and icons" },
    ...(trial ? [{ key: "trial", icon: bdg("star"), text: es ? `${n.days} días de Pro gratis` : `${n.days} days of Pro free` }] : []),
  ];
  if (toy === "pro") return [
    { key: "all", icon: bdg("gem"), text: es ? "Todo lo de Premium" : "Everything in Premium" },
    { key: "music", icon: own("note"), text: es ? "Tu música, con reproductor" : "Your music, with a player" },
    { key: "pets", icon: own("paw"), text: es ? `${PETS.length} mascotas` : `${PETS.length} pets` },
    { key: "room", icon: own("pic"), text: es ? `${n.proImages} imágenes y ${n.proStickers} stickers` : `${n.proImages} images, ${n.proStickers} stickers` },
    { key: "reach", icon: own("rocket"), text: es ? "Tus posts más arriba" : "Your posts higher up" },
    { key: "postx", icon: own("box"), text: es ? "Temas para tus posts" : "Themes for your posts" },
  ];
  return [
    { key: "crown", icon: bdg("crown"), text: es ? "Tu @ en dorado, con corona" : "Your @ in gold, with a crown" },
    { key: "posts", icon: own("ring"), text: es ? "Borde de oro en tus posts" : "Gold border on your posts" },
  ];
}
/** «Mis salas» y otras cosas que no entran en la lista: si vino por una de esas, igual sale primera. */
const EXTRA: Record<string, (es: boolean) => PackRow> = { studio: es => ({ key: "studio", icon: own("door"), text: es ? "Guarda tus salas" : "Save your rooms" }) };

/** El @ con la insignia del plan puesta: lo primero que se ve adentro de cada paquete. */
export function NamePlate({ toy, handle, no, size = 32 }: { toy: Toy; handle: string; no?: number | null; size?: number }) {
  return (
    <span className="sto-plate" data-kind={toy}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="sto-plate__pic" src="/mascot/fox-alert.webp" alt="" />
      {toy === "founder" ? <GoldName no={no ?? 1}>@{handle}</GoldName> : <b>@{handle}</b>}
      <BadgeIcon art={toy === "premium" ? "gem" : toy === "pro" ? "star" : "crown"} size={size} glow />
    </span>
  );
}

/** El brillo y la inclinación siguen al mouse: solo variables de CSS, sin volver a dibujar nada. */
function useTilt() {
  const ref = useRef<HTMLDivElement>(null), raf = useRef(0);
  const move = useCallback((e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const { clientX: x, clientY: y } = e;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const el = ref.current; if (!el) return;
      const r = el.getBoundingClientRect(), u = (x - r.left) / r.width, v = (y - r.top) / r.height;
      el.style.setProperty("--u", u.toFixed(3)); el.style.setProperty("--v", v.toFixed(3));
    });
  }, []);
  const out = useCallback(() => { cancelAnimationFrame(raf.current); ref.current?.style.removeProperty("--u"); ref.current?.style.removeProperty("--v"); }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { ref, onPointerMove: move, onPointerLeave: out };
}

export function Blister({ toy, name, lang, no, handle, rows, hl, sought, fox, side }: {
  toy: Toy; name: string; lang: Lang; no?: number | null; handle: string; rows: PackRow[]; hl?: PerkKey; sought?: string;
  /** Quién se asoma por arriba, y quién se apoya en la esquina. */ fox?: FoxPose; side?: FoxPose;
}) {
  const tilt = useTilt();
  // Lo que vino a buscar va primero (en Pro, después de «Todo lo de Premium»).
  const hit = hl ? rows.find(r => r.key === hl) ?? (toy === "pro" ? EXTRA[hl]?.(lang === "es") : undefined) : undefined;
  const list = hit ? [hit, ...rows.filter(r => r !== hit)].slice(0, Math.max(rows.length, 1)) : rows;
  return (
    <div className="sto-toy" data-toy={toy} {...tilt}>
      <div className="sto-toy__in">
        {fox && <Fox pose={fox} width={138} className="sto-toy__peek" eager />}
        <div className="sto-toy__card">
          <i className="sto-toy__foil" />
          <h2 className="sto-toy__name">{name}</h2>
          <div className="sto-toy__win">
            {toy === "founder" && <i className="sto-rays" />}
            <i className="sto-toy__glare" />
            <NamePlate toy={toy} handle={handle} no={no} />
            {toy === "founder" && no ? <span className="sto-toy__no"><PixelText text={pad4(no)} px={7} /></span> : null}
            <ul className="sto-pack">
              {list.map(r => (
                <li key={r.key} data-hl={r === hit || undefined} data-gift={r.key === "trial" || undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="sto-px" src={r.icon} alt="" width={24} height={24} />
                  <span>{r.text}</span>{r === hit && sought && <em>{sought}</em>}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <i className="sto-toy__slot" /><i className="sto-toy__peg" />
        {side && <Fox pose={side} width={104} className="sto-toy__fox" />}
      </div>
    </div>
  );
}

/** El cartelito del precio, enganchado en el riel como en un supermercado. */
export function PriceLabel({ amount, unit, per, was, off, lang }: { amount: string; unit: string; per: string; was?: string; off?: number; lang: Lang }) {
  return (
    <p className="sto-label">
      {was && <s title={lang === "es" ? "Precio normal" : "Regular price"}>{was}</s>}
      <b>{amount}</b>
      <span><i>{unit}</i>{per}</span>
      {!!off && <em>−{off}%</em>}
    </p>
  );
}

export function StoreButton({ kind, label, sub, busy, disabled, solid, onClick }: { kind: Toy; label: string; sub?: string; busy?: string | null; disabled?: boolean; /** El principal de la pantalla; los demás van en borde. */ solid?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="sto-btn" data-kind={kind} data-solid={solid || undefined} onClick={onClick} disabled={disabled || !!busy}>
      <span>{busy ?? label}</span>{!busy && sub && <small>{sub}</small>}
    </button>
  );
}

/** Cuánto falta de verdad para que el precio vuelva al de siempre. Vacío hasta que el navegador sabe la hora. */
export function useLeft(end: number): string | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const id = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(id); }, []);
  if (now === null || now >= end) return null;
  const m = Math.floor((end - now) / 60_000), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
  return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${Math.max(1, m)} min`;
}
