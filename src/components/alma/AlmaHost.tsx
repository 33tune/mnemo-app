"use client";
/**
 * Alma v2 (2026-12-11) — el juego. Ventana en la compu, hoja en el celular; la primera vez, la intro a pantalla
 * completa (Eco te presenta tus 5 stats). Encima: las cartas del día, la bifurcación de títulos y la ceremonia
 * de lo nuevo (lugar, título, poder). Ver src/lib/almaGame.ts (las reglas) y docs/alma/screens/v2.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MlSheet, MlWindow } from "@/ui/os";
import {
  ALMA_CFG, ALMA_LAYERS, CARDS, CARD_BACK, POWERS, RARITY, SECRETS, STATS, almaCard, almaPower, almaSecret, almaStat,
  almaTitle, cardFront, ecoLine, layerLabel, maskImg, placeImg, placeName, powerImg, titleImg, type Mood,
} from "@/lib/almaGame";
import {
  almaBlip, chooseAlmaTitle, equipAlma, loadAlmaMe, markAlmaSeen, pickAlmaCard, rerollAlma, setAlmaTitle, setAlmaVitrina, startAlma,
  useAlmaMe, type AlmaMe, type AlmaState,
} from "@/lib/alma";
import { AlmaStage, PowerIcon, StatBars } from "./AlmaParts";

type View = "home" | "titles" | "powers" | "vitrina";
const seedOf = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);

// ── Intro: un portal. Mantienes apretado para sintonizar, aparece tu alma y tocas sus 5 señales ─────────────────
const HOLD_MS = 1600;

function AlmaIntro({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<"tune" | "wake" | "signals">("tune");
  const [charge, setCharge] = useState(0);
  const [lit, setLit] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const holding = useRef(false);
  const raf = useRef(0);
  const last = useRef(0);
  const chargeRef = useRef(0);
  // Cargar mientras se aprieta; si suelta, se descarga (el doble de rápido).
  const loop = (t: number) => {
    const dt = last.current ? t - last.current : 16;
    last.current = t;
    const next = Math.max(0, Math.min(1, chargeRef.current + (holding.current ? dt / HOLD_MS : -dt / (HOLD_MS / 2))));
    chargeRef.current = next;
    setCharge(next);
    if (next >= 1) {
      holding.current = false; almaBlip("reveal"); setPhase("wake");
      window.setTimeout(() => setPhase("signals"), 1400);
      return;
    }
    if (next > 0 || holding.current) raf.current = requestAnimationFrame(loop);
    else last.current = 0;
  };
  const press = (on: boolean) => {
    if (phase !== "tune") return;
    if (on && !holding.current) almaBlip();
    holding.current = on;
    cancelAnimationFrame(raf.current);
    last.current = 0;
    raf.current = requestAnimationFrame(loop);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const tap = (id: string) => {
    setSel(id);
    if (!lit.includes(id)) { almaBlip(lit.length === STATS.length - 1 ? "reveal" : "blip"); setLit(l => [...l, id]); }
  };
  const enter = async () => {
    if (busy) return;
    setBusy(true);
    const r = await startAlma();
    setBusy(false);
    if (r) { almaBlip("reveal"); onDone(); }
  };
  const all = lit.length === STATS.length;
  const s = almaStat(sel);
  return (
    <div className="al-portal" data-phase={phase} role="dialog" aria-modal="true" aria-label="Alma" data-mnemo-ui="" data-export-skip=""
      style={{ "--q": charge } as React.CSSProperties}>
      <span className="al-portal__noise" />
      <div className="al-vn__top"><span className="al-k" data-no-i18n="">ALMA · LAYER 00</span><button type="button" className="al-vn__x" onClick={onClose}>Cerrar</button></div>
      <div className="al-portal__mid">
        <div className="al-portal__ring">
          <i className="al-portal__r1" /><i className="al-portal__r2" /><i className="al-portal__r3" />
          <svg className="al-portal__arc" viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="47" pathLength={100} style={{ strokeDashoffset: 100 - charge * 100 }} /></svg>
          {phase === "tune"
            ? <button type="button" className="al-portal__core" aria-label="Mantén apretado para sintonizar"
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); press(true); }} onPointerUp={() => press(false)} onPointerCancel={() => press(false)}
                onKeyDown={e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(true); } }}
                onKeyUp={e => { if (e.key === " " || e.key === "Enter") press(false); }}
                onContextMenu={e => e.preventDefault()}>
                <span className="al-portal__dot" />
              </button>
            : <span className="al-portal__mask" style={{ backgroundImage: `url(${maskImg(all ? "happy" : phase === "wake" ? "surprised" : "calm")})` }} role="img" aria-label="Tu alma" />}
          {phase === "signals" && STATS.map((x, i) => {
            const a = (i / STATS.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <button key={x.id} type="button" className="al-portal__node" data-on={lit.includes(x.id) ? "" : undefined} aria-pressed={sel === x.id}
                style={{ "--c": x.color, left: `${50 + Math.cos(a) * 50}%`, top: `${50 + Math.sin(a) * 50}%`, animationDelay: `${i * 0.12}s` } as React.CSSProperties}
                onClick={() => tap(x.id)}>
                <span data-no-i18n="">{x.name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="al-portal__foot">
        {phase === "tune" && <p className="al-portal__hint">{charge > 0 ? "Sintonizando…" : "Mantén apretado para sintonizar"}</p>}
        {phase === "wake" && <p className="al-portal__hint">Te encontré.</p>}
        {phase === "signals" && (
          <>
            <p className="al-portal__line">
              {s ? <><b data-no-i18n="" style={{ color: s.color }}>{s.name}</b> {s.desc}</> : "Esta máscara es tu alma. Tiene 5 señales: tócalas."}
            </p>
            <div className="al-portal__count" data-no-i18n="">{STATS.map(x => <i key={x.id} data-on={lit.includes(x.id) ? "" : undefined} style={{ "--c": x.color } as React.CSSProperties} />)}</div>
            {all
              ? <>
                  <p className="al-portal__fine">Si las cuidas, viajas más hondo. Si no, bajan solas.</p>
                  <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" disabled={busy} onClick={() => void enter()}>{busy ? "Conectando…" : "Despertarla"}</button>
                </>
              : <button type="button" className="al-portal__skip" onClick={() => void enter()} disabled={busy}>Saltar</button>}
          </>
        )}
      </div>
    </div>
  );
}

// ── Inicio ────────────────────────────────────────────────────────────────────────────────────────────────────
function Home({ me, wide, go, onCards, onFork }: { me: AlmaMe; wide: boolean; go: (v: View) => void; onCards: () => void; onFork: () => void }) {
  const top = almaStat(me.top)!;
  const title = almaTitle(me.title);
  const card = almaCard(me.pick);
  const hint = almaSecret(me.hint);
  const nextLayer = Math.min(ALMA_LAYERS, me.layer + 1);
  const totalSlots = Math.max(me.slots, ALMA_CFG.slots.base + ALMA_CFG.slots.at.length + (me.pro ? ALMA_CFG.slots.pro : 0));
  const lockLabel = (i: number) => {
    const at = ALMA_CFG.slots.at.filter(l => l > me.layer);
    const k = i - me.slots;
    return k < at.length ? `Layer ${layerLabel(at[k])}` : "Pro";
  };
  const stage = <AlmaStage layer={me.layer} mood={me.mood} line={ecoLine(me.mood, seedOf(me.day) + me.layer, me.low)} />;
  const who = (
    <div className="al-who">
      <div style={{ minWidth: 0 }}>
        <div className="al-k" style={{ color: top.color }}>Tu stat más alta · <span data-no-i18n="">{top.name}</span></div>
        <h3 data-no-i18n="">{title ? title.name : "Sin título"}</h3>
        <small>Tu título junto a tu @</small>
      </div>
      <button type="button" className="al-link" onClick={() => go("titles")}>Títulos <span data-no-i18n="">{me.titles.length}</span> ›</button>
    </div>
  );
  const signal = (
    <div className="al-card">
      <div className="al-h">Tus stats <span>{me.cared ? "alma cuidada hoy" : <><span data-no-i18n="">{me.care} / {me.careNeed}</span> en <span data-no-i18n="">{me.careMin}</span> o más</>}</span></div>
      <StatBars stats={me.stats} min={me.careMin} low={me.low} desc={!me.cared} />
      <p className="al-p">{me.cared
        ? <>Hoy cuidaste tu alma: Eco te dejó un <b>fragmento</b>. Mañana a las 6:00 empieza otro día.</>
        : <>Si <b data-no-i18n="">{me.careNeed}</b> de tus 5 stats llegan a la rayita, tu alma queda cuidada por hoy = un <b>fragmento</b>. Si no las cuidas, bajan solas.</>}</p>
    </div>
  );
  const cards = (
    <div className="al-card al-tx">
      {card
        ? <span className="al-tx__one" style={{ backgroundImage: `url(${cardFront(card)})` }} />
        : <span className="al-tx__fan"><i /><i /><i /></span>}
      <div>
        <div className="al-k al-k--gold">Transmisión del día</div>
        {card
          ? <><b>{card.name}</b><p className="al-p">{card.desc}</p></>
          : <><b>3 cartas te esperan<span className="al-dot" /></b><p className="al-p">Elige una. Dura hasta las 6:00.</p></>}
      </div>
      <button type="button" className="al-btn" data-sec={card ? "" : undefined} onClick={onCards}>{card ? "Ver" : "Abrir"}</button>
    </div>
  );
  const travel = me.pending ? (
    <div className="al-card al-fork-cta">
      <div className="al-k al-k--gold">Bifurcación</div>
      <b>Dos títulos te esperan. Elige uno: el otro se pierde.</b>
      <button type="button" className="ml-btn ml-btn--primary" onClick={onFork}>Elegir</button>
    </div>
  ) : me.fragNeed ? (
    <div className="al-card">
      <div className="al-h">Próximo lugar <span data-no-i18n="">{me.frags} / {me.fragNeed}</span></div>
      <div className="al-frags">
        <span className="al-frags__next" style={{ backgroundImage: `url(${placeImg(nextLayer)})` }}><i className="al-static" /></span>
        <div className="al-frags__row">{Array.from({ length: me.fragNeed }, (_, i) => <i key={i} data-on={i < me.frags ? "" : undefined} />)}</div>
      </div>
      <p className="al-p">Junta los fragmentos y llegas al <span data-no-i18n="">Layer {layerLabel(nextLayer)}</span>.</p>
    </div>
  ) : (
    <div className="al-card"><div className="al-h">Llegaste al final</div><p className="al-p">Recorriste los 13 lugares. Lo que viene, lo vas a descubrir.</p></div>
  );
  const powers = (
    <div className="al-card">
      <div className="al-h">Poderes <button type="button" onClick={() => go("powers")}><span data-no-i18n="">{me.powers.length}</span> · Ver</button></div>
      <div className="al-slots">
        {Array.from({ length: totalSlots }, (_, i) => {
          const id = me.equipped[i];
          if (id) return <button key={i} type="button" className="al-slot" data-eq="" onClick={() => go("powers")} aria-label={almaPower(id)?.name}><PowerIcon id={id} size={40} /><small>{almaPower(id)?.name}</small></button>;
          if (i < me.slots) return <button key={i} type="button" className="al-slot" data-empty="" onClick={() => go("powers")} aria-label="Equipar un poder"><small>Vacío</small></button>;
          return <span key={i} className="al-slot" data-lock=""><small data-no-i18n={lockLabel(i) === "Pro" ? undefined : ""}>{lockLabel(i)}</small></span>;
        })}
      </div>
    </div>
  );
  const extra = (
    <>
      {hint && <div className="al-card al-hint"><div className="al-k">Eco te contó un secreto</div><p className="al-p">{hint.hint}</p></div>}
      <button type="button" className="al-row-link" onClick={() => go("vitrina")}>Tu vitrina <span>lo que se ve en el dorso de tu card ›</span></button>
    </>
  );
  return wide
    ? <div className="al"><div className="al-cols"><div>{stage}{who}{signal}</div><div>{cards}{travel}{powers}{extra}</div></div></div>
    : <div className="al">{stage}{who}{signal}{cards}{travel}{powers}{extra}</div>;
}

// ── Títulos: tu stat más alta (con sus bifurcaciones) y los secretos ──────────────────────────────────────────────────
function Titles({ me }: { me: AlmaMe }) {
  const tree = ALMA_CFG.trees[me.top];
  const inTree = new Set(Object.values(tree).flat());
  const others = me.titles.filter(x => !inTree.has(x) && !SECRETS.some(z => z.id === x));
  const layers = Object.keys(tree).map(Number).sort((a, b) => a - b);
  const using = me.title;
  const node = (id: string, layer: number, lost?: boolean) => {
    const has = me.titles.includes(id);
    const t = almaTitle(id)!;
    return (
      <div key={id} className="al-node" data-use={has && using === id ? "" : undefined} data-lock={!has ? "" : undefined} data-lost={lost ? "" : undefined}>
        <span className="al-node__im" style={{ backgroundImage: `url(${titleImg(id)})` }}>{!has && <i className="al-static" />}</span>
        <div><b data-no-i18n={has ? "" : undefined}>{has ? t.name : lost ? t.name : "? ? ?"}</b>
          <small>{lost ? "Se perdió en la bifurcación" : has ? <>Ganado en el <span data-no-i18n="">Layer {layerLabel(layer)}</span></> : <>Llega en el <span data-no-i18n="">Layer {layerLabel(layer)}</span></>}</small></div>
        {has && (using === id
          ? <button type="button" className="al-btn" onClick={() => void setAlmaTitle("-")} title="Quitar el título">Usando</button>
          : <button type="button" className="al-btn" data-sec="" onClick={() => void setAlmaTitle(id)}>Usar</button>)}
      </div>
    );
  };
  return (
    <div className="al">
      <p className="al-p" style={{ margin: 0 }}>Los títulos que llegan dependen de tu stat más alta (ahora <b data-no-i18n="">{almaStat(me.top)?.name}</b>). En los <span data-no-i18n="">Layers 06 y 11</span> eliges uno de dos: el otro se pierde para siempre.</p>
      <div className="al-path">
        {layers.map((l, i) => {
          const ids = tree[l];
          const link = i < layers.length - 1 ? <span className="al-link-line" data-on={me.layer > l ? "" : undefined} /> : null;
          if (ids.length === 1) return <React.Fragment key={l}>{node(ids[0], l)}{link}</React.Fragment>;
          const chosen = ids.find(x => me.titles.includes(x));
          return (
            <React.Fragment key={l}>
              <div className="al-forklbl"><span data-no-i18n="">Layer {layerLabel(l)}</span> · <span>Eliges uno</span></div>
              <div className="al-fork">{ids.map(x => node(x, l, !!chosen && chosen !== x))}</div>
              {link}
            </React.Fragment>
          );
        })}
      </div>
      {others.length > 0 && (
        <div className="al-card">
          <div className="al-h">Otros títulos tuyos</div>
          <div className="al-secrets">{others.map(id => (
            <div key={id} className="al-node" data-use={using === id ? "" : undefined}>
              <span className="al-node__im" style={{ backgroundImage: `url(${titleImg(id)})` }} />
              <div><b data-no-i18n="">{almaTitle(id)?.name}</b></div>
              {using === id
                ? <button type="button" className="al-btn" onClick={() => void setAlmaTitle("-")}>Usando</button>
                : <button type="button" className="al-btn" data-sec="" onClick={() => void setAlmaTitle(id)}>Usar</button>}
            </div>
          ))}</div>
        </div>
      )}
      <div className="al-card">
        <div className="al-h">Secretos <span data-no-i18n="">{SECRETS.filter(s => me.titles.includes(s.id)).length} / {SECRETS.length}</span></div>
        <div className="al-secrets">
          {SECRETS.map(s => {
            const has = me.titles.includes(s.id);
            return (
              <div key={s.id} className="al-node" data-use={using === s.id ? "" : undefined} data-lock={!has ? "" : undefined}>
                <span className="al-node__im" style={{ backgroundImage: `url(${titleImg(s.id)})` }}>{!has && <i className="al-static" />}</span>
                <div><b data-no-i18n={has ? "" : undefined}>{has ? s.name : "? ? ?"}</b><small data-rumor="">{has || me.hint === s.id ? s.hint : "Nadie sabe cómo se consigue."}</small></div>
                {has && (using === s.id
                  ? <button type="button" className="al-btn" onClick={() => void setAlmaTitle("-")}>Usando</button>
                  : <button type="button" className="al-btn" data-sec="" onClick={() => void setAlmaTitle(s.id)}>Usar</button>)}
              </div>
            );
          })}
        </div>
      </div>
      {using && <button type="button" className="al-row-link" onClick={() => void setAlmaTitle("-")}>No mostrar ningún título</button>}
    </div>
  );
}

// ── Poderes ───────────────────────────────────────────────────────────────────────────────────────────────────
function Powers({ me }: { me: AlmaMe }) {
  const [sel, setSel] = useState<string | null>(me.equipped[0] ?? me.powers[0] ?? null);
  const p = almaPower(sel);
  const owned = !!sel && me.powers.includes(sel);
  const eq = !!sel && me.equipped.includes(sel);
  const full = me.equipped.length >= me.slots;
  const toggle = () => {
    if (!sel) return;
    if (eq) void equipAlma(me.equipped.filter(x => x !== sel));
    else if (!full) { almaBlip(); void equipAlma([...me.equipped, sel]); }
  };
  const list = [...POWERS].sort((a, b) => Number(me.powers.includes(b.id)) - Number(me.powers.includes(a.id)));
  return (
    <div className="al">
      <div className="al-card">
        <div className="al-h">Equipados <span data-no-i18n="">{me.equipped.length} / {me.slots}</span></div>
        <div className="al-slots">
          {Array.from({ length: me.slots }, (_, i) => {
            const id = me.equipped[i];
            return id
              ? <button key={i} type="button" className="al-slot" data-eq="" onClick={() => setSel(id)} aria-label={almaPower(id)?.name}><PowerIcon id={id} size={40} /></button>
              : <span key={i} className="al-slot" data-empty="" />;
          })}
        </div>
        <p className="al-p" style={{ marginTop: 8 }}>Se abren más espacios en los <span data-no-i18n="">Layers 05 y 10</span>{me.pro ? "." : <>. Con Pro, uno más.</>}</p>
      </div>
      {p && (
        <div className="al-card al-pdetail" data-sel="">
          <span className="al-slot" data-eq={owned ? "" : undefined} data-dark={!owned ? "" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={powerImg(p.id)} alt="" width={56} height={56} />
          </span>
          <div>
            <b>{owned || p.id !== "cursed-tape" ? p.name : "? ? ?"}</b>
            <p className="al-p">{owned ? p.desc : p.id === "cursed-tape" ? "Secreto." : "Todavía no es tuyo. Sale al viajar más hondo o en una carta."}</p>
          </div>
        </div>
      )}
      {p && owned && (
        <button type="button" className={`ml-btn ml-btn--lg ${eq ? "ml-btn--secondary" : "ml-btn--primary"}`} disabled={!eq && full} onClick={toggle}>
          {eq ? "Quitar" : full ? "No hay espacio: quita uno" : <>Equipar {p.name}</>}
        </button>
      )}
      <div className="al-card">
        <div className="al-h">Tus poderes <span data-no-i18n="">{me.powers.length} / {POWERS.length}</span></div>
        <div className="al-pgrid">
          {list.map(x => {
            const has = me.powers.includes(x.id);
            return (
              <button key={x.id} type="button" className="al-slot" data-eq={me.equipped.includes(x.id) ? "" : undefined} data-dark={!has ? "" : undefined}
                aria-pressed={sel === x.id} onClick={() => setSel(x.id)} aria-label={has ? x.name : "Poder bloqueado"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={powerImg(x.id)} alt="" width={40} height={40} loading="lazy" />
              </button>
            );
          })}
        </div>
        <p className="al-p" style={{ marginTop: 8 }}>Salen al llegar a lugares nuevos y en cartas raras. Nunca se compran.</p>
      </div>
    </div>
  );
}

// ── Vitrina: qué ven los demás en el dorso de tu card ────────────────────────────────────────────────────────
function Vitrina({ me }: { me: AlmaMe }) {
  const [sel, setSel] = useState<string[]>(me.vitrina);
  const items = [...me.titles, ...me.powers];
  const toggle = (id: string) => {
    const next = sel.includes(id) ? sel.filter(x => x !== id) : sel.length < me.vitMax ? [...sel, id] : sel;
    setSel(next); void setAlmaVitrina(next);
  };
  return (
    <div className="al">
      <p className="al-p" style={{ margin: 0 }}>Elige hasta <b data-no-i18n="">{me.vitMax}</b> cosas para mostrar en el dorso de tu card.{me.pro ? "" : " Con Pro, hasta 6."}</p>
      <div className="al-vit al-vit--pick">
        {items.map(id => {
          const t = almaTitle(id);
          const on = sel.includes(id);
          return (
            <button key={id} type="button" aria-pressed={on} onClick={() => toggle(id)} data-kind={t ? "title" : "power"}
              style={t ? { backgroundImage: `url(${titleImg(id)})` } : undefined} aria-label={t?.name ?? almaPower(id)?.name}>
              {!t && <PowerIcon id={id} size={44} />}
              <em data-no-i18n={t ? "" : undefined}>{t ? t.name : almaPower(id)?.name}</em>
              {on && <span className="al-vit__n" data-no-i18n="">{sel.indexOf(id) + 1}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Las 3 cartas del día ──────────────────────────────────────────────────────────────────────────────────────
function Cards({ me, onClose }: { me: AlmaMe; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [flip, setFlip] = useState<number | null>(me.pick && me.hand ? me.hand.indexOf(me.pick) : null);
  const hand = me.hand ?? [];
  const pick = async (i: number) => {
    if (me.pick || busy) return;
    setBusy(true); setFlip(i); almaBlip("card");
    await pickAlmaCard(hand[i]);
    setBusy(false); almaBlip("reveal");
  };
  const reroll = async () => { setBusy(true); setFlip(null); await rerollAlma(); setBusy(false); };
  const picked = almaCard(me.pick);
  return (
    <div className="al-vn al-cards" role="dialog" aria-modal="true" aria-label="Transmisión del día" data-mnemo-ui="" data-export-skip="">
      <div className="al-vn__top"><span className="al-k al-k--gold">Transmisión del día</span><button type="button" className="al-vn__x" onClick={onClose}>Cerrar</button></div>
      <div className="al-cards__head">
        <h2>{picked ? picked.name : "Elige una carta"}</h2>
        <p>{picked ? picked.desc : "Su efecto dura hasta las 6:00."}</p>
      </div>
      <div className="al-deal">
        {hand.map((id, i) => {
          const c = almaCard(id) ?? CARDS[0];
          const up = flip === i;
          return (
            <button key={`${id}-${i}`} type="button" className="al-card3" data-up={up ? "" : undefined} data-dim={flip !== null && !up ? "" : undefined}
              disabled={!!me.pick || busy} onClick={() => void pick(i)} aria-label={up ? c.name : "Carta boca abajo"}>
              <span className="al-card3__in">
                <span className="al-card3__back" style={{ backgroundImage: `url(${CARD_BACK})` }} />
                <span className="al-card3__front" style={{ backgroundImage: `url(${cardFront(c)})` }}>
                  <span className="al-card3__face"><span className="al-k">{RARITY[c.rarity]}</span><b>{c.name}</b><small>{c.desc}</small></span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="al-cards__foot">
        {me.pick
          ? <>
              <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" onClick={onClose}>Listo</button>
              {me.canReroll && <button type="button" className="ml-btn ml-btn--secondary ml-btn--lg" disabled={busy} onClick={() => void reroll()}>Volver a tirar · Pro</button>}
            </>
          : <p className="al-p">Toca una. Las otras dos se van.</p>}
      </div>
    </div>
  );
}

// ── Bifurcación: dos títulos, uno se pierde ───────────────────────────────────────────────────────────────────
function Fork({ me, onDone }: { me: AlmaMe; onDone: () => void }) {
  const opts = me.pending ?? [];
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => { if (!sel) return; setBusy(true); await chooseAlmaTitle(sel); setBusy(false); almaBlip("reveal"); onDone(); };
  const t = almaTitle(sel);
  return (
    <div className="al-vn" role="dialog" aria-modal="true" aria-label="Bifurcación" data-mnemo-ui="" data-export-skip="">
      <span className="al-vn__bg" style={{ backgroundImage: `url(${placeImg(me.layer)})` }} />
      <div className="al-vn__top"><span className="al-k al-k--gold">Bifurcación · <span data-no-i18n="">Layer {layerLabel(me.layer)}</span></span><button type="button" className="al-vn__x" onClick={onDone}>Después</button></div>
      <div className="al-fork-in">
        <span className="al-vn__mask al-vn__mask--sm" style={{ backgroundImage: `url(${maskImg("worried")})` }} />
        <p className="al-say al-say--c"><b data-no-i18n="">ECO</b>Dos caminos. El que no elijas se pierde para siempre. Hasta que no elijas, no puedes seguir viajando.</p>
        <div className="al-fork al-fork--big">
          {opts.map(id => (
            <button key={id} type="button" className="al-forkopt" aria-pressed={sel === id} onClick={() => setSel(id)}>
              <span style={{ backgroundImage: `url(${titleImg(id)})` }} /><b data-no-i18n="">{almaTitle(id)?.name}</b>
            </button>
          ))}
        </div>
        <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" disabled={!sel || busy} onClick={() => void go()}>
          {t ? <>Elegir {t.name}</> : "Toca uno"}
        </button>
      </div>
    </div>
  );
}

// ── Ceremonia: lugar nuevo, título nuevo o poder nuevo ────────────────────────────────────────────────────────
function Unlock({ id, onDone }: { id: string; onDone: (useIt: boolean) => void }) {
  const layer = /^L\d+$/.test(id) ? Number(id.slice(1)) : 0;
  const title = almaTitle(id);
  const power = almaPower(id);
  useEffect(() => { almaBlip("reveal"); }, [id]);
  const secret = SECRETS.some(s => s.id === id);
  return (
    <div className="al-unlock" role="dialog" aria-modal="true" data-mnemo-ui="" data-export-skip="">
      <div className="al-unlock__in">
        <div className="al-k">{layer ? <>Lugar nuevo · <span data-no-i18n="">Layer {layerLabel(layer)}</span></> : title ? (secret ? "Secreto" : "Título nuevo") : "Poder nuevo"}</div>
        {layer > 0 && <div className="al-unlock__img" data-wide="" style={{ backgroundImage: `url(${placeImg(layer)})` }}><i className="al-scan" /><i className="al-static" /><i className="al-unlock__tear" /></div>}
        {title && <div className="al-unlock__img" style={{ backgroundImage: `url(${titleImg(title.id)})` }}><i className="al-scan" /><i className="al-static" /><i className="al-unlock__tear" /></div>}
        {power && <div className="al-unlock__img" data-power=""><PowerIcon id={power.id} size={120} /><i className="al-static" /></div>}
        <h2 data-no-i18n={title ? "" : undefined}>{layer ? placeName(layer) : title ? title.name : power!.name}</h2>
        <p>{layer ? "Tu alma viajó más hondo en la Red." : title ? "Ahora es tuyo. No se pierde." : power!.desc}</p>
        <div style={{ height: 6 }} />
        {title
          ? <>
              <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" onClick={() => onDone(true)} autoFocus>Usar como título</button>
              <button type="button" className="ml-btn ml-btn--secondary ml-btn--lg" onClick={() => onDone(false)}>Más tarde</button>
            </>
          : <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" onClick={() => onDone(false)} autoFocus>Seguir</button>}
      </div>
    </div>
  );
}

const started = (s: AlmaState | null): s is AlmaMe => !!s && s.started;

/** Alma: intro la primera vez; después el juego (ventana en la compu, hoja en el celular). */
export function AlmaHost({ open, onClose, phone }: { open: boolean; onClose: () => void; phone: boolean }) {
  const st = useAlmaMe(true);
  const [view, setView] = useState<View>("home");
  const [cards, setCards] = useState(false);
  const [fork, setFork] = useState(false);
  const [queue, setQueue] = useState<string[]>([]);
  const queued = useRef<string>("");
  useEffect(() => {
    if (!open) { setView("home"); setCards(false); setFork(false); queued.current = ""; setQueue([]); return; }
    void loadAlmaMe(true);
  }, [open]);
  // Lo nuevo se revela de a uno (lugares primero, después títulos y poderes); hasta 4 por vez.
  const me = started(st) ? st : null;
  const unseenKey = me ? me.unseen.join(",") : "";
  useEffect(() => {
    if (!open || !me || !unseenKey || queued.current === unseenKey) return;
    queued.current = unseenKey;
    const u = me.unseen;
    const order = [...u.filter(x => /^L\d+$/.test(x) && x !== "L1"), ...u.filter(x => almaTitle(x)), ...u.filter(x => almaPower(x))];
    const rest = u.filter(x => !order.includes(x));
    if (rest.length) void markAlmaSeen(rest);
    setQueue(order.slice(0, 4));
    if (order.length > 4) void markAlmaSeen(order.slice(4));
  }, [open, me, unseenKey]);
  const done = (useIt: boolean) => {
    const id = queue[0];
    if (useIt && id) void setAlmaTitle(id);
    if (id) void markAlmaSeen([id]);
    setQueue(q => q.slice(1));
  };
  if (!open) return null;
  if (st && !st.started) return <AlmaIntro onDone={() => void loadAlmaMe(true)} onClose={onClose} />;
  const titles: Record<View, string> = { home: "Alma", titles: "Títulos", powers: "Poderes", vitrina: "Vitrina" };
  const body = !me
    ? <div className="al"><div className="al-empty">Sintonizando…</div></div>
    : view === "titles" ? <Titles me={me} />
    : view === "powers" ? <Powers me={me} />
    : view === "vitrina" ? <Vitrina me={me} />
    : <Home me={me} wide={!phone} go={setView} onCards={() => setCards(true)} onFork={() => setFork(true)} />;
  const back = view !== "home" ? () => setView("home") : undefined;
  return (
    <>
      {phone
        ? <MlSheet open onClose={onClose} title={titles[view]} detents={[0.94]} initialDetent={0} doneLabel="Cerrar" modal onBack={back}>{body}</MlSheet>
        : <MlWindow title={view === "home" ? "Alma" : `Alma · ${titles[view]}`} onClose={onClose} size="xl" z={2147481400}
            x={typeof window !== "undefined" ? Math.max(8, Math.round(window.innerWidth / 2 - 430)) : 80} y={40} origin="85% 120%"
            height={view !== "home" && typeof window !== "undefined" ? Math.max(360, window.innerHeight - 150) : undefined}>
            {back && <button type="button" className="al-backbtn" onClick={back}>‹ Alma</button>}{body}
          </MlWindow>}
      {me && cards && <Cards me={me} onClose={() => setCards(false)} />}
      {me && fork && me.pending && <Fork me={me} onDone={() => setFork(false)} />}
      {me && !cards && !fork && queue[0] && <Unlock id={queue[0]} onDone={done} />}
    </>
  );
}

