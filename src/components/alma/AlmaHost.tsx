"use client";
/**
 * Alma (MVP, 2026-12-11) — lo privado: el menú (ventana en la compu, hoja en el celular), la lista de roles,
 * el orbe flotante del celular y la ceremonia de un rol o logro nuevo. Ver docs/alma/screens/mvp.
 *
 * Nada de números: Layer 01–13, frecuencias en rayitas, interferencia como estática. Al ganar algo el orbe late,
 * suena un blip y, al abrir Alma, se revela con estática (hasta 3 por vez; el resto queda con punto rojo).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MlSheet, MlWindow } from "@/ui/os";
import {
  ALMA_FAMILIES, ALMA_LAYERS, ALMA_LOGROS, ALMA_ROLES, NO_TITLE, RARITY_LABEL, RARITY_RANK,
  almaLogro, almaRole, layerLabel, logroImg, roleImg, type AlmaFamily,
} from "@/lib/almaCatalog";
import { almaBlip, loadAlmaMe, markAlmaSeen, setAlmaTitle, useAlmaMe, type AlmaMe } from "@/lib/alma";
import { Frequencies, LayerBar, RoleTile } from "./AlmaParts";

const INTERF = [
  ["Señal limpia", "Nada de estática. Sigue respondiendo y reaccionando a otros."],
  ["Poca interferencia", "Se limpia cuando respondes y reaccionas a otros."],
  ["Interferencia", "Hace rato nadie te habla. Se limpia cuando respondes y reaccionas a otros."],
  ["Mucha estática", "Tu señal se está apagando. Responde o reacciona a alguien para limpiarla."],
  ["Casi sin señal", "Tu alma está llena de estática. Dar es lo único que la limpia."],
] as const;
const SIGNAL = ["Señal estable", "Señal estable", "Señal débil", "Señal débil", "Señal perdida"];

/** Mis roles, el título primero y después los más raros. */
function ownedRoles(me: AlmaMe) {
  const title = me.chosen === NO_TITLE ? null : me.title;
  return me.roles.map(almaRole).filter(Boolean).map(r => r!)
    .sort((a, b) => Number(b.id === title) - Number(a.id === title) || RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]);
}

