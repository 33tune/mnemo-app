"use client";
/**
 * Piezas de la Store (2026-12-29): cada plan es un juguete coleccionable colgado en la pared de un local. El plástico es transparente a
 * propósito: se ve lo que trae, nada es sorpresa. Medidas fijas (300 × 400) y `--k` lo achica entero. Estilos: store.css.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n/lang";
import type { ProfileCardData } from "@/types";
import RetroPlayer from "@/components/pro/RetroPlayer";
import { DemoCard } from "@/components/pro/PlanShowcase";
import { PixelText, pad4 } from "@/components/badges/StatusTag";
import { Fox, PerkIcon, type FoxPose } from "@/components/sales/Fox";
import type { Perk, PerkKey } from "@/components/sales/salesCopy";
import { LIMITS } from "@/lib/proCore";
import { PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { PETS } from "@/lib/pets";

export type Toy = "premium" | "pro" | "founder";

/** Un dibujo de 16 × 16, en grande y sin borronearse. */
export const Px = ({ n, s, className, style }: { n: string; s: number; className?: string; style?: React.CSSProperties }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/insignias/${n}.png`} alt="" width={s} height={s} draggable={false} className={`sto-px${className ? ` ${className}` : ""}`} style={style} />
);
/** Una mascota quieta: el primer cuadro de su hoja. */
const PetStill = ({ id, s, style }: { id: string; s: number; style?: React.CSSProperties }) => (
  <i className="sto-pet" style={{ width: s, height: s, backgroundImage: `url(/pets/${id}.png)`, backgroundSize: `${s * (PETS.find(p => p.id === id)?.cols ?? 6)}px auto`, ...style }} />
);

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

export function Blister({ toy, name, lang, no, own, fox }: { toy: Toy; name: string; lang: Lang; no?: number | null; own?: ProfileCardData | null; /** Quién se asoma por arriba. */ fox?: FoxPose }) {
  const es = lang === "es", tilt = useTilt();
  const inside = toy === "premium" ? [es ? "insignia" : "badge", es ? "efectos de card" : "card effects", `${PREMIUM_PUBLISH.stickers} stickers`]
    : toy === "pro" ? [es ? "música" : "music", es ? `${PETS.length} mascotas` : `${PETS.length} pets`, es ? `${LIMITS.pro.images} imágenes` : `${LIMITS.pro.images} images`]
    : [es ? "corona" : "crown", es ? "nombre dorado" : "gold name", es ? "tu número" : "your number"];
  return (
    <div className="sto-toy" data-toy={toy} {...tilt}>
      <div className="sto-toy__in">
        {fox && <Fox pose={fox} width={138} className="sto-toy__peek" eager />}
        <div className="sto-toy__card">
          <i className="sto-toy__foil" />
          <h2 className="sto-toy__name">{name}</h2>
          <p className="sto-toy__in-list">{inside.map(x => <span key={x}>{x}</span>)}</p>
        </div>
        <i className="sto-toy__slot" /><i className="sto-toy__peg" />
        <div className="sto-toy__bubble" aria-hidden>
          {toy === "premium" ? <>
            <span className="sto-toy__demo"><DemoCard fx="holo" scale={0.545} lang={lang} own={own} /></span>
            <Px n="gem" s={80} style={{ right: 10, top: 18 }} />
            <Px n="heart-2" s={48} className="sto-cut" style={{ right: 58, bottom: 22, rotate: "-12deg" }} />
            <Px n="mic" s={48} className="sto-cut" style={{ right: 8, bottom: 48, rotate: "10deg" }} />
          </> : toy === "pro" ? <>
            <span className="sto-toy__pod"><RetroPlayer player={{ on: true, skin: "ipod", compact: false, loop: "one", tracks: [] }} owner="luna" /></span>
            <Px n="star" s={80} style={{ right: 16, top: 16 }} />
            <PetStill id="bat" s={72} style={{ right: 20, top: 98 }} />
            <PetStill id="mochi" s={72} style={{ right: 54, bottom: 4 }} />
          </> : <>
            <i className="sto-rays" />
            <Px n="crown" s={160} style={{ left: 48, top: 10 }} />
            <span className="sto-toy__no">{no ? <PixelText text={pad4(no)} px={5} /> : null}</span>
          </>}
          <i className="sto-toy__glare" />
        </div>
        {toy === "pro" && <Fox pose="music" width={112} className="sto-toy__fox" />}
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

export function Perks({ list, hl, sought }: { list: Perk[]; hl?: PerkKey; sought?: string }) {
  // Lo que vino a buscar va primero.
  const i = hl ? list.findIndex(p => p.key === hl) : -1, l = i > 0 ? [list[i], ...list.filter((_, k) => k !== i)] : list;
  return (
    <ul className="sto-perks">
      {l.map(p => <li key={p.key} data-hl={p.key === hl || undefined}><PerkIcon k={p.key} size={20} /><span><b>{p.text}</b><small>{p.sub}</small></span>{p.key === hl && sought && <em>{sought}</em>}</li>)}
    </ul>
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
