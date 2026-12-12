"use client";
/**
 * Alma v5 — piezas compartidas: las barras (Vibe arriba, después las 7 stats), el chip del título junto al @ y el
 * bloque Alma del dorso de la card (cualquiera lo ve; en tu dorso, además, el botón a tu Alma).
 */
import React, { useEffect, useState } from "react";
import { GROUPS, STATS, VIBE, almaTitle, describeAlma, titleImg, type AlmaStats, type StatId } from "@/lib/almaGame";
import { almaPublicCached, loadAlmaPublic, openAlma, useAlmaBadge, useAlmaOn, type AlmaPublic } from "@/lib/alma";

const clamp = (v: number | undefined) => Math.round(Math.max(0, Math.min(100, v ?? 0)));

/** Tu número detrás de cada stat (los últimos 30 días), para tu Alma. */
function countText(id: StatId, c: Record<string, number>): string | null {
  const n = (k: string) => c[k] ?? 0;
  const per = (x: number) => (n("blogger") ? (x / n("blogger")).toFixed(1).replace(".", ",") : "0");
  switch (id) {
    case "blogger": return `${n("blogger")} posts`;
    case "replier": return `${n("replier")} respuestas`;
    case "friendly": return `${n("friendly")} likes y favoritos`;
    case "explorer": return `${n("explorer")} personas en 14 días`;
    case "reach": return c.in != null ? `vienen ${n("in")} · vas a ${n("out")}` : null;
    case "resonance": return `${per(n("resonance"))} por post`;
    case "buzz": return `${per(n("buzz"))} por post`;
  }
}

/** Vibe: la barra grande de arriba. */
export function VibeMeter({ v, prev }: { v: number | undefined; prev?: number }) {
  const x = clamp(v);
  const d = prev != null ? x - Math.round(prev) : 0;
  return (
    <div className="al-vibe" role="img" aria-label={`Vibe ${x}`}>
      <b data-no-i18n="">{VIBE.name}</b>
      <span className="al-vibe__bar"><i style={{ width: `${x}%` }} /></span>
      <span className="al-vibe__n" data-no-i18n="">{d >= 3 ? <i className="al-tr" data-tr="up" /> : d <= -3 ? <i className="al-tr" data-tr="down" /> : null}{x}</span>
    </div>
  );
}

/** Las 7 barras (las 4 de lo que haces y, separadas, las 3 de lo que generas). Con `counts` (tu Alma), tocar una
 *  muestra qué mide y tu número. `week` = las de hace ~1 semana (flechitas). */
export function StatRows({ stats, counts, week }: { stats: AlmaStats | null; counts?: Record<string, number>; week?: AlmaStats | null }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="al-rows">
      {GROUPS.map(g => (
        <div key={g.id} className="al-rows__g">
          {STATS.filter(s => s.group === g.id).map(s => {
            const v = clamp(stats?.[s.id]);
            const dv = week && week[s.id] != null ? v - Math.round(week[s.id]) : 0;
            const tr = dv >= 3 ? "up" : dv <= -3 ? "down" : null;
            const ct = counts ? countText(s.id, counts) : null;
            const row = (
              <>
                <b data-no-i18n="">{s.name}</b>
                <span className="al-row__bar" role="img" aria-label={`${s.name} ${v}`}><i style={{ width: `${v}%` }} /></span>
                <span className="al-row__n" data-no-i18n="">{tr && <i className="al-tr" data-tr={tr} title={tr === "up" ? "Subió esta semana" : "Bajó esta semana"} />}{v}</span>
                {counts && open === s.id && <small>{s.desc}{ct && <em data-no-i18n=""> · {ct}</em>}</small>}
              </>
            );
            return counts
              ? <button key={s.id} type="button" className="al-row" style={{ "--c": s.color } as React.CSSProperties} aria-expanded={open === s.id}
                  onClick={() => setOpen(open === s.id ? null : s.id)}>{row}</button>
              : <div key={s.id} className="al-row" style={{ "--c": s.color } as React.CSSProperties}>{row}</div>;
          })}
        </div>
      ))}
    </div>
  );
}

/** Chip del título junto al @ (Feed, muros, respuestas). Afuera de la caja del post. */
export function AlmaTitleChip({ userId }: { userId: string | null | undefined }) {
  const on = useAlmaOn();
  const t = almaTitle(useAlmaBadge(userId, on));
  if (!t) return null;
  return (
    <span className="al-chip" data-rare={t.tier === 4 ? "" : undefined} title={t.name} data-no-i18n="">
      <i style={{ backgroundImage: `url(${titleImg(t.id)})` }} aria-hidden /><span>{t.name}</span>
    </span>
  );
}

/** Un título como pin (imagen + nombre). */
export function TitlePin({ id, onClick, on }: { id: string; onClick?: () => void; on?: boolean }) {
  const t = almaTitle(id);
  if (!t) return null;
  return (
    <button type="button" className="al-pin" onClick={onClick} data-rare={t.tier === 4 ? "" : undefined} data-on={on ? "" : undefined} aria-label={t.name}>
      <i style={{ backgroundImage: `url(${titleImg(id)})` }} aria-hidden />
      <span data-no-i18n="">{t.name}</span>
    </button>
  );
}

/** El bloque Alma del dorso (cualquiera lo ve), arriba de los fragmentos. En tu dorso, el botón a tu Alma. */
export function AlmaBack({ userId, own, data }: { userId: string; own?: boolean; data?: AlmaPublic }) {
  const [a, setA] = useState<AlmaPublic | null | undefined>(() => data ?? almaPublicCached(userId));
  useEffect(() => {
    if (data) { setA(data); return; }
    let alive = true;
    setA(almaPublicCached(userId));
    void loadAlmaPublic(userId, f => { if (alive) setA(f); }).then(v => { if (alive) setA(v); });
    return () => { alive = false; };
  }, [userId, data]);
  if (a === null) return null;
  if (!a) return <div className="al-back al-back--wait" aria-busy="true"><div className="al-back__txt"><i className="al-sk" /><i className="al-sk al-sk--short" /></div><i className="al-sk al-sk--rows" /></div>;
  const d = describeAlma(a.stats);
  return (
    <div className="al-back">
      <div className="al-back__txt">
        <div className="al-back__k">Alma</div>
        <b data-no-i18n="">{d.lead}</b>
        <p>{d.text}</p>
      </div>
      <div className="al-back__stats">
        <VibeMeter v={a.stats?.vibe} />
        <StatRows stats={a.stats} />
      </div>
      {a.pins.length > 0 && (
        <div>
          <div className="al-back__k">Pines</div>
          <div className="al-pins">{a.pins.map(id => <TitlePin key={id} id={id} />)}</div>
        </div>
      )}
      {own && <button type="button" className="al-back__open" onClick={() => openAlma()}>Tus títulos y pines<span aria-hidden>›</span></button>}
    </div>
  );
}