/** Lo que hay para hacer: cosas nuevas, las cartas sin elegir, una bifurcación. */
export function almaTodo(s: AlmaState | null): number {
  if (!started(s)) return s ? 1 : 0;
  return s.unseen.filter(x => x !== "L1").length + (s.pick ? 0 : 1) + (s.pending ? 1 : 0);
}

/** Celular: el orbe flotante sobre tu sala (el Dock no cambia): tu máscara y el anillo de cuánto cuidaste tu alma hoy. */
export function AlmaOrb({ top, onOpen }: { top: string; onOpen: () => void }) {
  const st = useAlmaMe(true);
  const n = almaTodo(st);
  const me = started(st) ? st : null;
  useAlmaBlip(n);
  const pct = me ? (me.cared ? 100 : Math.round((Math.min(me.care, me.careNeed) / me.careNeed) * 100)) : 0;
  return (
    <button type="button" className="al-orb" data-mnemo-ui="" data-export-skip="" style={{ top }} onClick={onOpen} data-pulse={n ? "" : undefined}
      aria-label={n ? `Alma, ${n} nuevos` : "Alma"}>
      <span className="al-orb__ball" style={{ "--al-p": `${pct}%` } as React.CSSProperties}>
        <span className="al-orb__in" style={{ backgroundImage: `url(${maskImg(me ? me.mood : "calm")})` }} />
        {n > 0 && <span className="ml-badge" aria-hidden>{n > 9 ? "9+" : n}</span>}
      </span>
      <span className="al-orb__lbl">Alma</span>
    </button>
  );
}

/** Blip cuando llega algo nuevo mientras estás en la app (no al cargar). */
export function useAlmaBlip(n: number) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (last.current !== null && n > last.current) almaBlip();
    last.current = n;
  }, [n]);
}

/** Lo que el ícono del Dock de la compu necesita: tu máscara y cuántas cosas hay para hacer. */
export function useAlmaDock(on: boolean) {
  const st = useAlmaMe(on);
  const n = almaTodo(st);
  useAlmaBlip(n);
  const mood = useMemo(() => (started(st) ? st.mood : "calm"), [st]);
  if (!on) return undefined;
  return { img: maskImg(mood), badge: n };
}
