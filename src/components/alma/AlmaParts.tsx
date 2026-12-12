"use client";
/**
 * Alma v4 — piezas compartidas: la huella (la figura de 7 puntas), las barras de las stats, el chip del título junto
 * al @ y el bloque Alma del dorso de la card (cualquiera lo ve; en tu dorso, además, el botón a tu Alma).
 */
import React, { useEffect, useId, useState } from "react";
import { GROUPS, STATS, almaTitle, describeAlma, soulPath, soulPoint, titleImg, topStats, type AlmaStats } from "@/lib/almaGame";
import { loadAlmaPublic, openAlma, useAlmaBadge, useAlmaOn, type AlmaPublic } from "@/lib/alma";

/** La huella: Expression arriba, Influence abajo. `labels` = los nombres alrededor (versión grande). */
export function SoulShape({ stats, size, labels, ghost }: { stats: AlmaStats | null; size: number; labels?: boolean; ghost?: boolean }) {
  const id = useId().replace(/:/g, "");
  const c = size / 2;
  const r = size * (labels ? 0.31 : 0.44);
  const top = topStats(stats);
  const cols = [top[0].s.color, top[1].s.color, top[2].s.color];
  return (
    <svg className="al-soul" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Huella de Alma" data-ghost={ghost ? "" : undefined}>
      <defs>
        <radialGradient id={`${id}g`} cx="50%" cy="45%" r="62%">
          <stop offset="0" stopColor={cols[0]} />
          <stop offset=".65" stopColor={cols[1]} />
          <stop offset="1" stopColor={cols[2]} />
        </radialGradient>
        <filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={size / 26} /></filter>
      </defs>
      {[0.4, 0.7, 1].map(k => <circle key={k} cx={c} cy={c} r={r * k} fill="none" stroke="currentColor" strokeOpacity=".1" />)}
      {STATS.map((s, i) => { const [x, y] = soulPoint(i, r, c, c); return <line key={s.id} x1={c} y1={c} x2={x} y2={y} stroke="currentColor" strokeOpacity=".08" />; })}
      <path d={soulPath(stats, r, c, c)} fill={`url(#${id}g)`} filter={`url(#${id}b)`} opacity=".35" />
      <path d={soulPath(stats, r, c, c)} fill={`url(#${id}g)`} opacity=".85" />
      <path d={soulPath(stats, r, c, c)} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth={size > 150 ? 1.2 : 0.8} />
      {STATS.map((s, i) => {
        const v = Math.max(0, Math.min(100, stats?.[s.id] ?? 0)) / 100;
        const [x, y] = soulPoint(i, r * (0.12 + 0.88 * v), c, c);
        return <circle key={s.id} cx={x} cy={y} r={size > 150 ? 3 : 2} fill={s.color} stroke="#fff" strokeWidth={size > 150 ? 1 : 0.6} />;
      })}
      {labels && STATS.map((s, i) => {
        const [x, y] = soulPoint(i, r * 1.25, c, c);
        return <text key={s.id} x={x} y={y + 4} textAnchor="middle" fill={s.color} className="al-soul__lbl">{s.name}</text>;
      })}
    </svg>
  );
}

/** Las 7 barras (las 4 de lo que haces y, separadas, las 3 de lo que generas). Con `counts` (tu Alma), tocar una
 *  muestra qué mide y tu número de los últimos 30 días. */
export function StatRows({ stats, counts }: { stats: AlmaStats | null; counts?: Partial<Record<keyof AlmaStats, number>> }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="al-rows">
      {GROUPS.map(g => (
        <div key={g.id} className="al-rows__g">
          {STATS.filter(s => s.group === g.id).map(s => {
            const v = Math.round(Math.max(0, Math.min(100, stats?.[s.id] ?? 0)));
            const row = (
              <>
                <b data-no-i18n="">{s.name}</b>
                <span className="al-row__bar" role="img" aria-label={`${s.name} ${v}`}><i style={{ width: `${v}%` }} /></span>
                <span className="al-row__n" data-no-i18n="">{v}</span>
                {counts && open === s.id && <small>{s.desc}{counts[s.id] != null && <em data-no-i18n=""> · {counts[s.id]}</em>}</small>}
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
    <span className="al-chip" data-rare={t.rare ? "" : undefined} title={t.name} data-no-i18n="">
      <i style={{ backgroundImage: `url(${titleImg(t.id)})` }} aria-hidden /><span>{t.name}</span>
    </span>
  );
}

/** Un título como pin (imagen + nombre). */
export function TitlePin({ id, onClick, on }: { id: string; onClick?: () => void; on?: boolean }) {
  const t = almaTitle(id);
  if (!t) return null;
  return (
    <button type="button" className="al-pin" onClick={onClick} data-rare={t.rare ? "" : undefined} data-on={on ? "" : undefined} aria-label={t.name}>
      <i style={{ backgroundImage: `url(${titleImg(id)})` }} aria-hidden />
      <span data-no-i18n="">{t.name}</span>
    </button>
  );
}

/** El bloque Alma del dorso (cualquiera lo ve), arriba de los fragmentos. En tu dorso, el botón a tu Alma. */
export function AlmaBack({ userId, own, data }: { userId: string; own?: boolean; data?: AlmaPublic }) {
  const [a, setA] = useState<AlmaPublic | null | undefined>(data);
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    if (data) return;
    let alive = true;
    void loadAlmaPublic(userId).then(v => { if (alive) setA(v); });
    return () => { alive = false; };
  }, [userId, data]);
  if (!a) return null;
  const d = describeAlma(a.stats);
  const tt = almaTitle(tip);
  return (
    <div className="al-back">
      <div className="al-back__top">
        <SoulShape stats={a.stats} size={118} />
        <div className="al-back__txt">
          <div className="al-back__k">Alma</div>
          <b data-no-i18n="">{d.lead}</b>
          <p>{d.text}</p>
        </div>
      </div>
      <StatRows stats={a.stats} />
      {a.pins.length > 0 && (
        <div>
          <div className="al-back__k">Pines</div>
          <div className="al-pins">{a.pins.map(id => <TitlePin key={id} id={id} on={tip === id} onClick={() => setTip(tip === id ? null : id)} />)}</div>
          {tt && <p className="al-back__tip"><b data-no-i18n="">{tt.name}</b> · {tt.how}</p>}
        </div>
      )}
      {own && <button type="button" className="al-back__open" onClick={() => openAlma()}>Tus títulos y pines<span aria-hidden>›</span></button>}
    </div>
  );
}
