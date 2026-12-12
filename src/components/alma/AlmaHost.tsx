"use client";
/**
 * Alma v4 (2026-12-12) — tu Alma: tu huella, tus stats y tus títulos. Ventana en la compu (dos columnas), hoja en
 * el celular (pestañas Stats · Títulos). Se abre desde tu dorso («Tus títulos y pines») o desde el Dock de la compu.
 * Sin intro, sin sonidos, sin personaje: es una parte más de myLand.
 */
import React, { useEffect, useState } from "react";
import { MlSheet, MlWindow } from "@/ui/os";
import { TIERS, TITLES, almaTitle, describeAlma, titleImg, type AlmaTitle } from "@/lib/almaGame";
import { loadAlmaMe, markAlmaSeen, setAlmaPins, setAlmaTitle, useAlmaMe, type AlmaMe } from "@/lib/alma";
import { StatRows, TitlePin, VibeMeter } from "./AlmaParts";

type Tab = "stats" | "titles";
type Filter = "all" | "have" | "missing";

function Head({ me }: { me: AlmaMe }) {
  const d = describeAlma(me.stats);
  const t = almaTitle(me.title);
  return (
    <div className="al-head">
      <b className="al-head__lead" data-no-i18n="">{d.lead}</b>
      <p className="al-head__txt">{d.text}</p>
      {t && <span className="al-head__title">Al lado de tu @: <b data-no-i18n="">{t.name}</b></span>}
    </div>
  );
}

function Stats({ me }: { me: AlmaMe }) {
  return (
    <div className="al-card">
      <VibeMeter v={me.stats.vibe} prev={me.week?.vibe} />
      <StatRows stats={me.stats} counts={me.counts} week={me.week} />
      <p className="al-fade">Cuentan los últimos 30 días: si dejas de usar myLand, bajan.</p>
    </div>
  );
}

const Pips = ({ tier }: { tier: number }) => (
  <span className="al-pips" data-tier={tier} aria-label={TIERS[tier as 1]}>{[1, 2, 3, 4].map(i => <i key={i} data-on={i <= tier ? "" : undefined} />)}</span>
);

