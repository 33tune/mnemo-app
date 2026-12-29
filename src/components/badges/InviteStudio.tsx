"use client";
/** Menú «Invitar»: tu link y tu código, cómo se ve la página de visita y quiénes se unieron. Compu = adentro de una ventana; celular = pantalla. */
import React, { useState } from "react";
import { MlSegmented } from "@/ui/os";
import SideScroll from "@/components/ui/SideScroll";
import { copyText } from "@/components/os/shellLogic";
import { shellToast } from "@/components/os/ShellToast";
import { INVITE_BGS, INVITE_MSG_MAX, INVITE_STICKERS, inviteUrl, type InviteLook } from "@/lib/invite";
import { badgeStates, NO_STATS } from "@/lib/badges";
import type { Invited } from "@/lib/badgesClient";
import { BadgeIcon } from "./BadgeIcon";
import { InviteForm, InviteScene } from "./InviteScene";
import { REWARDS_ON, RewardsList } from "./Rewards";

export type InviteTab = "msg" | "bg" | "sticker" | "people" | "gifts";
const TABS: readonly [InviteTab, string][] = [["msg", "Mensaje"], ["bg", "Fondo"], ["sticker", "Sticker"], ["people", "Invitados"]];
const GIFTS: readonly [InviteTab, string][] = [["gifts", "Premios"], ...TABS];
const G = ({ d, s = 16 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

export function InviteStudio({ mode, handle, look, onLook, room, card, people, count, top, premium, onPaywall, onClose, tab: tab0 = "msg", device: device0 = "phone", saved, rewards = REWARDS_ON }: {
  mode: "phone" | "desk"; handle: string; look: InviteLook; onLook: (l: InviteLook) => void; room: string; card: (wide: boolean) => React.ReactNode;
  people: Invited[]; /** Los que cuentan. */ count: number; /** Hasta dónde vale para el nivel (20, 50 y 100 se revisan). */ top?: number; premium: boolean; onPaywall: () => void; onClose: () => void; tab?: InviteTab; device?: "phone" | "desk"; rewards?: boolean; saved?: boolean;
}) {
  const [tab, setTab] = useState<InviteTab>(tab0), [device, setDevice] = useState(device0), desk = mode === "desk", wide = desk && device === "desk";
  const url = inviteUrl(handle), full = `https://www.${url}`;
  const copy = async () => shellToast((await copyText(full)) ? "¡Copiado!" : "No se pudo copiar el link");
  const share = async () => { if (navigator.share) await navigator.share({ url: full, text: `@${handle} te invitó a su myLand` }).catch(() => {}); else await copy(); };
  const size = wide ? { w: 1280, h: 760, scale: 0.34 } : { w: 390, h: 760, scale: desk ? 0.7 : 0.46 };
  return (
    <div className={`inv${desk ? "" : " ml"}`} data-desk={desk || undefined}>
      {!desk && <header className="inv__head"><button type="button" aria-label="Volver" onClick={onClose}><G d="m15 18-6-6 6-6" s={20} /></button><h1>Invitar</h1><small>{saved ? "Guardado" : ""}</small></header>}
      <div className="inv__prev" inert>
        <div className="inv__frame" data-wide={wide || undefined}><InviteScene handle={handle} look={look} room={room} card={card} {...size}><InviteForm from={handle} step={1} name="" onName={() => {}} onNext={() => {}} /></InviteScene></div>
      </div>
      {desk && <div className="inv__dev"><MlSegmented aria-label="Vista previa" value={device} onChange={setDevice} options={[{ value: "phone", label: "Celular" }, { value: "desk", label: "Compu" }]} /></div>}
      <div className="inv__box">
        <div className="inv__link">
          <span className="inv__url" data-no-i18n="">myland.lol/visita/<b>{handle}</b></span>
          <button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={copy}>Copiar</button>
          {!desk && <button type="button" className="ml-btn ml-btn--secondary ml-btn--sm" onClick={share}>Enviar</button>}
          <span className="inv__code">Tu código es <b data-no-i18n="">{handle}</b>. Sirve si alguien se registra sin abrir tu link.</span>
        </div>
        <SideScroll wrapClass="ml-swin__tabswrap" active={tab} className="ml-swin__tabs" role="tablist" aria-label="Personalizar">{(rewards ? GIFTS : TABS).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="ml-swin__tab" onClick={() => setTab(id)}>{l}{id === "people" && count > 0 && !rewards ? ` ${count}` : ""}</button>)}</SideScroll>
        <div className="inv__body" role="tabpanel">
          {tab === "gifts" ? <RewardsList count={count} /> : tab === "msg" ? <>
            <textarea className="inv__msg" maxLength={INVITE_MSG_MAX} value={look.msg} placeholder="Escribe algo para quien abra tu link" onChange={e => onLook({ ...look, msg: e.target.value.replace(/\n/g, " ") })} aria-label="Mensaje" />
            <span className="inv__count">{look.msg.length} / {INVITE_MSG_MAX}</span>
          </> : tab === "bg" ? (
            <div className="inv__grid">{INVITE_BGS.map(b => <button key={b.id} type="button" aria-pressed={look.bg === b.id} onClick={() => (b.premium && !premium ? onPaywall() : onLook({ ...look, bg: b.id }))}>
              <i style={{ background: `${b.css || room} center/cover` }}>{b.premium && !premium && <em>Premium</em>}</i><span>{b.name}</span></button>)}</div>
          ) : tab === "sticker" ? (
            <div className="inv__grid inv__grid--pet">
              {INVITE_STICKERS.map(p => <button key={p} type="button" aria-label="Sticker" aria-pressed={look.sticker === p} onClick={() => onLook({ ...look, sticker: p })}><i style={{ background: `url(/mascot/${p}.webp) center/80% no-repeat, var(--ml-well)` }} /></button>)}
              <button type="button" aria-pressed={!look.sticker} onClick={() => onLook({ ...look, sticker: null })}><i><G d="M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" s={22} /></i><span>Sin sticker</span></button>
            </div>
          ) : <People people={people} count={count} top={top} />}
        </div>
      </div>
    </div>
  );
}

const TAG = { wait: "Falta", no: "No suma" } as const;
function People({ people, count, top }: { people: Invited[]; count: number; top?: number }) {
  const f = badgeStates({ ...NO_STATS, invites: count, invitesTop: top })[0], left = f.next ? f.next - count : 0;
  return (
    <div className="inv__people">
      <div className="inv__lvl"><BadgeIcon art={f.art} size={48} glow={f.got} />
        <span><b>{count === 0 ? "Todavía nadie usó tu link" : count === 1 ? "1 persona se unió" : `${count} personas se unieron`}</b>
          <small>{f.review ? "Estamos revisando tu nivel nuevo" : f.next ? (left === 1 ? "Falta 1 para el nivel siguiente" : `Faltan ${left} para el nivel siguiente`) : "Llegaste al último nivel"}</small>
          <span className="bdg__lv">{f.steps!.map((n, i) => <span key={n} data-s={i + 1 < f.level! ? "past" : i + 1 === f.level ? "now" : "next"}><BadgeIcon art={`flame-${i + 1}`} size={16} /><small>{n}</small></span>)}</span></span></div>
      {people.map(p => <div key={p.handle} className="inv__who"><i style={p.photo ? { backgroundImage: `url("${p.photo}")` } : undefined} /><span><b data-no-i18n="">@{p.handle}</b><small>{p.state === "wait" ? "Suma cuando arme su card con foto" : `Se unió ${p.when}`}</small></span>{p.state !== "ok" && <em data-s={p.state}>{TAG[p.state]}</em>}</div>)}
    </div>
  );
}
