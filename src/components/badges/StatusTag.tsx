"use client";
/**
 * Lo que da estatus al lado del @. Fundador («fd:7», lo manda la base) = su nombre en oro + la corona (la dibuja NameBadges); el número no sale
 * ahí porque ocupaba mucho. SIN CONECTAR (solo /dev/insignias?v=estatus): «top:1» = puesto de la semana entre los que invitan · «inv:12» = cuántas personas trajo.
 */
import React from "react";
import { badgeW, levelOf } from "@/lib/badges";

/** Cada número = 7 filas de 5 píxeles en binario. */
const G: Record<string, number[]> = {
  "0": [14, 27, 27, 27, 27, 27, 14],
  "1": [6, 14, 6, 6, 6, 6, 15],
  "2": [30, 3, 3, 14, 24, 24, 31],
  "3": [30, 3, 3, 14, 3, 3, 30],
  "4": [27, 27, 27, 31, 3, 3, 3],
  "5": [31, 24, 30, 3, 3, 27, 14],
  "6": [14, 24, 24, 30, 27, 27, 14],
  "7": [31, 3, 3, 6, 6, 12, 12],
  "8": [14, 27, 27, 14, 27, 27, 14],
  "9": [14, 27, 27, 15, 3, 3, 14],
  "#": [10, 10, 31, 10, 31, 10, 10],
};
/** Números en píxeles, como los dibujos de las insignias: solo en grande (chicos no se leen). `px` = lado de un píxel. */
export function PixelText({ text, px = 4 }: { text: string; px?: number }) {
  const cells = [...text].flatMap((ch, n) => (G[ch] ?? []).flatMap((r, y) => [16, 8, 4, 2, 1].flatMap((bit, i) => (r & bit ? [<rect key={`${n}-${y}-${i}`} x={n * 6 + i} y={y} width={1} height={1} />] : [])))), w = text.length * 6 - 1;
  return <svg className="pxt" width={w * px} height={7 * px} viewBox={`0 0 ${w} 7`} fill="currentColor" shapeRendering="crispEdges" aria-hidden>{cells}</svg>;
}
const TINTS = ["", "#ffb27a", "#ff9d52", "#ff6a55", "#6cc4ff", "#e6ecff", "#ff6bf0"];
export const INV_STEPS = [1, 5, 10, 20, 50, 100] as const;
export const pad4 = (n: number) => `#${String(n).padStart(4, "0")}`;
export const isTag = (a: string) => /^(fd|top|inv):\d+$/.test(a);
/** Cuánto ocupa, para que el pie de una pieza sepa qué entra. */
export const tagW = (a: string) => { const [k, n] = a.split(":"); return k === "fd" ? 17 : k === "top" ? 47 : k === "inv" ? n.length * 8 + badgeW("flame-3", 16) + 3 : 17; };

export function StatusTag({ tag }: { tag: string }) {
  const [k, s] = tag.split(":"), n = +s;
  if (k === "top") return <span className="stg stg-top" title={`Puesto ${n} de la semana`}>TOP {n}</span>;
  const lv = Math.max(1, levelOf(INV_STEPS, n));
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="stg stg-inv" data-lv={lv} style={{ color: TINTS[lv] }} title={`Invitó a ${n} personas`}><img src={`/insignias/flame-${lv}.png`} alt="" height={16} width={badgeW(`flame-${lv}`, 16)} draggable={false} />{s}</span>;
}

/** Los primeros 100 llevan un brillo que recorre su nombre. */
export const FIRST_FOUNDERS = 100;
/** El @ de un Fundador, en oro. `light` = va sobre un fondo claro (oro más oscuro, para que se lea). */
export function GoldName({ no, light, children }: { no: number; light?: boolean; children: React.ReactNode }) {
  return <span className="goldname" data-first={no <= FIRST_FOUNDERS || undefined} data-light={light || undefined}>{children}</span>;
}

/** El borde de oro de un Fundador, sobre su post. */
export const GoldRing = () => <i className="gold__ring" aria-hidden />;
/** El número de Fundador entre sus insignias, si lo tiene. */
export const founderNo = (arts?: readonly string[] | null) => { const t = arts?.find(a => a.startsWith("fd:")); return t ? +t.slice(3) : null; };
