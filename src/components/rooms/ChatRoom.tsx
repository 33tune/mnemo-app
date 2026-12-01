"use client";
/**
 * Salas de chat (2026-12-01): the open room (a messenger window: dock on a computer, full screen on a phone), the
 * "Abrir una sala" sheet, and <ChatRoomHost/> that shows them (mounted once; opened with openChatRoom / openCreateRoom
 * or a ?sala=<id>&k=<code> link). Live messages come from the private Realtime channel "chatroom:<id>".
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useViewerId } from "@/lib/viewer";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { track } from "@/lib/track";
import {
  chatError, chatRules, deleteMsg, endRoom, fmtClock, joinRoom, leaveRoom, moderate, OPEN_CREATE, OPEN_ROOM, openChatRoom, openRoom,
  pingRoom, roomDetail, roomLink, roomsChanged, sendMsg, type ChatMember, type ChatMsg, type ChatRules, type LiveRoom, type RoomDetail,
} from "@/lib/chatRooms";
import { MsgBlinkies, nameColor, RAv, RI, RIco, roomLook, SalaCard, TimeBar, useFaces, useNow } from "./RoomBits";
import { useMyPro } from "@/lib/pro";
import Blinkie from "@/components/pro/Blinkie";
import { BLINKIE_SIZE, type Blinkie as BlinkieT } from "@/lib/proCore";
import { OPEN_LOOK, openRoomLook, RoomLookEditor } from "./RoomLook";
import { myChatPrefs, type ChatPrefs, type RoomStyle } from "@/lib/chatRooms";
import { priceLabel } from "@/lib/paddle";

type Phase = "loading" | "login" | "in" | "requested" | "full" | "blocked" | "ended" | "kicked" | "gone" | "error";
type Line = { kind: "msg"; m: ChatMsg } | { kind: "sys"; id: string; text: string };

export function usePhone(): boolean {
  const [p, setP] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const on = () => setP(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return p;
}

const hhmm = (iso: string) => { const d = new Date(iso); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

export function ChatWindow({ id, code, phone, onClose }: { id: string; code: string | null; phone: boolean; onClose: () => void }) {
  const viewer = useViewerId();
  const [phase, setPhase] = useState<Phase>("loading");
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [panel, setPanel] = useState<null | "people">(null);
  const [copied, setCopied] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [rules, setRules] = useState<ChatRules | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  // Blinkies in messages (2026-12-01): the ones I made in Estudio Pro, up to 3 per message.
  const myPro = useMyPro();
  const library = (myPro?.prefs.blinkies ?? []) as BlinkieT[];
  const [deco, setDeco] = useState<BlinkieT[]>([]);
  const [picking, setPicking] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const chan = useRef<RealtimeChannel | null>(null);
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const now = useNow(1000);
  const faces = useFaces([...(room ? [room.owner] : []), ...members.map(m => m.user_id)]);

  const addSys = useCallback((text: string) => setLines(l => [...l, { kind: "sys" as const, id: `s${Date.now()}${Math.random()}`, text }].slice(-400)), []);
  const addMsg = useCallback((m: ChatMsg) => setLines(l => (l.some(x => x.kind === "msg" && x.m.id === m.id) ? l : [...l, { kind: "msg" as const, m }].slice(-400))), []);

  const loadDetail = useCallback(async () => {
    const d = await roomDetail(id);
    if (!d) { setPhase("gone"); return null; }
    setRoom(d);
    setMembers(d.members);
    return d;
  }, [id]);

  // Realtime: the room's private channel.
  const listen = useCallback(async () => {
    if (chan.current) return;
    const sb = createClient();
    try { await sb.realtime.setAuth(); } catch { /* uses the session anyway */ }
    const ch = sb.channel(`chatroom:${id}`, { config: { private: true } });
    ch.on("broadcast", { event: "msg" }, ({ payload }) => addMsg(payload as ChatMsg))
      .on("broadcast", { event: "del" }, ({ payload }) => setLines(l => l.filter(x => !(x.kind === "msg" && x.m.id === (payload as { id: number }).id))))
      .on("broadcast", { event: "request" }, ({ payload }) => {
        const p = payload as { user_id: string; handle: string };
        setMembers(ms => ms.some(m => m.user_id === p.user_id) ? ms.map(m => m.user_id === p.user_id ? { ...m, state: "requested" } : m) : [...ms, { user_id: p.user_id, handle: p.handle, state: "requested", muted: false, online: true }]);
        addSys(`@${p.handle} pidió entrar`);
      })
      .on("broadcast", { event: "sys" }, ({ payload }) => {
        const p = payload as { kind: string; user_id: string; handle: string; purge?: boolean };
        if (p.kind === "join") { setMembers(ms => [...ms.filter(m => m.user_id !== p.user_id), { user_id: p.user_id, handle: p.handle, state: "in", muted: false, online: true }]); addSys(`@${p.handle} entró a la sala`); }
        if (p.kind === "leave") { setMembers(ms => ms.filter(m => m.user_id !== p.user_id)); addSys(`@${p.handle} salió`); }
        if (p.kind === "kick") {
          setMembers(ms => ms.filter(m => m.user_id !== p.user_id));
          if (p.purge) setLines(l => l.filter(x => !(x.kind === "msg" && x.m.user_id === p.user_id)));
          if (p.user_id === viewer) { setPhase("kicked"); void chan.current?.unsubscribe(); chan.current = null; } else addSys(`@${p.handle} ya no está en la sala`);
        }
        if (p.kind === "mute" || p.kind === "unmute") setMembers(ms => ms.map(m => m.user_id === p.user_id ? { ...m, muted: p.kind === "mute" } : m));
      })
      .on("broadcast", { event: "end" }, () => { setPhase("ended"); void loadDetail(); roomsChanged(); })
      .on("broadcast", { event: "look" }, ({ payload }) => {
        const p = payload as { style: RoomStyle | null; rules: string | null };
        setRoom(r => (r ? { ...r, style: p.style, rules: p.rules } : r));
      })
      .subscribe();
    chan.current = ch;
  }, [id, addMsg, addSys, loadDetail, viewer]);

  // Enter (or ask to).
  const enter = useCallback(async () => {
    const r = await joinRoom(id, code);
    if (r.error) {
      if (isVerifyError({ message: r.error })) { requestVerify(); setNote("Verifica tu cuenta para entrar a las salas."); }
      setPhase("error"); return;
    }
    if (r.state === "in") {
      const d = await loadDetail();
      if (!d) return;
      setLines(d.messages.map(m => ({ kind: "msg" as const, m })));
      setPhase("in");
      void listen();
      roomsChanged();
      track("chatroom_join", { mine: d.mine });
    } else {
      await loadDetail();
      setPhase(r.state === "requested" ? "requested" : r.state === "full" ? "full" : r.state === "blocked" ? "blocked" : "ended");
    }
  }, [id, code, loadDetail, listen]);

  useEffect(() => {
    if (viewer === undefined) return;
    if (viewer === null) { setPhase("login"); void loadDetail(); return; }
    void enter();
    return () => {
      if (chan.current) { void chan.current.unsubscribe(); chan.current = null; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, id]);

  // Keep the seat (ping), wait for a seat or for the owner's OK.
  useEffect(() => {
    if (phase === "in") { const iv = window.setInterval(() => void pingRoom(id), 45_000); return () => window.clearInterval(iv); }
    if (phase === "full") { const iv = window.setInterval(() => { if (document.visibilityState === "visible") void enter(); }, 20_000); return () => window.clearInterval(iv); }
    if (phase === "requested") {
      const iv = window.setInterval(async () => {
        const d = await roomDetail(id);
        if (d?.my_state === "left") void enter();
        if (d?.ended_at) setPhase("ended");
      }, 10_000);
      return () => window.clearInterval(iv);
    }
  }, [phase, id, enter]);

  // The end: when the clock runs out the server closes it within a minute.
  const msLeft = room ? Date.parse(room.ends_at) - now : 1;
  useEffect(() => {
    if (phase !== "in" || msLeft > 0) return;
    const t = window.setTimeout(async () => { const d = await loadDetail(); if (d?.ended_at) setPhase("ended"); }, 65_000);
    return () => window.clearTimeout(t);
  }, [phase, msLeft <= 0, loadDetail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === "ended" && room?.mine) void chatRules().then(setRules); }, [phase, room?.mine]);

  // Scroll: follow new messages unless the person scrolled up.
  useEffect(() => { const el = scroller.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [lines, phase]);

  const close = () => {
    if (phaseRef.current === "in" && room && !room.mine) void leaveRoom(id);
    if (chan.current) { void chan.current.unsubscribe(); chan.current = null; }
    roomsChanged();
    onClose();
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    const body = text.trim();
    const withDeco = deco;
    if ((!body && !withDeco.length) || !viewer) return;
    setText(""); setDeco([]); setPicking(false);
    stick.current = true;
    const err = await sendMsg(id, body, withDeco);
    if (err) { setText(body); setDeco(withDeco); setNote(chatError(err)); if (err.includes("ended")) setPhase("ended"); window.setTimeout(() => setNote(null), 3500); }
  };

  const share = async () => {
    if (!room) return;
    const url = roomLink(room.handle, id, room.mine && room.private ? room.invite : null);
    try {
      if (phone && navigator.share) await navigator.share({ title: room.topic, text: `Sala de chat: ${room.topic}`, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    } catch { /* cancelled */ }
    track("chatroom_share");
  };

  const mod = async (user: string, action: "kick" | "block" | "mute" | "unmute" | "accept" | "reject") => {
    const err = await moderate(id, user, action);
    if (err) { setNote(err.includes("full") ? "La sala está llena." : "No se pudo."); window.setTimeout(() => setNote(null), 3000); return; }
    if (action === "accept" || action === "reject") setMembers(ms => ms.filter(m => m.user_id !== user));
  };

  const inRoom = members.filter(m => m.state === "in");
  const online = inRoom.filter(m => m.online !== false);
  const requests = members.filter(m => m.state === "requested");
  const mine = !!room?.mine;
  const myMuted = members.find(m => m.user_id === viewer)?.muted;
  const title = room?.topic ?? "Sala de chat";
  const look = roomLook(room?.style);

  const head = (
    <div className="cr-head">
      {phone && <button type="button" className="cr-x" onClick={close} aria-label="Salir de la sala"><RIco d={RI.back} s={15} /></button>}
      {!phone && <span className="cr-ico" style={{ width: 22, height: 22 }}><RIco d={RI.chat} s={12} /></span>}
      <div className="cr-head__t">
        <b data-no-i18n="">{title}</b>
        {room && <small>Sala de <span data-no-i18n="">@{room.handle}</span>{phase === "in" ? ` · ${online.length} de ${room.max_members}` : ""}</small>}
      </div>
      {room && phase === "in" && <span className={`cr-timer ${msLeft < 5 * 60_000 ? "cr-timer--warn" : ""}`} aria-label="Tiempo que queda">{fmtClock(msLeft)}</span>}
      {!phone && <button type="button" className="cr-x" onClick={close} aria-label="Salir de la sala" title="Salir"><RIco d={RI.close} s={13} /></button>}
    </div>
  );

  const center = (ico: React.ReactNode, k: string, h: string, p?: React.ReactNode, cta?: React.ReactNode) => (
    <div className="cr-center">
      <span className="cr-big-ico">{ico}</span>
      <p className="cr-k">{k}</p>
      <h2 data-no-i18n="">{h}</h2>
      {p && <p className="cr-p">{p}</p>}
      {cta && <div className="cr-cta">{cta}</div>}
    </div>
  );

  let bodyEl: React.ReactNode;
  if (phase === "loading") bodyEl = <div className="cr-center"><p className="cr-p">Entrando…</p></div>;
  else if (phase === "login") bodyEl = center(<RIco d={RI.chat} s={26} />, "SALA DE CHAT", title, "Inicia sesión para entrar a la sala.", <a className="cr-btn" href="/login" style={{ display: "grid", placeItems: "center", textDecoration: "none" }}>Iniciar sesión</a>);
  else if (phase === "requested") bodyEl = center(<RIco d={RI.lock} s={26} />, "SALA PRIVADA", title, <>Le pediste entrar a <span data-no-i18n="">@{room?.handle}</span>. Cuando te acepte, entras solo.</>);
  else if (phase === "full") bodyEl = center(<RIco d={RI.users} s={26} />, `SALA LLENA · ${room?.seated ?? ""} / ${room?.max_members ?? ""}`, title, "Cuando alguien salga se libera un lugar. Deja esta ventana abierta y entras solo.", <button type="button" className="cr-btn cr-btn--ghost" onClick={close}>Ver otras salas</button>);
  else if (phase === "blocked") bodyEl = center(<RIco d={RI.lock} s={26} />, "NO PUEDES ENTRAR", title, "La dueña o el dueño de esta sala no te deja entrar.");
  else if (phase === "kicked") bodyEl = center(<RIco d={RI.close} s={26} />, "TE SACARON DE LA SALA", title, undefined, <button type="button" className="cr-btn cr-btn--ghost" onClick={close}>Cerrar</button>);
  else if (phase === "gone" || phase === "error") bodyEl = center(<RIco d={RI.chat} s={26} />, "SALA DE CHAT", phase === "gone" ? "Esta sala ya no existe" : title, note ?? (phase === "gone" ? "Las salas se borran al día siguiente de terminar." : "No se pudo entrar. Prueba de nuevo."), <button type="button" className="cr-btn cr-btn--ghost" onClick={close}>Cerrar</button>);
  else if (phase === "ended") {
    const mins = room ? Math.max(1, Math.round((Date.parse(room.ended_at ?? room.ends_at) - Date.parse(room.created_at)) / 60_000)) : 0;
    const trialsDone = mine && rules && rules.tier === null && rules.trials_left === 0;
    bodyEl = (
      <div className="cr-center">
        <span className="cr-big-ico"><RIco d={RI.chat} s={26} /></span>
        <p className="cr-k">LA SALA TERMINÓ</p>
        <h2 data-no-i18n="">«{title}»</h2>
        {room && (
          <div className="cr-group cr-stats">
            <div><b>{room.people}</b><small>personas</small></div>
            <div><b>{room.msg_count}</b><small>mensajes</small></div>
            <div><b>{mins >= 60 ? `${Math.round(mins / 6) / 10} h`.replace(".", ",") : `${mins} min`}</b><small>duró</small></div>
          </div>
        )}
        <p className="cr-p">Los mensajes ya se borraron. No quedan en ningún lado.</p>
        <div className="cr-cta">
          {trialsDone ? (<>
            <p className="cr-p" style={{ margin: 0 }}><b style={{ color: "var(--cr-ink)" }}>Usaste tus 2 salas de prueba.</b> Con Pro abres salas de 1 h o 3 h cuando quieras.</p>
            <a className="cr-btn" href="/pro" style={{ display: "grid", placeItems: "center", textDecoration: "none" }}>Hazte Pro</a>
          </>) : mine && rules?.can_open ? (
            <button type="button" className="cr-btn" onClick={() => { onClose(); window.setTimeout(() => window.dispatchEvent(new Event(OPEN_CREATE)), 50); }}>Abrir otra sala</button>
          ) : null}
          <button type="button" className="cr-btn cr-btn--ghost" onClick={close}>Cerrar</button>
        </div>
      </div>
    );
  } else if (panel === "people") {
    bodyEl = (
      <div className="cr-panel">
        {mine && requests.length > 0 && (<>
          <p className="cr-k">Quieren entrar · {requests.length}</p>
          <div className="cr-group">{requests.map(m => (
            <div key={m.user_id} className="cr-row">
              <RAv id={m.user_id} handle={m.handle} size={30} face={faces.get(m.user_id)} />
              <div className="cr-row__t"><b data-no-i18n="">@{m.handle}</b></div>
              <button type="button" className="cr-mini" onClick={() => mod(m.user_id, "reject")}>Rechazar</button>
              <button type="button" className="cr-btn" style={{ height: 28 }} onClick={() => mod(m.user_id, "accept")}>Aceptar</button>
            </div>))}
          </div>
        </>)}
        <p className="cr-k">En la sala · {online.length} de {room?.max_members}</p>
        <div className="cr-group">{inRoom.map(m => (
          <div key={m.user_id} className="cr-row">
            <RAv id={m.user_id} handle={m.handle} size={30} face={faces.get(m.user_id)} />
            <div className="cr-row__t"><a href={`/${m.handle}`} style={{ color: "inherit", textDecoration: "none" }}><b data-no-i18n="">@{m.handle}</b></a>
              <small>{m.user_id === room?.owner ? "Dueña/o de la sala" : m.muted ? "Silenciado" : m.online === false ? "Desconectado" : "En línea"}</small></div>
            {mine && m.user_id !== viewer && (<>
              <button type="button" className="cr-mini" onClick={() => mod(m.user_id, m.muted ? "unmute" : "mute")}>{m.muted ? "Dejar hablar" : "Silenciar"}</button>
              <button type="button" className="cr-mini cr-mini--danger" onClick={() => mod(m.user_id, "kick")}>Sacar</button>
              <button type="button" className="cr-mini cr-mini--danger" title="Sacar, borrar sus mensajes y no dejarle entrar a tus salas" onClick={() => mod(m.user_id, "block")}>Bloquear</button>
            </>)}
          </div>))}
        </div>
      </div>
    );
  } else {
    bodyEl = (
      <div className="cr-main">
        <div className="cr-msgs" ref={scroller} onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
          <div className="cr-sys">Esta sala y sus mensajes se borran a las {room ? hhmm(room.ends_at) : ""}</div>
          {lines.map(x => x.kind === "sys" ? <div key={x.id} className="cr-sys" data-no-i18n="">{x.text}</div> : (
            <div key={x.m.id} className="cr-m" tabIndex={mine || x.m.user_id === viewer ? 0 : undefined}>
              <RAv id={x.m.user_id} handle={x.m.handle} size={26} face={faces.get(x.m.user_id)} />
              <div className="cr-m__t">
                <b style={{ color: x.m.user_id === viewer ? "var(--cr-ac)" : nameColor(x.m.user_id) }} data-no-i18n="">{x.m.user_id === viewer ? "tú" : x.m.handle}</b>
                <time>{hhmm(x.m.at)}</time>
                {x.m.body && <p data-no-i18n="">{x.m.body}</p>}
                <MsgBlinkies items={x.m.deco} />
              </div>
              {(mine || x.m.user_id === viewer) && <button type="button" className="cr-m__del" onClick={() => void deleteMsg(x.m.id)} aria-label="Borrar mensaje"><RIco d={RI.trash} s={12} />Borrar</button>}
            </div>
          ))}
        </div>
        {!phone && (
          <aside className="cr-side" aria-label="En la sala">
            <p>En la sala · {online.length}</p>
            {online.map(m => (
              <a key={m.user_id} href={`/${m.handle}`} className="cr-person" style={{ textDecoration: "none" }}>
                <span className="cr-dot" /><RAv id={m.user_id} handle={m.handle} size={20} face={faces.get(m.user_id)} /><span data-no-i18n="">{m.user_id === viewer ? "tú" : m.handle}</span>{m.user_id === room?.owner && <em>Dueña/o</em>}
              </a>
            ))}
          </aside>
        )}
      </div>
    );
  }

  return (
    <section className={`cr-win ${phone ? "cr-win--phone" : "cr-win--dock"} ${look.cls}`} style={look.vars} data-mnemo-ui="" data-export-skip="" role="dialog" aria-label={`Sala de chat: ${title}`}
      onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }} onWheel={e => e.stopPropagation()}>
      {head}
      {room && phase === "in" && <div className="cr-line"><TimeBar startsAt={room.created_at} endsAt={room.ends_at} now={now} /></div>}
      {room?.rules && (phase === "in" || phase === "requested" || phase === "full") && (
        <button type="button" className="cr-pinned" aria-expanded={pinOpen} onClick={() => setPinOpen(v => !v)} aria-label="Mensaje fijado">
          <span className="cr-pinned__i" /><RIco d={RI.pin} s={14} />
          <div style={{ minWidth: 0, flex: 1 }}><b>Fijado por <span data-no-i18n="">@{room.handle}</span></b><p data-no-i18n="">{room.rules}</p></div>
        </button>
      )}
      {phase === "in" && (
        <div className="cr-tools">
          <button type="button" className="cr-tool" onClick={share}><RIco d={RI.link} s={13} />{copied ? "Link copiado" : "Compartir"}</button>
          <button type="button" className="cr-tool" aria-pressed={panel === "people"} onClick={() => setPanel(p => p ? null : "people")}>
            <RIco d={RI.users} s={13} />{panel ? "Volver al chat" : (online.length === 1 ? "1 persona" : `${online.length} personas`)}{mine && requests.length > 0 && !panel && <span style={{ background: "#ff3d8b", color: "#fff", borderRadius: 8, padding: "0 5px", fontSize: 10.5 }}>{requests.length}</span>}
          </button>
          {mine && !confirmEnd && room && <button type="button" className="cr-tool" onClick={() => openRoomLook(id, { style: room.style, rules: room.rules })}><RIco d={RI.brush} s={13} />Personalizar</button>}
          {mine && (confirmEnd
            ? <><span className="cr-tool" style={{ cursor: "default", marginLeft: "auto" }}>¿Terminar ahora?</span>
                <button type="button" className="cr-tool cr-tool--end" style={{ marginLeft: 0 }} onClick={async () => { setConfirmEnd(false); if (await endRoom(id)) { setPhase("ended"); void loadDetail(); roomsChanged(); } }}>Sí, terminar</button>
                <button type="button" className="cr-tool" onClick={() => setConfirmEnd(false)}>No</button></>
            : <button type="button" className="cr-tool cr-tool--end" onClick={() => setConfirmEnd(true)}><RIco d={RI.close} s={12} />Terminar sala</button>)}
        </div>
      )}
      {bodyEl}
      {note && phase === "in" && <div className="cr-note" role="status">{note}</div>}
      {phase === "in" && !panel && picking && library.length > 0 && (
        <div className="cr-deco-pick" role="group" aria-label="Tus blinkies">
          <p>Tus blinkies · elige hasta 3 para tu mensaje</p>
          <div className="cr-deco-grid">
            {library.map(b => {
              const on = deco.some(d => d.id === b.id);
              const [w] = BLINKIE_SIZE[b.kind];
              return (
                <button key={b.id} type="button" aria-pressed={on} aria-label={b.text || "Blinkie"}
                  onClick={() => setDeco(d => (on ? d.filter(x => x.id !== b.id) : d.length >= 3 ? d : [...d, b]))}>
                  <Blinkie b={b} scale={w > 200 ? .5 : .85} />
                </button>
              );
            })}
          </div>
        </div>
      )}
      {phase === "in" && !panel && deco.length > 0 && (
        <div className="cr-deco-sel" aria-label="Blinkies de tu mensaje">
          {deco.map(b => { const [w] = BLINKIE_SIZE[b.kind]; return <button key={b.id} type="button" onClick={() => setDeco(d => d.filter(x => x.id !== b.id))} aria-label="Sacar blinkie" style={{ border: 0, padding: 0, background: "none", cursor: "pointer", lineHeight: 0 }}><Blinkie b={b} live scale={w > 200 ? .5 : .85} /></button>; })}
        </div>
      )}
      {phase === "in" && !panel && (
        <form className="cr-compose" onSubmit={e => { e.preventDefault(); void send(); }}>
          {library.length > 0 && !myMuted && (
            <button type="button" className="cr-deco-btn" aria-pressed={picking} aria-label="Poner blinkies" title="Tus blinkies" onClick={() => setPicking(v => !v)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><rect x="2.5" y="7" width="19" height="10" rx="2" /><path d="M7 12h.01M12 12h.01M17 12h.01" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
          )}
          <textarea value={text} maxLength={500} rows={1} disabled={!!myMuted} placeholder={myMuted ? "Te silenciaron en esta sala" : "Escribe sobre el tema…"} aria-label="Mensaje"
            onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !phone) { e.preventDefault(); void send(); } }} />
          <button type="submit" className="cr-btn cr-btn--icon" aria-label="Enviar" disabled={(!text.trim() && !deco.length) || !!myMuted}><RIco d={RI.send} s={16} /></button>
        </form>
      )}
    </section>
  );
}