function AlmaMain({ me, onRoles, wide }: { me: AlmaMe; onRoles: () => void; wide: boolean }) {
  const [tip, setTip] = useState<{ kind: "role" | "logro"; id: string } | null>(null);
  const title = me.chosen === NO_TITLE ? null : almaRole(me.title);
  const owned = ownedRoles(me);
  const locked = ALMA_ROLES.filter(r => r.rarity !== "secret" && !me.roles.includes(r.id));
  const tiles = [...owned.slice(0, 10).map(r => ({ r, lock: false })), ...locked.slice(0, Math.max(0, 10 - Math.min(10, owned.length))).map(r => ({ r, lock: true }))];
  const next = almaRole(me.next);
  const itf = Math.max(0, Math.min(4, me.interference));
  const unseen = new Set(me.unseen);
  const tipRole = tip?.kind === "role" ? almaRole(tip.id) : null;
  const tipLogro = tip?.kind === "logro" ? almaLogro(tip.id) : null;
  const tipOwned = tipRole ? me.roles.includes(tipRole.id) : tipLogro ? me.logros.includes(tipLogro.id) : false;

  const hero = (
    <div className="al-hero">
      {title
        ? <span className="al-portrait" style={{ backgroundImage: `url(${roleImg(title.id)})` }}><i className="al-scan" /><i className="al-static" style={{ opacity: 0.06 + itf * 0.1 }} /></span>
        : <span className="al-portrait al-portrait--none"><i className="al-static" style={{ opacity: .4 }} /></span>}
      <div style={{ minWidth: 0 }}>
        <div className="al-kicker"><span data-no-i18n="">LAYER {layerLabel(me.layer)}</span> · <span>{SIGNAL[itf]}</span></div>
        <div className="al-title" data-no-i18n="">{title ? title.name : "Sin título"}</div>
        <div className="al-sub">Tu título junto a tu @ · <button type="button" className="al-link" onClick={onRoles}>Cambiar</button></div>
        <LayerBar layer={me.layer} next={me.layer < ALMA_LAYERS} />
      </div>
    </div>
  );
  const freq = (
    <div className="al-card"><div className="al-h">Frecuencias <span>lo que más haces</span></div><Frequencies freq={me.freq} up={me.up} /></div>
  );
  const interf = (
    <div className="al-card al-interf">
      <span className="al-interf__band"><i className="al-static" style={{ opacity: 0.15 + itf * 0.2 }} /></span>
      <p><strong>{INTERF[itf][0]}</strong>{INTERF[itf][1]}</p>
    </div>
  );
  const nextCard = next && (
    <div className="al-card al-next">
      <span className="al-ghost" style={{ backgroundImage: `url(${roleImg(next.id)})` }}><i className="al-static" /></span>
      <div><div className="al-kicker">Próxima señal</div><div className="al-q" aria-label="Rol oculto">? ? ? ? ?</div><p>{next.hint}</p></div>
    </div>
  );
  const roles = (
    <div className="al-card">
      <div className="al-h">Roles <button type="button" onClick={onRoles}><span data-no-i18n="">{me.roles.length} / {ALMA_ROLES.length}</span> · Ver todos</button></div>
      <div className="al-grid" style={{ "--n": 5 } as React.CSSProperties}>
        {tiles.map(({ r, lock }) => (
          <RoleTile key={r.id} id={r.id} lock={lock} eq={!lock && r.id === title?.id} isNew={unseen.has(r.id)} label={lock ? "Rol bloqueado" : r.name}
            onClick={() => setTip(tip?.id === r.id ? null : { kind: "role", id: r.id })} />
        ))}
      </div>
      {tipRole && (
        <p className="al-tip">
          {tipOwned
            ? <><b data-no-i18n="">{tipRole.name}</b> · {tipRole.family === "Secret" ? "Secreto" : tipRole.family} · {RARITY_LABEL[tipRole.rarity]}{tipRole.id !== title?.id && <> · <button type="button" className="al-link" onClick={() => { void setAlmaTitle(tipRole.id); setTip(null); }}>Usar como título</button></>}</>
            : <><b>? ? ?</b> · <i>{tipRole.hint}</i></>}
        </p>
      )}
    </div>
  );
  const logros = (
    <div className="al-card">
      <div className="al-h">Logros <span data-no-i18n="">{me.logros.length} / {ALMA_LOGROS.length}</span></div>
      <div className="al-ach" style={{ "--n": wide ? 5 : 6 } as React.CSSProperties}>
        {ALMA_LOGROS.map(l => {
          const has = me.logros.includes(l.id);
          return (
            <button key={l.id} type="button" data-lock={has ? undefined : ""} data-new={unseen.has(l.id) ? "" : undefined}
              aria-label={has ? l.name : "Logro bloqueado"} onClick={() => setTip(tip?.id === l.id ? null : { kind: "logro", id: l.id })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logroImg(l.id)} alt="" width={40} height={40} loading="lazy" />
            </button>
          );
        })}
      </div>
      {tipLogro && (
        <p className="al-tip">
          {tipOwned || tipLogro.rarity !== "secret" ? <><b>{tipOwned ? tipLogro.name : "? ? ?"}</b> · {tipLogro.hint}</> : <><b>? ? ?</b> · <i>Secreto.</i></>}
        </p>
      )}
    </div>
  );
  return wide
    ? <div className="al">{hero}<div className="al-cols"><div>{freq}{interf}{nextCard}</div><div>{roles}{logros}</div></div></div>
    : <div className="al">{hero}{freq}{interf}{nextCard}{roles}{logros}</div>;
}

