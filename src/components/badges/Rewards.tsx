"use client";
/**
 * Premios por invitar (propuesta, 2026-12-29): el marco de fuego para los posts y la luz de fuego en el borde de la card. Un solo dibujo que
 * cambia de color con el nivel de Invitados. Todavía solo se ven en /dev/insignias (`REWARDS_ON`): falta que la base diga quién los ganó.
 */
import React from "react";
import { levelOf, badgeDef } from "@/lib/badges";
import { BadgeIcon } from "./BadgeIcon";

export const REWARDS_ON = false;
/** Nivel de Invitados → sus dos colores. */
const FIRE: Record<number, [string, string]> = { 2: ["#FF9A3D", "#C2410C"], 3: ["#FF4A3D", "#FFB02E"], 4: ["#4DB4FF", "#7CF3FF"], 5: ["#DCE6FF", "#8C98D8"], 6: ["#FFC93D", "#FFF3B0"] };
export type FireLevel = 2 | 3 | 4 | 5 | 6;
const vars = (lv: FireLevel) => ({ "--f1": FIRE[lv][0], "--f2": FIRE[lv][1], "--fi": `url(/insignias/fuego-${lv}.png)` }) as React.CSSProperties;

/** El marco de un post: borde y llamitas abajo. Desde el nivel 3 se mueven y brilla; desde el 4, una luz lo recorre. */
export function FireFrame({ lv, children }: { lv: FireLevel; children: React.ReactNode }) {
  return <div className="fire" data-lv={lv} data-move={lv > 2 || undefined} data-run={lv > 3 || undefined} style={vars(lv)}>
    {children}<span className="fire__flames" aria-hidden><i /></span><span className="fire__ring" aria-hidden>{lv > 3 && <i />}</span></div>;
}
/** La luz que recorre el borde de la card, con su resplandor afuera. */
export function FireLight({ lv = 3, radius, children }: { lv?: FireLevel; radius: number; children: React.ReactNode }) {
  return <div className="firel" style={{ ...vars(lv), borderRadius: radius }}><span className="firel__glow" aria-hidden><i /></span>{children}<span className="firel__ring" aria-hidden><i /></span></div>;
}

const LIST: { at: number; title: string; text: string; lv: FireLevel; kind: "post" | "card" | "both" }[] = [
  { at: 5, title: "Marco de fuego", text: "Para tus posts en el Feed", lv: 2, kind: "post" },
  { at: 10, title: "Luz de fuego", text: "Recorre el borde de tu card. Tu marco se enciende", lv: 3, kind: "both" },
  { at: 20, title: "Fuego azul + Premium", text: "Marco y luz azules, y Premium de por vida", lv: 4, kind: "both" },
  { at: 50, title: "Fuego blanco", text: "Marco y luz blancos", lv: 5, kind: "both" },
  { at: 100, title: "Fuego dorado", text: "Marco y luz dorados", lv: 6, kind: "both" },
];
const MiniPost = () => <span className="rwd__post"><b /><b /><em /></span>;
const MiniCard = () => <span className="rwd__card"><u /><b /><b /></span>;

export function RewardsList({ count }: { count: number }) {
  return (
    <div className="rwds">{LIST.map(r => {
      const got = count >= r.at, left = r.at - count;
      return (
        <div key={r.at} className="rwd" data-got={got || undefined}>
          <span className="rwd__art">
            {r.kind !== "card" && <FireFrame lv={r.lv}><MiniPost /></FireFrame>}
            {r.kind !== "post" && <FireLight lv={r.lv} radius={9}><MiniCard /></FireLight>}
          </span>
          <span className="rwd__txt"><b>{r.title}</b><small>{r.text}</small>
            <span className="rwd__n"><BadgeIcon art={`flame-${levelOf(badgeDef("flame").steps!, r.at)}`} size={16} />{got ? "Ya es tuyo" : <><s><i style={{ width: `${(count / r.at) * 100}%`, background: FIRE[r.lv][0] }} /></s>{left === 1 ? "Falta 1" : `Faltan ${left}`}</>}</span></span>
        </div>
      );
    })}</div>
  );
}