/** "Abrir una sala de chat". */
export function CreateRoom({ phone, onClose }: { phone: boolean; onClose: () => void }) {
  const viewer = useViewerId();
  const [rules, setRules] = useState<ChatRules | null | undefined>(undefined);
  const [topic, setTopic] = useState("");
  const [prefs, setPrefs] = useState<ChatPrefs | null>(null);
  const [pinned, setPinned] = useState("");
  useEffect(() => { void myChatPrefs().then(p => { setPrefs(p); setPinned(p?.rules ?? ""); }); }, []);
  useEffect(() => { const again = () => void myChatPrefs().then(p => { setPrefs(p); }); window.addEventListener("ml-chatrooms-changed", again); return () => window.removeEventListener("ml-chatrooms-changed", again); }, []);
  const [minutes, setMinutes] = useState(30);
  const [priv, setPriv] = useState(false);
  const [feed, setFeed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { void chatRules().then(r => { setRules(r); if (r && r.minutes.includes(60)) setMinutes(60); }); }, []);
  const free = rules ? rules.tier === null : false;
  const meFace = useFaces(viewer ? [viewer] : []).get(viewer ?? "");
  const handle = meFace?.handle || "tu_usuario";
  const preview: LiveRoom = useMemo(() => ({
    id: "preview", owner: viewer ?? "x", handle, topic: topic.trim() || "Tu tema de conversación", private: priv, max_members: rules?.max_members ?? 20, seated: 1,
    created_at: new Date().toISOString(), ends_at: new Date(Date.now() + minutes * 60_000).toISOString(), my_state: "in", faces: viewer ? [viewer] : [], tier: rules?.tier ?? null, style: prefs?.style,
  }), [viewer, topic, priv, rules, minutes, handle, prefs]);

  const submit = async () => {
    setErr(null);
    if (topic.trim().length < 3) { setErr("Escribe el tema (mínimo 3 caracteres)."); return; }
    setBusy(true);
    const r = await openRoom(topic, minutes, priv, feed, pinned.trim() || null);
    setBusy(false);
    if (r.error) { if (isVerifyError({ message: r.error })) requestVerify(); setErr(chatError(r.error)); return; }
    track("chatroom_open", { minutes, private: priv });
    roomsChanged();
    onClose();
    if (r.id) window.setTimeout(() => openChatRoom(r.id!), 30);
  };

  const opts = [30, 60, 180];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2147481300, background: phone ? undefined : "rgba(0,0,0,.4)", display: "grid", placeItems: phone ? "stretch" : "center" }}
      data-mnemo-ui="" data-export-skip="" onMouseDown={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} onKeyDown={e => { if (e.key === "Escape") onClose(); e.stopPropagation(); }}>
      <section className="gf-win" role="dialog" aria-label="Abrir una sala de chat"
        style={{ width: phone ? "100%" : "min(440px, calc(100vw - 28px))", height: phone ? "100%" : "auto", maxHeight: phone ? "100%" : "calc(100vh - 40px)", borderRadius: phone ? 0 : 18, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div className={phone ? "gf-head gf-head--phone" : "gf-head"}>
          <h2 className="gf-title" style={{ flex: 1, fontSize: 20 }}>Abrir una sala de chat</h2>
          <button type="button" className="gf-btn gf-btn--round" onClick={onClose} aria-label="Cerrar"><RIco d={RI.close} s={14} /></button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 18px" }}>
          {!(rules && rules.tier === null && rules.trials_left === 0) && <div style={{ display: "grid", placeItems: "center", padding: "16px 0 4px" }}><SalaCard room={preview} style={{ width: "min(320px, 100%)", pointerEvents: "none" }} /></div>}
          {rules === undefined ? <p style={{ color: "var(--gf-ink3)" }}>Cargando…</p> : rules === null ? <p>No se pudo cargar. Prueba de nuevo.</p> : rules.beta_closed ? (
            <p className="gf-group" style={{ padding: 14, marginTop: 14 }}>Las salas están en prueba. Muy pronto podrás abrir la tuya.</p>
          ) : free && rules.trials_left === 0 ? (
            // Paywall (2026-12-01): the 2 free trial rooms are used up.
            <div style={{ marginTop: 14 }}>
              <div className="gf-group" style={{ padding: 16 }}>
                <b style={{ display: "block", font: "800 18px var(--gf-font)" }}>Usaste tus 2 salas de prueba</b>
                <p style={{ margin: "6px 0 12px", font: "500 13.5px/1.45 var(--gf-font)", color: "var(--gf-ink2)" }}>Con myLand Pro abres salas cuando quieras y hablas más tiempo.</p>
                {[["Pro", `${priceLabel("pro", "es")} USD/mes`, "1 sala abierta a la vez · 30 min, 1 h o 3 h · hasta 20 personas"],
                  ["Fundador", `${priceLabel("founder", "es")} USD/mes`, "2 salas abiertas a la vez · 30 min, 1 h o 3 h · hasta 30 personas"]].map(([n, pr, d]) => (
                  <div key={n} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 0", borderTop: "0.5px solid var(--gf-hair)" }}>
                    <span style={{ color: "var(--gf-lima-text)", marginTop: 1 }}><RIco d={RI.check} s={16} /></span>
                    <div style={{ flex: 1 }}><b style={{ font: "700 14.5px var(--gf-font)" }}>{n}</b> <span style={{ font: "600 12.5px var(--gf-font)", color: "var(--gf-ink3)" }}>{pr}</span>
                      <small style={{ display: "block", font: "500 12.5px/1.4 var(--gf-font)", color: "var(--gf-ink2)" }}>{d}</small></div>
                  </div>
                ))}
              </div>
              <a href="/pro" className="gf-btn gf-btn--lima" onClick={() => track("chatroom_paywall")}
                style={{ width: "100%", justifyContent: "center", height: 46, borderRadius: 999, marginTop: 14, fontSize: 15.5, textDecoration: "none", boxSizing: "border-box" }}>Hazte Pro</a>
              <button type="button" className="gf-btn" onClick={onClose} style={{ width: "100%", justifyContent: "center", height: 42, borderRadius: 999, marginTop: 8 }}>Ahora no</button>
              <p style={{ margin: "10px 4px 0", font: "500 12.5px/1.45 var(--gf-font)", color: "var(--gf-ink3)", textAlign: "center" }}>Puedes seguir uniéndote gratis a las salas de los demás.</p>
            </div>
          ) : (<>
            {free && (
              <div className="gf-group" style={{ display: "flex", gap: 12, alignItems: "center", padding: 12, marginTop: 14 }}>
                <span style={{ width: 36, height: 36, borderRadius: 18, flex: "none", display: "grid", placeItems: "center", font: "800 17px var(--gf-font)", background: "var(--gf-gel-lima)", color: "var(--gf-lima-ink)", boxShadow: "var(--gf-gel-lima-edge)" }}>{rules.trials_left ?? 0}</span>
                <div><b style={{ display: "block", font: "700 14.5px var(--gf-font)" }}>{rules.trials_left ? `Te quedan ${rules.trials_left} ${rules.trials_left === 1 ? "sala" : "salas"} de prueba` : "Usaste tus salas de prueba"}</b>
                  <small style={{ font: "500 12.5px/1.35 var(--gf-font)", color: "var(--gf-ink2)" }}>De 30 minutos. Con Pro abres salas de 1 h o 3 h cuando quieras.</small></div>
              </div>
            )}
            <p className="gf-foot" style={{ margin: "16px 2px 7px" }}>TEMA DE LA CONVERSACIÓN</p>
            <input className="gf-field" value={topic} maxLength={80} autoFocus={!phone} placeholder="¿De qué quieres hablar?" aria-label="Tema de la conversación"
              onChange={e => setTopic(e.target.value)} style={{ width: "100%", boxSizing: "border-box", height: 42, fontSize: 16 }} />
            <p style={{ margin: "6px 4px 0", font: "500 12px var(--gf-font)", color: "var(--gf-ink3)" }}>{topic.trim().length} / 80 · Es el título de la sala</p>
            <p className="gf-foot" style={{ margin: "16px 2px 7px" }}>REGLAS O DESCRIPCIÓN (QUEDA FIJADA ARRIBA)</p>
            <textarea className="gf-field" value={pinned} maxLength={300} rows={2} placeholder="Ej.: Hablamos de música de los 2000. Sin spam." aria-label="Reglas o descripción"
              onChange={e => setPinned(e.target.value)} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", minHeight: 60, padding: "10px 12px", font: "500 15px/1.4 var(--gf-font)", borderRadius: 12 }} />
            <button type="button" className="gf-btn" onClick={() => openRoomLook(null)} style={{ marginTop: 10, display: "inline-flex", alignItems: "center", gap: 6 }}><RIco d={RI.brush} s={14} />Personalizar el estilo</button>
            <p className="gf-foot" style={{ margin: "16px 2px 7px" }}>DURACIÓN</p>
            <div className="gf-seg" role="radiogroup" aria-label="Duración">
              {opts.map(m => {
                const ok = rules.minutes.includes(m);
                return <button key={m} type="button" role="radio" aria-checked={minutes === m} aria-selected={minutes === m}
                  onClick={() => ok ? setMinutes(m) : (window.location.href = "/pro")} style={{ flex: 1, opacity: ok ? 1 : .55, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                  {m === 30 ? "30 min" : m === 60 ? "1 hora" : "3 horas"}{!ok && <RIco d={RI.lock} s={11} />}</button>;
              })}
            </div>
            <p className="gf-foot" style={{ margin: "16px 2px 7px" }}>QUIÉN PUEDE ENTRAR</p>
            <div className="gf-seg" role="radiogroup" aria-label="Quién puede entrar">
              <button type="button" role="radio" aria-checked={!priv} aria-selected={!priv} onClick={() => setPriv(false)} style={{ flex: 1 }}>Cualquiera</button>
              <button type="button" role="radio" aria-checked={priv} aria-selected={priv} onClick={() => setPriv(true)} style={{ flex: 1 }}>Con invitación</button>
            </div>
            <p style={{ margin: "6px 4px 0", font: "500 12px/1.4 var(--gf-font)", color: "var(--gf-ink3)" }}>{priv ? "Nadie lee la sala sin entrar. Entran con tu link o si aceptas su pedido." : "Cualquier cuenta verificada entra con un toque."}</p>
            <div className="gf-group" style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", marginTop: 16 }}>
              <div style={{ flex: 1 }}><b style={{ display: "block", font: "600 14.5px var(--gf-font)" }}>Mostrar en el Feed</b><small style={{ font: "500 12.5px var(--gf-font)", color: "var(--gf-ink3)" }}>Arriba del Feed mientras esté abierta</small></div>
              <button type="button" className="gf-switch" role="switch" aria-checked={feed} data-on={feed ? "" : undefined} onClick={() => setFeed(v => !v)} aria-label="Mostrar en el Feed"><i /></button>
            </div>
            <p style={{ margin: "12px 4px 0", font: "500 12.5px/1.45 var(--gf-font)", color: "var(--gf-ink3)" }}>Hasta {rules.max_members} personas. Cuando termina, todos los mensajes se borran.</p>
            {err && <p role="alert" style={{ margin: "12px 4px 0", font: "600 13px var(--gf-font)", color: "#d93025" }}>{err}</p>}
            {err?.includes("Pro") && <a href="/pro" className="gf-btn gf-btn--lima" style={{ width: "100%", justifyContent: "center", height: 44, borderRadius: 999, marginTop: 10, textDecoration: "none" }}>Hazte Pro</a>}
            <button type="button" className="gf-btn gf-btn--lima" disabled={busy || !rules.can_open} onClick={submit}
              style={{ width: "100%", justifyContent: "center", height: 46, borderRadius: 999, marginTop: 16, fontSize: 15.5 }}>
              {busy ? "Abriendo…" : !rules.can_open ? (rules.live >= rules.max_live ? "Ya tienes una sala abierta" : free ? "Usaste tus salas de prueba" : "No puedes abrir salas ahora") : free ? "Abrir sala de prueba" : "Abrir sala"}
            </button>
          </>)}
        </div>
      </section>
    </div>
  );
}

/** Mounted once: shows the room window / the create sheet; opens ?sala=<id>&k=<code> links. */
export function ChatRoomHost() {
  const phone = usePhone();
  const [open, setOpen] = useState<{ id: string; code: string | null } | null>(null);
  const [creating, setCreating] = useState(false);
  const [looking, setLooking] = useState<{ room: string | null; start?: { style: RoomStyle | null; rules: string | null } } | null>(null);
  useEffect(() => {
    const onLook = (e: Event) => setLooking((e as CustomEvent<{ room: string | null; start?: { style: RoomStyle | null; rules: string | null } }>).detail);
    window.addEventListener(OPEN_LOOK, onLook);
    return () => window.removeEventListener(OPEN_LOOK, onLook);
  }, []);
  useEffect(() => {
    const onOpen = (e: Event) => { const d = (e as CustomEvent<{ id: string; code: string | null }>).detail; setCreating(false); setOpen(d); };
    const onCreate = () => { setOpen(null); setCreating(true); };
    window.addEventListener(OPEN_ROOM, onOpen);
    window.addEventListener(OPEN_CREATE, onCreate);
    try {
      const sp = new URLSearchParams(window.location.search);
      const id = sp.get("sala");
      if (id && /^[0-9a-f-]{36}$/i.test(id)) {
        setOpen({ id, code: sp.get("k") });
        sp.delete("sala"); sp.delete("k");
        const q = sp.toString();
        window.history.replaceState(window.history.state, "", window.location.pathname + (q ? `?${q}` : "") + window.location.hash);
      }
    } catch { /* no URL */ }
    return () => { window.removeEventListener(OPEN_ROOM, onOpen); window.removeEventListener(OPEN_CREATE, onCreate); };
  }, []);
  return (
    <>
      {open && <ChatWindow key={open.id} id={open.id} code={open.code} phone={phone} onClose={() => setOpen(null)} />}
      {creating && <CreateRoom phone={phone} onClose={() => setCreating(false)} />}
      {looking && <RoomLookEditor room={looking.room} start={looking.start} phone={phone} onClose={() => setLooking(null)} />}
    </>
  );
}