function AlmaRoleList({ me, onBack }: { me: AlmaMe; onBack?: () => void }) {
  const [fam, setFam] = useState<AlmaFamily | "all">("all");
  const title = me.chosen === NO_TITLE ? null : me.title;
  const list = useMemo(() => {
    const has = new Set(me.roles);
    return ALMA_ROLES.filter(r => fam === "all" || r.family === fam)
      .sort((a, b) => Number(has.has(b.id)) - Number(has.has(a.id)) || Number(a.rarity === "secret") - Number(b.rarity === "secret"));
  }, [me.roles, fam]);
  const pick = (id: string | null) => { void setAlmaTitle(id); };
  return (
    <div className="al">
      {onBack && <button type="button" className="al-pill al-back-btn" onClick={onBack}>‹ Alma</button>}
      <div className="al-chips" role="group" aria-label="Familias">
        <button type="button" className="ml-chip" aria-pressed={fam === "all"} onClick={() => setFam("all")}>Todos</button>
        {ALMA_FAMILIES.map(f => (
          <button key={f} type="button" className="ml-chip" aria-pressed={fam === f} onClick={() => setFam(f)} data-no-i18n={f === "Secret" ? undefined : ""}>{f === "Secret" ? "Secretos" : f}</button>
        ))}
      </div>
      <div className="al-rows">
        {list.map(r => {
          const has = me.roles.includes(r.id);
          const eq = has && r.id === title;
          return (
            <div key={r.id} className="al-row" data-eq={eq ? "" : undefined}>
              <RoleTile id={r.id} lock={!has} label={has ? r.name : "Rol bloqueado"} />
              <div>
                <b data-no-i18n={has ? "" : undefined}>{has ? r.name : "? ? ?"}</b>
                {has
                  ? <small>{r.family === "Secret" ? "Secreto" : r.family} · {RARITY_LABEL[r.rarity]}</small>
                  : <small data-rumor="">{r.rarity === "secret" ? "Secreto · " : ""}{r.hint}</small>}
              </div>
              {has && (eq
                ? <button type="button" className="al-pill" data-pri="" onClick={() => pick(NO_TITLE)} title="Quitar el título">Usando</button>
                : <button type="button" className="al-pill" onClick={() => pick(r.id)}>Usar</button>)}
            </div>
          );
        })}
      </div>
      <p className="al-sub" style={{ margin: 0 }}>Tu rol es tu título: sale junto a tu @ en el Feed, los muros y el dorso de tu card. Los roles no se pierden.</p>
    </div>
  );
}

/** Ceremonia: un rol o un logro nuevo se revela entre estática. */
function AlmaUnlock({ id, layer, onDone }: { id: string; layer: number; onDone: (useIt: boolean) => void }) {
  const role = almaRole(id);
  const logro = role ? null : almaLogro(id);
  useEffect(() => { almaBlip("reveal"); }, [id]);
  if (!role && !logro) return null;
  return (
    <div className="al-unlock" role="dialog" aria-modal="true" aria-label={role ? `Rol nuevo: ${role.name}` : `Logro nuevo: ${logro!.name}`} data-mnemo-ui="" data-export-skip="">
      <div className="al-unlock__in">
        <div className="al-kicker"><span>{role ? "Señal nueva" : "Logro nuevo"}</span> · <span data-no-i18n="">LAYER {layerLabel(layer)}</span></div>
        {role
          ? <div className="al-unlock__img" style={{ backgroundImage: `url(${roleImg(role.id)})` }}><i className="al-scan" /><i className="al-static" /><i className="al-unlock__tear" /></div>
          // eslint-disable-next-line @next/next/no-img-element
          : <div className="al-unlock__img" data-logro=""><img src={logroImg(logro!.id)} alt="" /><i className="al-static" /></div>}
        <h2 data-no-i18n={role ? "" : undefined}>{role ? role.name : logro!.name}</h2>
        <p>{role ? <>{role.family === "Secret" ? "Secreto" : role.family} · {RARITY_LABEL[role.rarity]}<br />Ahora es tuyo. No se pierde.</> : logro!.hint}</p>
        <div style={{ height: 6 }} />
        {role
          ? <>
              <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" onClick={() => onDone(true)} autoFocus>Usar como título</button>
              <button type="button" className="ml-btn ml-btn--secondary ml-btn--lg" onClick={() => onDone(false)}>Más tarde</button>
            </>
          : <button type="button" className="ml-btn ml-btn--primary ml-btn--lg" onClick={() => onDone(false)} autoFocus>Seguir</button>}
      </div>
    </div>
  );
}

