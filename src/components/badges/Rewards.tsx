"use client";
/**
 * Premios por invitar (2026-12-29): el marco de los posts y la luz en el borde de la card. Los decide el nivel de Invitados que dice la base
 * (lib/badges.ts: `frameOf`, `withLight`); la persona solo los prende o los apaga acá. El Premium de los 20 lo da el admin al aprobar el nivel.
 */
import React from "react";
import { badgeDef, FIRE, FRAME_FROM, levelOf, LIGHT_FROM, type BadgeLook } from "@/lib/badges";
import { BadgeIcon } from "./BadgeIcon";

const vars = (lv: number) => ({ "--f1": FIRE[lv]?.[0], "--f2": FIRE[lv]?.[1], "--fi": `url(/insignias/fuego-${lv}.png)` }) as React.CSSProperties;
/** El borde, encima de la pieza. */
export const FireRing = ({ lv }: { lv: number }) => <span className="fire__ring" data-lv={lv} style={vars(lv)} aria-hidden />;
/** Las llamas, abajo de todo (desde los 10). Se mueven solo a la vista (`live`). */
export const FireFlames = ({ lv, live }: { lv: number; live?: boolean }) => (lv < LIGHT_FROM ? null : <span className="fire__flames" data-pa={live || undefined} style={vars(lv)} aria-hidden><i /></span>);

const LIST: { at: number; title: string; text: string }[] = [
  { at: 5, title: "Marco para tus posts", text: "Un borde naranja en el Feed" },
  { at: 10, title: "Marco con fuego + luz", text: "La luz recorre el borde de tu card" },
  { at: 20, title: "Fuego azul + Premium", text: "Marco y luz azules, y Premium de por vida" },
  { at: 50, title: "Fuego blanco", text: "Marco y luz blancos" },
  { at: 100, title: "Fuego dorado", text: "Marco y luz dorados" },
];
const STEPS = badgeDef("flame").steps!;

/** `count` = los que valen para el nivel; `waiting` = ya juntó más, pero 20, 50 y 100 se revisan. */
export function RewardsList({ count, waiting, look, onLook }: { count: number; waiting?: boolean; look: BadgeLook | undefined; onLook: (l: BadgeLook) => void }) {
  const mine = levelOf(STEPS, count), next = LIST.find(r => count < r.at)?.at;
  const Use = ({ k, label }: { k: "frame" | "light"; label: string }) => (
    <button type="button" className="rwd__use" aria-pressed={!!look?.[k]} onClick={() => onLook({ ...(look ?? { on: [] }), [k]: look?.[k] ? undefined : true })}>{label}</button>
  );
  return (
    <div className="rwds">{LIST.map(r => {
      const lv = levelOf(STEPS, r.at), got = mine >= lv, left = r.at - count;
      return (
        <div key={r.at} className="rwd" data-got={got || undefined}>
          <span className="rwd__art">
            <span className="rwd__post"><b /><b /><em /><FireFlames lv={lv} live={got} /><FireRing lv={lv} /></span>
            {lv >= LIGHT_FROM && <span className="rwd__card" style={vars(lv)}><u /><b /><b /><span className="rwd__run" aria-hidden><i /></span></span>}
          </span>
          <span className="rwd__txt"><b>{r.title}</b><small>{r.text}</small>
            {got && lv === FRAME_FROM ? <span className="rwd__n"><Use k="frame" label={look?.frame ? "Marco activado" : "Activar marco"} /></span>
              : got && lv === LIGHT_FROM ? <span className="rwd__n"><Use k="light" label={look?.light ? "Luz activada" : "Activar luz"} /></span>
              : <span className="rwd__n"><BadgeIcon art={`flame-${lv}`} size={16} />{got ? "Ya es tuyo" : waiting && r.at === next ? "Lo estamos revisando"
                : <><s><i style={{ width: `${(count / r.at) * 100}%`, background: FIRE[lv][0] }} /></s>{left === 1 ? "Falta 1" : `Faltan ${left}`}</>}</span>}
          </span>
        </div>
      );
    })}</div>
  );
}
