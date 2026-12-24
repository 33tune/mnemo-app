"use client";
/**
 * Personalizar's frame (2026-12-24): the same 6 sections for every theme (PocketSettings builds them), one at a time, with
 * room to choose. Three ways of moving between them, to pick one:
 *  a = a sheet under the real Inicio (the phone itself is the preview), icon tabs at the bottom;
 *  b = a list of sections with what each one has now, and a full page for each;
 *  c = the sections always in sight on the left, the page on the right.
 */
import React, { useState } from "react";
import { Icon } from "./pocketUi";

export type LookUi = "a" | "b" | "c";
export type SecId = "tema" | "fondo" | "colores" | "iconos" | "detalles" | "visitas";
export interface LookSec { id: SecId; label: string; /** What it has now. */ value: React.ReactNode; body: React.ReactNode }

const S: Record<SecId, React.ReactNode> = {
  tema: <><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="M4 9.5h16M11 9.5v11" /></>,
  fondo: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4 3.5 2.6L16 12l4.5 4" /></>,
  colores: <><path d="M12 3.5s-6 6.2-6 10.4a6 6 0 0 0 12 0C18 9.7 12 3.5 12 3.500z" /><path d="M12 16.800a2.9 2.9 0 0 0 2.9-2.9" /></>,
  iconos: <><rect x="4" y="4" width="7" height="7" rx="2" /><circle cx="16.5" cy="7.5" r="3.5" /><path d="M7.5 13.500l3.7 6.500H3.800z" /><rect x="13" y="13" width="7" height="7" rx="3.5" /></>,
  detalles: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  visitas: <><circle cx="9" cy="8.5" r="3.3" /><path d="M3 19.500c.4-3.6 2.9-5.5 6-5.500s5.6 1.9 6 5.500M15.5 5.500a3.2 3.2 0 0 1 0 6M17.5 14.400c2 .7 3.2 2.4 3.5 5.1" /></>,
};
export const SecIcon = ({ id, s = 22 }: { id: SecId; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{S[id]}</svg>
);

export function LookShell({ ui, secs, start, preview, onBack, onDone }: {
  ui: LookUi; secs: LookSec[]; start?: SecId; preview: React.ReactNode; onBack: () => void; onDone: () => void;
}) {
  const [at, setAt] = useState<SecId | null>(start ?? (ui === "b" ? null : "tema"));
  const sec = secs.find(x => x.id === at);
  const head = (title: string, back: () => void) => (
    <div className="pz__head">
      <button type="button" className="pz__ic" onClick={back} aria-label="Volver"><Icon n="back" s={19} w={2.2} /></button>
      <h2 className="pz__title">{title}</h2>
      <button type="button" className="pz__done" onClick={onDone}>Listo</button>
    </div>
  );
  const live = <div className="pz__live" aria-hidden="true"><div className="pz__phone">{preview}</div></div>;
  const tabs = (vertical: boolean) => (
    <div className="pz__tabs" role="tablist" aria-label="Qué personalizar" aria-orientation={vertical ? "vertical" : "horizontal"}>
      {secs.map(x => <button key={x.id} type="button" role="tab" aria-selected={at === x.id} onClick={() => setAt(x.id)}><SecIcon id={x.id} /><span>{x.label}</span></button>)}
    </div>
  );
  const page = <div className="pz__page pk-set" key={at} role={ui === "b" ? undefined : "tabpanel"}>{sec?.body}</div>;
  if (ui === "a") return <div className="pz pz--a" data-pocket-bar="">{head(sec?.label ?? "", onBack)}{page}{tabs(false)}</div>;
  if (ui === "c") return <div className="pz pz--c">{head("Personalizar", onBack)}<div className="pz__cols">{tabs(true)}<div className="pz__main">{live}{page}</div></div></div>;
  if (sec) return <div className="pz pz--b">{head(sec.label, () => setAt(null))}{live}{page}</div>;
  return (
    <div className="pz pz--b">
      {head("Personalizar", onBack)}
      <div className="pz__page">
        <div className="pz__hero">{live}</div>
        <div className="pz__list">
          {secs.map(x => <button key={x.id} type="button" onClick={() => setAt(x.id)}><SecIcon id={x.id} /><b>{x.label}</b><span>{x.value}</span><Icon n="next" s={15} w={2.2} /></button>)}
        </div>
      </div>
    </div>
  );
}