function Titles({ me, onPick }: { me: AlmaMe; onPick: (id: string) => void }) {
  const [f, setF] = useState<Filter>("all");
  const have = new Set(me.titles);
  const list = TITLES.filter(t => f === "all" || (f === "have") === have.has(t.id))
    .sort((a, b) => Number(have.has(b.id)) - Number(have.has(a.id)) || a.tier - b.tier);
  const unseen = new Set(me.unseen);
  useEffect(() => {
    if (!me.unseen.length) return;
    const t = setTimeout(() => void markAlmaSeen(me.unseen), 2500);
    return () => clearTimeout(t);
  }, [me.unseen]);
  return (
    <>
      <div className="al-card">
        <div className="al-h">Pines<span data-no-i18n="">{me.pins.length} / {me.pinMax}</span></div>
        {me.pins.length
          ? <div className="al-pins">{me.pins.map(id => <TitlePin key={id} id={id} onClick={() => onPick(id)} />)}</div>
          : <p className="al-p">Elige qué títulos mostrar en el dorso de tu card.</p>}
      </div>
      <div className="al-h al-h--out">Títulos<span data-no-i18n="">{me.titles.length} / {TITLES.length}</span></div>
      <div className="al-seg" role="tablist">
        {([["all", "Todos"], ["have", "Tengo"], ["missing", "Me faltan"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={f === k} onClick={() => setF(k)}>{l}</button>
        ))}
      </div>
      <div className="al-grid">
        {list.map(t => {
          const got = have.has(t.id);
          const p = !got && t.need ? Math.min(1, (me.progress[t.id] ?? 0) / t.need) : 0;
          return (
            <button key={t.id} type="button" className="al-tile" data-got={got ? "" : undefined} data-rare={t.tier === 4 ? "" : undefined} onClick={() => onPick(t.id)}>
              <i style={{ backgroundImage: `url(${titleImg(t.id)})` }} aria-hidden />
              {unseen.has(t.id) && <em className="al-tile__new">Nuevo</em>}
              {me.title === t.id && <em className="al-tile__use">En tu @</em>}
              <b data-no-i18n="">{t.name}</b>
              <Pips tier={t.tier} />
              {got ? <small>{me.pins.includes(t.id) ? "En tus pines" : "Conseguido"}</small> : <small>{t.how}</small>}
              {!got && p > 0 && <span className="al-tile__bar"><span style={{ width: `${p * 100}%` }} /></span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Un título: cómo se consigue y, si lo tienes, usarlo al lado del @ o ponerlo en tus pines. */
function TitleDetail({ me, t, onClose }: { me: AlmaMe; t: AlmaTitle; onClose: () => void }) {
  const got = me.titles.includes(t.id);
  const using = me.title === t.id;
  const pinned = me.pins.includes(t.id);
  const full = !pinned && me.pins.length >= me.pinMax;
  const cur = me.progress[t.id] ?? 0;
  return (
    <div className="al-detail" role="dialog" aria-modal="true" aria-label={t.name} onClick={onClose} data-mnemo-ui="" data-export-skip="">
      <div className="al-detail__box" onClick={e => e.stopPropagation()}>
        <i className="al-detail__img" data-got={got ? "" : undefined} style={{ backgroundImage: `url(${titleImg(t.id)})` }} aria-hidden />
        <b className="al-detail__name" data-rare={t.tier === 4 ? "" : undefined} data-no-i18n="">{t.name}</b>
        <span className="al-detail__tier"><Pips tier={t.tier} />{TIERS[t.tier]}</span>
        <p className="al-detail__how">{t.how}</p>
        {!got && t.need && (
          <div className="al-detail__prog">
            <span className="al-tile__bar"><span style={{ width: `${Math.min(1, cur / t.need) * 100}%` }} /></span>
            <small data-no-i18n="">{Math.min(cur, t.need)} / {t.need}</small>
          </div>
        )}
        {got ? (
          <div className="al-detail__btns">
            <button type="button" className="al-btn" onClick={() => { void setAlmaTitle(using ? null : t.id); onClose(); }}>
              {using ? "Quitar de al lado de mi @" : "Usar al lado de mi @"}
            </button>
            <button type="button" className="al-btn" data-sec="" disabled={full}
              onClick={() => { void setAlmaPins(pinned ? me.pins.filter(x => x !== t.id) : [...me.pins, t.id]); onClose(); }}>
              {pinned ? "Quitar de mis pines" : full ? "Tus pines están llenos" : "Poner en mis pines"}
            </button>
          </div>
        ) : <p className="al-p">Todavía no lo tienes.</p>}
        <button type="button" className="al-link" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}

/** Tu Alma (ventana en la compu, hoja en el celular). */
export function AlmaHost({ open, onClose, phone, startTab = "stats" }: { open: boolean; onClose: () => void; phone: boolean; startTab?: Tab }) {
  const me = useAlmaMe(true);
  const [tab, setTab] = useState<Tab>(startTab);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { if (open) { setTab(startTab); void loadAlmaMe(true); } else setPick(null); }, [open, startTab]);
  if (!open) return null;
  const t = almaTitle(pick);
  const empty = <div className="al"><div className="al-empty">Cargando…</div></div>;
  return (
    <>
      {phone ? (
        <MlSheet open onClose={onClose} title="Alma" detents={[0.94]} initialDetent={0} doneLabel="Cerrar" modal>
          {!me ? empty : (
            <div className="al">
              <Head me={me} />
              <div className="al-seg" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "stats"} onClick={() => setTab("stats")}>Stats</button>
                <button type="button" role="tab" aria-selected={tab === "titles"} onClick={() => setTab("titles")}>
                  Títulos{me.unseen.length > 0 && <span className="al-dot" aria-label="nuevos" />}
                </button>
              </div>
              {tab === "stats" ? <Stats me={me} /> : <Titles me={me} onPick={setPick} />}
            </div>
          )}
        </MlSheet>
      ) : (
        <MlWindow title="Alma" onClose={onClose} size="xl" z={2147481400}
          x={typeof window !== "undefined" ? Math.max(8, Math.round(window.innerWidth / 2 - 450)) : 80} y={40} origin="85% 120%"
          height={typeof window !== "undefined" ? Math.max(420, window.innerHeight - 150) : undefined}>
          {!me ? empty : (
            <div className="al al--wide">
              <div className="al-col"><Head me={me} /><Stats me={me} /></div>
              <div className="al-col"><Titles me={me} onPick={setPick} /></div>
            </div>
          )}
        </MlWindow>
      )}
      {me && t && <TitleDetail me={me} t={t} onClose={() => setPick(null)} />}
    </>
  );
}

/** Lo que el ícono del Dock de la compu necesita: tu título y cuántos títulos nuevos hay. */
export function useAlmaDock(on: boolean) {
  const me = useAlmaMe(on);
  if (!on) return undefined;
  return { img: me?.title ? titleImg(me.title) : null, badge: me?.unseen.length ?? 0 };
}
