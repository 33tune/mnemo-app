"use client";
/**
 * Alma (MVP, 2026-12-11) — piezas compartidas: Layers, frecuencias en rayitas (sin números), el chip del título
 * junto al @ y la pestaña Alma del dorso de la card (pública).
 */
import React, { useEffect, useState } from "react";
import { ALMA_LAYERS, ALMA_STATS, ALMA_STAT_COLORS, RARITY_LABEL, almaLogro, almaRole, layerLabel, logroImg, roleImg } from "@/lib/almaCatalog";
import { loadAlmaPublic, useAlmaOn, useAlmaTitle, type AlmaPublic } from "@/lib/alma";

export function LayerBar({ layer, next }: { layer: number; next?: boolean }) {
  return (
    <div className="al-layers" aria-label={`Layer ${layerLabel(layer)} de ${ALMA_LAYERS}`} role="img">
      {Array.from({ length: ALMA_LAYERS }, (_, i) => (
        <i key={i} data-on={i < layer ? "" : undefined} data-next={next && i === layer ? "" : undefined} />
      ))}
    </div>
  );
}

/** Las 5 frecuencias: rayitas de color, nunca números. `up` = subió en el último día. */
export function Frequencies({ freq, up }: { freq: number[]; up?: boolean[] }) {
  return (
    <div className="al-freq" style={up ? undefined : { gridTemplateColumns: "62px 1fr" }}>
      {ALMA_STATS.map((s, i) => (
        <React.Fragment key={s}>
          <b data-no-i18n="">{s}</b>
          <span className="al-pips" style={{ "--c": ALMA_STAT_COLORS[i] } as React.CSSProperties} role="img" aria-label={`${s}: ${freq[i] ?? 0} de 5`}>
            {Array.from({ length: 5 }, (_, k) => <i key={k} data-on={k < (freq[i] ?? 0) ? "" : undefined} />)}
          </span>
          {up && <em data-up={up[i] ? "" : undefined}>{up[i] ? "subiendo" : "estable"}</em>}
        </React.Fragment>
      ))}
    </div>
  );
}

export function RoleTile({ id, eq, lock, isNew, onClick, label }: { id: string; eq?: boolean; lock?: boolean; isNew?: boolean; onClick?: () => void; label?: string }) {
  const style = { backgroundImage: `url(${roleImg(id)})` };
  const props = { className: "al-tile", style, "data-eq": eq ? "" : undefined, "data-lock": lock ? "" : undefined, "data-new": isNew ? "" : undefined };
  const inner = <>{lock && <i className="al-static" />}<i className="al-scan" /></>;
  return onClick
    ? <button type="button" {...props} onClick={onClick} aria-label={label}>{inner}</button>
    : <span {...props} role="img" aria-label={label}>{inner}</span>;
}

/** Chip del título junto al @ (Feed, muros, respuestas). Afuera de la caja del post. */
export function AlmaTitleChip({ userId }: { userId: string | null | undefined }) {
  const on = useAlmaOn();
  const id = useAlmaTitle(userId, on);
  const role = almaRole(id);
  if (!role) return null;
  return (
    <span className="al-rolechip" title={`${role.name} · ${role.family}`} data-no-i18n="">
      <i style={{ backgroundImage: `url(${roleImg(role.id)})` }} aria-hidden /><span>{role.name}</span>
    </span>
  );
}

/** Pestaña Alma del dorso de la card: lo que cualquiera ve de esa alma. */
export function AlmaBackTab({ userId }: { userId: string }) {
  const [a, setA] = useState<AlmaPublic | null | undefined>(undefined);
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadAlmaPublic(userId).then(v => { if (alive) setA(v); });
    return () => { alive = false; };
  }, [userId]);
  if (a === undefined) return <div className="al-backtab"><div className="al-empty">Sintonizando…</div></div>;
  if (!a) return <div className="al-backtab"><div className="al-empty">Esta alma no tiene señal.</div></div>;
  const role = almaRole(a.title);
  const logros = a.logros.map(almaLogro).filter(Boolean);
  const shown = tip ? almaLogro(tip) : null;
  return (
    <div className="al-backtab">
      <div className="al">
        <div className="al-card al-hero" style={{ padding: 12 }}>
          {role
            ? <span className="al-portrait" style={{ width: 92, height: 92, backgroundImage: `url(${roleImg(role.id)})` }}><i className="al-scan" /></span>
            : <span className="al-portrait al-portrait--none" style={{ width: 92, height: 92 }}><i className="al-static" style={{ opacity: .4 }} /></span>}
          <div style={{ minWidth: 0 }}>
            <div className="al-kicker" data-no-i18n="">LAYER {layerLabel(a.layer)}</div>
            <div className="al-title" style={{ fontSize: 22 }} data-no-i18n="">{role ? role.name : "· · ·"}</div>
            {role && <div className="al-sub">{role.family === "Secret" ? "Secreto" : role.family} · {RARITY_LABEL[role.rarity]}</div>}
            <LayerBar layer={a.layer} />
          </div>
        </div>
        <div className="al-card"><div className="al-h">Frecuencias</div><Frequencies freq={a.freq} /></div>
        {a.showcase.length > 0 && (
          <div className="al-card">
            <div className="al-h">Vitrina <span data-no-i18n="">{a.roles_n} roles</span></div>
            <div className="al-grid" style={{ "--n": 3 } as React.CSSProperties}>
              {a.showcase.map(id => <RoleTile key={id} id={id} label={almaRole(id)?.name} />)}
            </div>
          </div>
        )}
        <div className="al-card">
          <div className="al-h">Logros <span data-no-i18n="">{logros.length}</span></div>
          {logros.length ? (
            <>
              <div className="al-ach" style={{ "--n": 6 } as React.CSSProperties}>
                {logros.map(l => (
                  <button key={l!.id} type="button" onClick={() => setTip(tip === l!.id ? null : l!.id)} aria-label={l!.name}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logroImg(l!.id)} alt="" width={40} height={40} loading="lazy" />
                  </button>
                ))}
              </div>
              <p className="al-tip">{shown ? <><b>{shown.name}</b> · {shown.hint}</> : null}</p>
            </>
          ) : <p className="al-tip">Todavía ninguno.</p>}
        </div>
      </div>
    </div>
  );
}
