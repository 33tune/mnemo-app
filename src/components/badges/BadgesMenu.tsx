"use client";
/** Menú de insignias (compu y celular): la fila que se ve, cómo se ve y la grilla para activarlas. */
import React, { useRef } from "react";
import { MlSegmented } from "@/ui/os";
import { FEED_BADGES, badgeStates, moveBadge, type BadgeAct, type BadgeId, type BadgeLook, type BadgeState, type BadgeStats } from "@/lib/badges";
import { BadgeIcon } from "./BadgeIcon";

const Switch = ({ on, set, label }: { on: boolean; set: () => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} className="ml-switch bdgs__sw" onClick={set}>{label}<span className="ml-switch__track" aria-hidden><span className="ml-switch__knob" /></span></button>
);

export function BadgesMenu({ stats, look, onLook, onAct }: { stats: BadgeStats; look: BadgeLook; onLook: (l: BadgeLook) => void; onAct: (a: BadgeAct) => void }) {
  const all = badgeStates(stats), have = new Map(all.filter(b => b.got).map(b => [b.id, b])), on = look.on.filter(id => have.has(id));
  const toggle = (id: BadgeId) => onLook({ ...look, on: on.includes(id) ? on.filter(x => x !== id) : [...on, id] });
  return (
    <div className="bdgs">
      <Strip on={on} have={have} look={look} onOrder={o => onLook({ ...look, on: o })} />
      <div className="bdgs__opts">
        <MlSegmented aria-label="Color" value={look.white ? "white" : "color"} onChange={v => onLook({ ...look, white: v === "white" || undefined })} options={[{ value: "color", label: "En color" }, { value: "white", label: "Blancas" }]} />
        <MlSegmented aria-label="Tamaño" value={look.size ?? "s"} onChange={v => onLook({ ...look, size: v === "s" ? undefined : v })} options={[{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }]} />
        <Switch label="Brillo" on={!look.noGlow} set={() => onLook({ ...look, noGlow: !look.noGlow || undefined })} />
        <Switch label="Fondo" on={!look.noPill} set={() => onLook({ ...look, noPill: !look.noPill || undefined })} />
      </div>
      <div className="bdgs__grid">
        {[...all].sort((a, b) => Number(b.got) - Number(a.got)).map(b => <Tile key={b.id} b={b} on={on.includes(b.id)} toggle={() => toggle(b.id)} onAct={onAct} />)}
        <div className="bdg bdg--own"><BadgeIcon art="plus" size={32} /><span className="bdg__txt"><b>Tu propia insignia</b><small>Con tu ícono y tu nombre</small></span><button type="button" className="bdg__btn" disabled>Muy pronto</button></div>
      </div>
    </div>
  );
}

/** La fila tal como se ve, y su orden: se arrastra (o ← → con el teclado). Las 3 primeras son las del Feed. */
function Strip({ on, have, look, onOrder }: { on: BadgeId[]; have: Map<BadgeId, BadgeState>; look: BadgeLook; onOrder: (o: BadgeId[]) => void }) {
  const row = useRef<HTMLDivElement>(null), drag = useRef<BadgeId | null>(null);
  const move = (e: React.PointerEvent) => {
    const id = drag.current; if (!id || !row.current) return;
    const mids = [...row.current.querySelectorAll<HTMLElement>("button")].filter(b => b.dataset.id !== id).map(b => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
    const from = on.indexOf(id), to = mids.filter(x => x < e.clientX).length;
    if (to !== from) onOrder(moveBadge(on, from, to));
  };
  return (
    <div className="bdgs__strip" ref={row} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      {on.length ? <>
        <span className="bdgs__feed" style={{ "--n": Math.min(FEED_BADGES, on.length) } as React.CSSProperties}>En el Feed</span>
        {on.map((id, i) => (
          <button key={id} type="button" data-id={id} aria-label={`${have.get(id)!.name}, lugar ${i + 1} de ${on.length}. Arrastra para cambiar el orden`}
            onPointerDown={e => { drag.current = id; e.currentTarget.setPointerCapture?.(e.pointerId); }}
            onKeyDown={e => { const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (d && i + d >= 0) { e.preventDefault(); onOrder(moveBadge(on, i, i + d)); } }}>
            <BadgeIcon art={have.get(id)!.art} size={24} white={look.white} glow={!look.noGlow} />
          </button>
        ))}
        {on.length > 1 && <small>Arrastra para ordenarlas</small>}
      </> : <small>Activa una insignia y aparece aquí y en tu card</small>}
    </div>
  );
}

function Tile({ b, on, toggle, onAct }: { b: BadgeState; on: boolean; toggle: () => void; onAct: (a: BadgeAct) => void }) {
  return (
    <div className="bdg" data-on={on || undefined} data-got={b.got || undefined}>
      <BadgeIcon art={b.art} size={32} glow={b.got} />
      <span className="bdg__txt">
        <b>{b.name}{!!b.level && <em>Nivel {b.level}</em>}</b><small>{b.review ? "Estamos revisando tu nivel nuevo" : b.desc}</small>
        {b.steps && <>
          <span className="bdg__bar"><s><i style={{ width: `${b.next ? Math.min(100, (b.value! / b.next) * 100) : 100}%`, background: b.tint }} /></s><u>{b.value!.toLocaleString("es")}{b.next ? ` / ${b.next.toLocaleString("es", { useGrouping: "always" } as never)}` : ""}</u></span>
          <span className="bdg__lv" role="img" aria-label={`Nivel ${b.level} de ${b.steps.length}`}>{b.steps.map((_, i) => <span key={i} data-s={i + 1 < b.level! ? "past" : i + 1 === b.level ? "now" : "next"}><BadgeIcon art={`${b.id}-${i + 1}`} size={16} /></span>)}</span>
        </>}
      </span>
      {b.got ? <button type="button" className="bdg__btn" aria-pressed={on} onClick={toggle}>{on ? "Activada" : "Activar"}</button>
        : b.act ? <button type="button" className="bdg__btn bdg__btn--go" onClick={() => onAct(b.act!.id)}>{b.act.label}</button> : null}
    </div>
  );
}
