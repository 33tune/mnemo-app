"use client";
/**
 * Personalizar's frame (2026-12-24): a list of sections, the same for every theme, each with what it has now; tapping one
 * opens its page, with what it changes in sight on top. PocketSettings builds the sections.
 */
import React from "react";
import { Icon } from "./pocketUi";

export type SecId = "tema" | "fondo" | "colores" | "iconos" | "detalles" | "privacidad";
export interface LookSec {
  id: SecId; label: string; /** What it has now. */ value: React.ReactNode; body: React.ReactNode;
  /** What is on top of its page: absent = the Inicio itself; null = nothing. */
  live?: React.ReactNode;
}

const S: Record<SecId, React.ReactNode> = {
  tema: <><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="M4 9.5h16M11 9.5v11" /></>,
  fondo: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4 3.5 2.6L16 12l4.5 4" /></>,
  colores: <><path d="M12 3.5s-6 6.2-6 10.4a6 6 0 0 0 12 0C18 9.7 12 3.5 12 3.5z" /><path d="M12 16.8a2.9 2.9 0 0 0 2.9-2.9" /></>,
  iconos: <><rect x="4" y="4" width="7" height="7" rx="2" /><circle cx="16.5" cy="7.5" r="3.5" /><path d="M7.5 13.5l3.7 6.5H3.8z" /><rect x="13" y="13" width="7" height="7" rx="3.5" /></>,
  detalles: <path d="M3.5 18.5l5-13 5 13M5.2 14h6.6M20.5 18.5v-7M20.5 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />,
  privacidad: <><rect x="5" y="10.5" width="14" height="10" rx="3" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14.5v2" /></>,
};
const SecIcon = ({ id }: { id: SecId }) => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{S[id]}</svg>
);

export function LookShell({ secs, at, setAt, trying, preview, onBack, onDone }: { secs: LookSec[]; /** The open page (kept by PocketOS: a new theme draws another tree). */ at: SecId | null; setAt: (id: SecId | null) => void; trying: boolean; preview: React.ReactNode; onBack: () => void; onDone: () => void }) {
  const cls = trying ? "pz pz--try" : "pz"; // room for «Aplicar» at the bottom
  const sec = secs.find(x => x.id === at);
  const head = (title: string, back: () => void) => (
    <div className="pz__head">
      <button type="button" className="pz__ic" onClick={back} aria-label="Volver"><Icon n="back" s={19} w={2.2} /></button>
      <h2 className="pz__title">{title}</h2>
      <button type="button" className="pz__done" onClick={onDone}>Listo</button>
    </div>
  );
  const phone = <div className="pz__live" aria-hidden="true" inert><div className="pz__phone">{preview}</div></div>;
  if (sec) return <div className={cls}>{head(sec.label, () => setAt(null))}{sec.live === undefined ? phone : sec.live}<div className="pz__page pk-set" key={at}>{sec.body}</div></div>;
  const rows = (list: LookSec[]) => (
    <div className="pz__list">
      {list.map(x => <button key={x.id} type="button" onClick={() => setAt(x.id)}><SecIcon id={x.id} /><b>{x.label}</b><span>{x.value}</span><Icon n="next" s={15} w={2.2} /></button>)}
    </div>
  );
  return (
    <div className={cls}>
      {head("Personalizar", onBack)}
      <div className="pz__page">
        <div className="pz__hero">{phone}</div>
        {rows(secs.filter(x => x.id !== "privacidad"))}
        {rows(secs.filter(x => x.id === "privacidad"))}
      </div>
    </div>
  );
}