/** El menú Alma: ventana (compu) u hoja (celular), con su ceremonia de desbloqueo. */
export function AlmaHost({ open, onClose, phone }: { open: boolean; onClose: () => void; phone: boolean }) {
  const me = useAlmaMe(true);
  const [view, setView] = useState<"alma" | "roles">("alma");
  const [queue, setQueue] = useState<string[]>([]);
  const queued = useRef(false);
  useEffect(() => {
    if (!open) { setView("alma"); queued.current = false; setQueue([]); return; }
    void loadAlmaMe();
  }, [open]);
  // Al abrir: hasta 3 ceremonias (los roles primero); lo demás queda visto con su punto rojo hasta cerrar.
  useEffect(() => {
    if (!open || !me || queued.current) return;
    queued.current = true;
    const roles = me.unseen.filter(id => almaRole(id));
    const logros = me.unseen.filter(id => !almaRole(id));
    setQueue([...roles, ...logros].slice(0, 3));
  }, [open, me]);
  const close = () => { if (me?.unseen.length) void markAlmaSeen(me.unseen); onClose(); };
  const done = (useIt: boolean) => {
    const id = queue[0];
    if (useIt && id) void setAlmaTitle(id);
    if (id) void markAlmaSeen([id]);
    setQueue(q => q.slice(1));
  };
  if (!open) return null;
  const body = !me
    ? <div className="al"><div className="al-empty">Sintonizando…</div></div>
    : view === "roles" ? <AlmaRoleList me={me} onBack={phone ? undefined : () => setView("alma")} /> : <AlmaMain me={me} wide={!phone} onRoles={() => setView("roles")} />;
  return (
    <>
      {phone
        ? <MlSheet open onClose={close} title={view === "roles" ? "Roles" : "Alma"} detents={[0.94]} initialDetent={0} doneLabel="Cerrar" modal onBack={view === "roles" ? () => setView("alma") : undefined}>{body}</MlSheet>
        : <MlWindow title={view === "roles" ? "Alma · Roles" : "Alma"} onClose={close} size="xl" z={2147481400}
            x={typeof window !== "undefined" ? Math.max(8, Math.round(window.innerWidth / 2 - 360)) : 80} y={48} origin="85% 120%"
            height={view === "roles" && typeof window !== "undefined" ? Math.max(360, window.innerHeight - 160) : undefined}>{body}</MlWindow>}
      {queue[0] && me && <AlmaUnlock id={queue[0]} layer={me.layer} onDone={done} />}
    </>
  );
}

/** Celular: el orbe flotante sobre tu sala (el Dock no cambia). Tu rol adentro y el anillo de tu Layer. */
export function AlmaOrb({ top, onOpen }: { top: string; onOpen: () => void }) {
  const me = useAlmaMe(true);
  const n = me?.unseen.length ?? 0;
  const role = me ? almaRole(me.chosen === NO_TITLE ? null : me.title) : null;
  useAlmaBlip(me);
  return (
    <button type="button" className="al-orb" data-mnemo-ui="" data-export-skip="" style={{ top }} onClick={onOpen} data-pulse={n ? "" : undefined}
      aria-label={n ? `Alma, ${n} nuevos` : "Alma"}>
      <span className="al-orb__ball" style={{ "--al-p": `${Math.round(((me?.layer ?? 1) / ALMA_LAYERS) * 100)}%` } as React.CSSProperties}>
        <span className="al-orb__in" style={role ? { backgroundImage: `url(${roleImg(role.id)})` } : undefined} />
        {n > 0 && <span className="ml-badge" aria-hidden>{n > 9 ? "9+" : n}</span>}
      </span>
      <span className="al-orb__lbl">Alma</span>
    </button>
  );
}

/** Blip cuando llega algo nuevo mientras estás en la app (no al cargar). */
export function useAlmaBlip(me: AlmaMe | null) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!me) return;
    const n = me.unseen.length;
    if (last.current !== null && n > last.current) almaBlip();
    last.current = n;
  }, [me]);
}

/** Lo que el ícono del Dock de la compu necesita: imagen de tu rol, número de cosas nuevas. */
export function useAlmaDock(on: boolean) {
  const me = useAlmaMe(on);
  useAlmaBlip(me);
  if (!on) return undefined;
  const role = me ? almaRole(me.chosen === NO_TITLE ? null : me.title) : null;
  return { img: role ? roleImg(role.id) : null, badge: me?.unseen.length ?? 0 };
}
