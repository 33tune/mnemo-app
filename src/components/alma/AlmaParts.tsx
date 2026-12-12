"use client";
/**
 * Alma — piezas compartidas: la máscara, las 5 stats, el chip del título junto al @ (con los poderes
 * equipados) y el bloque Alma del dorso de la card (arriba de los fragmentos, en la misma pestaña).
 */
import React, { useEffect, useState } from "react";
import {
  STATS, almaPower, almaStat, almaTitle, layerLabel, maskImg, placeImg, placeName, powerImg, titleImg, type Mood,
} from "@/lib/almaGame";
import { loadAlmaPublic, useAlmaBadge, useAlmaOn, type AlmaPublic, type AlmaStats } from "@/lib/alma";

/** La máscara (tu alma) flotando sobre el lugar donde estás. */
export function AlmaStage({ layer, mood, line, small, children }: { layer: number; mood: Mood; line?: string; small?: boolean; children?: React.ReactNode }) {
  return (
    <div className="al-stage" data-small={small ? "" : undefined} data-mood={mood}>
      <span className="al-stage__bg" style={{ backgroundImage: `url(${placeImg(layer)})` }} />
      <span className="al-stage__mask" style={{ backgroundImage: `url(${maskImg(mood)})` }} role="img" aria-label="Tu alma" />
      <i className="al-scan" />
      <span className="al-stage__place"><span data-no-i18n="">LAYER {layerLabel(layer)}</span> · <span>{placeName(layer)}</span></span>
      {line && <p className="al-say"><b data-no-i18n="">ECO</b>{line}</p>}
      {children}
    </div>
  );
}

/** Las 5 stats de tu alma: barras de 0 a 100. `min` marca la rayita del día cuidado; `low` titila. */
export function StatBars({ stats, min, low, small, desc }: { stats: AlmaStats | null; min?: number; low?: string | null; small?: boolean; desc?: boolean }) {
  return (
    <div className="al-stats" data-small={small ? "" : undefined}>
      {STATS.map(x => {
        const v = Math.max(0, Math.min(100, stats?.[x.id] ?? 0));
        const ok = min == null || v >= min;
        return (
          <div key={x.id} className="al-stat" style={{ "--c": x.color } as React.CSSProperties} data-low={x.id === low && !ok ? "" : undefined} data-ok={min != null && ok ? "" : undefined}>
            <div className="al-stat__row">
              <b data-no-i18n="">{x.name}</b>
              <span className="al-stat__bar" role="img" aria-label={`${x.name} ${v}`}>
                <i style={{ width: `${v}%` }} />
                {min != null && <em style={{ left: `${min}%` }} />}
              </span>
              <span className="al-stat__n" data-no-i18n="">{v}</span>
            </div>
            {desc && <small>{x.desc}</small>}
          </div>
        );
      })}
    </div>
  );
}

export function PowerIcon({ id, size = 18 }: { id: string; size?: number }) {
  const p = almaPower(id);
  if (!p) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="al-pw" src={powerImg(id)} alt="" title={p.name} width={size} height={size} loading="lazy" draggable={false} />;
}

/** Chip del título junto al @ (Feed, muros, respuestas), con sus poderes. Afuera de la caja del post. */
export function AlmaTitleChip({ userId }: { userId: string | null | undefined }) {
  const on = useAlmaOn();
  const b = useAlmaBadge(userId, on);
  const t = almaTitle(b?.title);
  if (!b || !t) return null;
  // «Espejo roto»: violeta solo de noche (21–6 h, hora de quien mira).
  const h = new Date().getHours();
  const fx = b.fx.filter(f => f !== "night" || h >= 21 || h < 6).join(" ");
  return (
    <span className="al-chip" data-fx={fx || undefined} title={t.name} data-no-i18n="">
      <i style={{ backgroundImage: `url(${titleImg(t.id)})` }} aria-hidden /><span>{t.name}</span>
      {b.powers.map(p => <PowerIcon key={p} id={p} size={13} />)}
    </span>
  );
}

/** El bloque Alma del dorso (cualquiera lo ve), arriba de los fragmentos. */
export function AlmaBack({ userId }: { userId: string }) {
  const [a, setA] = useState<AlmaPublic | null | undefined>(undefined);
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadAlmaPublic(userId).then(v => { if (alive) setA(v); });
    return () => { alive = false; };
  }, [userId]);
  if (!a) return null;
  const t = almaTitle(a.title);
  const s = almaStat(a.top);
  const vit = (a.vitrina.length ? a.vitrina : [a.title, ...a.equipped].filter(Boolean) as string[]).slice(0, 7);
  const tipName = tip ? (almaTitle(tip)?.name ?? almaPower(tip)?.name) : null;
  const tipDesc = tip ? almaPower(tip)?.desc : null;
  return (
    <div className="al-back">
      <AlmaStage layer={a.layer} mood="calm" small>
        <div className="al-back__who">
          {s && <div className="al-k" style={{ color: s.color }} data-no-i18n="">{s.name}</div>}
          <div className="al-back__title" data-no-i18n="" data-fx={a.fx.join(" ") || undefined}>{t ? t.name : "· · ·"}</div>
        </div>
        {a.equipped.length > 0 && <div className="al-back__pw">{a.equipped.map(p => <PowerIcon key={p} id={p} size={30} />)}</div>}
      </AlmaStage>
      {a.stats && <div className="al-back__stats"><StatBars stats={a.stats} small /></div>}
      {vit.length > 0 && (
        <div className="al-back__vit">
          <div className="al-back__h">Vitrina</div>
          <div className="al-vit">
            {vit.map(id => {
              const tt = almaTitle(id);
              return (
                <button key={id} type="button" onClick={() => setTip(tip === id ? null : id)} aria-label={tt?.name ?? almaPower(id)?.name}
                  data-kind={tt ? "title" : "power"} style={tt ? { backgroundImage: `url(${titleImg(id)})` } : undefined}>
                  {!tt && <PowerIcon id={id} size={44} />}
                  <em data-no-i18n={tt ? "" : undefined}>{tt ? tt.name : almaPower(id)?.name}</em>
                </button>
              );
            })}
          </div>
          {tipName && <p className="al-back__tip"><b data-no-i18n="">{tipName}</b>{tipDesc ? <> · {tipDesc}</> : null}</p>}
        </div>
      )}
    </div>
  );
}
