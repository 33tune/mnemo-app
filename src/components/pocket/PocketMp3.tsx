"use client";
/**
 * Pocket OS › MP3 (2026-12-14): the approved prototype's four devices (iPod Classic, Windows Media Player, BlackBerry,
 * Minimalista oscuro), each with its own menu, on real data:
 *  - songs = card.proPlayer.tracks (the same list the room's player plays), one audio engine for both (roomAudio.ts);
 *  - uploading = the room's existing upload (CanvasBoard › uploadSong → uploadToStorage) with the same checks as
 *    PlayerSection (Pro / Fundador, 3 songs, 8 MB, MP3 only): LIMITS via songLimits();
 *  - style and options = card.proPlayer (skin, look, loop, shuffle, on, phone). Using the player is Pro / Fundador: without
 *    it the owner explores and tries everything, and «Aplicar» / turning it on opens the paywall (usePocketMp3 in PocketOS).
 */
import React, { useRef, useState } from "react";
import { MP3_OPTS as SKIN_OPTS, MP3_SKINS as SKINS, type Mp3Skin } from "@/lib/pocket";
import { openPaywall } from "@/components/pro/Paywall";

export type Mp3View = "now" | "menu" | "songs" | "style" | "options";
export interface Song { id: string; title: string; artist: string; dur: number }
interface SkinLook { c?: string; v?: string }
export interface PlayerCfg {
  on: boolean; skin: Mp3Skin; look: Partial<Record<Mp3Skin, SkinLook>>;
  loop: "off" | "list" | "one"; shuffle: boolean; phone: "top" | "bottom";
}
const TITLE_MAX = 60;
const LOOP_LABEL: Record<PlayerCfg["loop"], string> = { off: "No", list: "Toda la lista", one: "Una canción" };
const fmt = (s: number) => (s > 0 && isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
/** A song's length is known once it loaded (the engine reads it then): blank until. */
const fmtDur = (s: number) => (s > 0 ? fmt(s) : "");
const pctOf = (m: Music) => (m.track && m.track.dur > 0 ? Math.min(100, (m.t / m.track.dur) * 100) : 0);
const artOf = (k: number) => `linear-gradient(145deg, hsl(${(300 + k * 70) % 360} 85% 72%), hsl(${(250 + k * 70) % 360} 70% 38%))`;

/** What the four devices need. Built in PocketOS from the card, the engine and the plan (usePocketMp3). */
export interface Music {
  /** "pro" = this account may upload songs (LIMITS songs > 0); "free" = it may not. */
  plan: "pro" | "free";
  songs: Song[]; cfg: PlayerCfg; setCfg: (p: Partial<PlayerCfg>) => void; setLook: (skin: Mp3Skin, p: SkinLook) => void;
  lookOf: (skin: Mp3Skin) => { c: string; v: string };
  i: number; track: Song | undefined; playing: boolean; t: number; max: number; songMb: number; busy: boolean; err: string | null; clearErr: () => void;
  toggle: () => void; go: (d: number) => void; playAt: (k: number) => void; seek: (s: number) => void;
  add: (f: File | undefined) => void; rename: (id: string, title: string) => void; remove: (id: string) => void;
}

// ── Small icons (stroke, 24 grid) ────────────────────────────────────────────────────────────────────────────────
const P = {
  prev: "M6 5v14M19 5L9 12l10 7z", next: "M18 5v14M5 5l10 7-10 7z", play: "M7 4l13 8-13 8z", pause: "M7 4h4v16H7zM13 4h4v16h-4z", stop: "M6 6h12v12H6z",
  back: "M15 5l-7 7 7 7", down: "M6 9l6 6 6-6", close: "M6 6l12 12M18 6L6 18", dots: "M5 12h.01M12 12h.01M19 12h.01", list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  shuffle: "M16 4h4v4M4 20L20 4M20 16v4h-4M15 15l5 5M4 4l5 5", repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  plus: "M12 5v14M5 12h14", vol: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6", lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  check: "M5 12.5l4.5 4.5L19 7.5", music: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
};
function I({ n, s = 16, w = 2, fill }: { n: keyof typeof P; s?: number; w?: number; fill?: boolean }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
}

// ── Shared pieces (logic only: every device draws them its own way) ──────────────────────────────────────────────
function useFilePicker(m: Music) {
  const ref = useRef<HTMLInputElement>(null);
  const input = <input ref={ref} type="file" accept="audio/mpeg,.mp3" hidden onChange={e => { m.add(e.target.files?.[0]); e.target.value = ""; }} />;
  return { pick: () => ref.current?.click(), input };
}
const addLabel = (m: Music) => (m.busy ? "Subiendo…" : `Agregar canción (MP3, hasta ${m.songMb} MB)`);
const canAdd = (m: Music) => m.plan === "pro" && m.songs.length < m.max;

interface AppProps { music: Music; owner: boolean; onHome: () => void; initial?: Mp3View }

export default function Mp3App(p: AppProps) {
  const skin = p.music.cfg.skin;
  return (
    <div className="pk-x-root" key={skin}>
      {skin === "ipod" && <Ipod {...p} />}
      {skin === "wmp" && <Wmp {...p} />}
      {skin === "bb" && <Bb {...p} />}
      {skin === "min" && <Minimal {...p} />}
    </div>
  );
}

/** A device's miniature, for the four style pickers. */
function Thumb({ id }: { id: Mp3Skin }) { return <span className={`pk-xthumb pk-xthumb--${id}`} aria-hidden="true"><i /><b /></span>; }

// ═══ 1 · iPod Classic ═══════════════════════════════════════════════════════════════════════════════════════════
type IpodView = "now" | "menu" | "songs" | "song" | "style" | "case" | "screen" | "rename";
function Ipod({ music: m, owner, onHome, initial }: AppProps) {
  const look = m.lookOf("ipod");
  const [view, setView] = useState<IpodView>(initial === "menu" || initial === "options" ? "menu" : initial === "songs" ? "songs" : initial === "style" ? "style" : "now");
  const [sel, setSel] = useState(0);
  const [song, setSong] = useState<Song | null>(null);
  const [draft, setDraft] = useState("");
  const file = useFilePicker(m);
  const open = (v: IpodView) => { setView(v); setSel(0); };
  const parent: Record<IpodView, IpodView | "exit"> = { now: "menu", menu: "exit", songs: "menu", song: "songs", style: "menu", case: "menu", screen: "menu", rename: "song" };
  const up = () => { const to = parent[view]; if (to === "exit") onHome(); else open(to); };

  type Item = { label: string; right?: string; go?: boolean; act: () => void; on?: boolean };
  const items: Item[] = (() => {
    if (view === "menu") return [
      { label: "Reproduciendo", go: true, act: () => open("now") },
      { label: "Canciones", go: true, act: () => open("songs") },
      ...(owner ? [
        { label: "Estilo del reproductor", go: true, act: () => open("style") },
        { label: "Carcasa", go: true, act: () => open("case") },
        { label: "Pantalla", go: true, act: () => open("screen") },
        { label: "Repetir", right: LOOP_LABEL[m.cfg.loop], act: () => m.setCfg({ loop: m.cfg.loop === "list" ? "one" : m.cfg.loop === "one" ? "off" : "list" }) },
        { label: "Aleatorio", right: m.cfg.shuffle ? "Sí" : "No", act: () => m.setCfg({ shuffle: !m.cfg.shuffle }) },
        { label: "En mi sala", right: m.cfg.on ? "Sí" : "No", act: () => m.setCfg({ on: !m.cfg.on }) },
      ] : []),
      { label: "Salir a Inicio", act: onHome },
    ];
    if (view === "songs") return [
      ...m.songs.map((s, k) => ({ label: s.title, right: fmtDur(s.dur), on: k === m.i, act: () => { if (owner) { setSong(s); open("song"); } else m.playAt(k); } })),
      ...(owner && canAdd(m) ? [{ label: m.busy ? "Subiendo…" : "Agregar canción…", act: file.pick }] : []),
    ];
    if (view === "song" && song) return [
      { label: "Reproducir", act: () => { m.playAt(m.songs.findIndex(s => s.id === song.id)); open("now"); } },
      { label: "Cambiar nombre", go: true, act: () => { setDraft(song.title); open("rename"); } },
      { label: "Sacar de la lista", act: () => { m.remove(song.id); open("songs"); } },
    ];
    if (view === "style") return SKINS.map(s => ({ label: s.label, on: m.cfg.skin === s.id, act: () => m.setCfg({ skin: s.id }) }));
    if (view === "case") return SKIN_OPTS.ipod.c.opts.map(([id, l]) => ({ label: l, on: look.c === id, act: () => m.setLook("ipod", { c: id }) }));
    if (view === "screen") return SKIN_OPTS.ipod.v.opts.map(([id, l]) => ({ label: l, on: look.v === id, act: () => m.setLook("ipod", { v: id }) }));
    return [];
  })();
  const title: Record<IpodView, string> = { now: "Reproduciendo", menu: "myLand", songs: `Canciones ${m.songs.length}/${m.plan === "pro" ? m.max : 0}`, song: song?.title ?? "", style: "Estilo", case: "Carcasa", screen: "Pantalla", rename: "Cambiar nombre" };
  const center = () => {
    if (view === "now") return m.toggle();
    if (view === "rename" && song) { m.rename(song.id, draft || song.title); open("songs"); return; }
    items[sel]?.act();
  };
  const scroll = (d: number) => { if (items.length) setSel(s => (s + d + items.length) % items.length); else if (view === "now" && m.track) m.seek(m.t + d * 5); };
  const lockNote = view === "songs" && owner && m.plan === "free";

  return (
    <div className={`pk-x pk-x-ipod pk-ipod--${look.c}`} tabIndex={0} aria-label="iPod Classic"
      onKeyDown={e => { if (e.key === "ArrowDown") scroll(1); else if (e.key === "ArrowUp") scroll(-1); else if (e.key === "Enter") center(); else if (e.key === "Escape") up(); }}>
      {file.input}
      <div className="pk-x-ipod__top">
        <button type="button" className="pk-x-exit" onClick={onHome}><I n="back" s={13} w={2.4} />Inicio</button>
        <span className="pk-x-ipod__brand">myLand</span>
      </div>
      <div className={`pk-x-ipod__lcd pk-lcd--${look.v}`}>
        <div className="pk-lcd__bar"><span>{title[view]}</span><span className="pk-lcd__icons">{m.playing ? <I n="play" s={9} fill /> : <I n="pause" s={9} fill />}<i className="pk-lcd__batt" /></span></div>
        {view === "now" && (m.track ? (
          <div className="pk-lcd__now">
            <div className="pk-lcd__art" style={{ background: artOf(m.i) }} />
            <div className="pk-lcd__meta"><b>{m.track.title}</b><span>@{m.track.artist}</span><span>Canción {m.i + 1} de {m.songs.length}</span></div>
            <div className="pk-lcd__prog"><i style={{ width: `${pctOf(m)}%` }} /><em style={{ left: `${pctOf(m)}%` }} /></div>
            <div className="pk-lcd__times"><span>{fmt(m.t)}</span><span>{m.cfg.shuffle ? "Aleatorio" : m.cfg.loop === "one" ? "Repetir 1" : ""}</span><span>-{fmt(m.track.dur - m.t)}</span></div>
          </div>
        ) : <div className="pk-lcd__empty">Sin canciones<small>{owner ? (m.plan === "free" ? "El reproductor es de myLand Pro" : "MENU › Canciones › Agregar") : ""}</small></div>)}
        {view === "rename" && (
          <div className="pk-lcd__rename">
            <input value={draft} maxLength={TITLE_MAX} autoFocus onChange={e => setDraft(e.target.value)} aria-label="Nombre de la canción" />
            <small>{draft.length}/{TITLE_MAX} · botón del centro = Listo</small>
          </div>
        )}
        {view !== "now" && view !== "rename" && (
          <ul className="pk-lcd__list" role="listbox" aria-label={title[view]}>
            {items.map((it, k) => (
              <li key={it.label + k} role="option" aria-selected={k === sel} className={k === sel ? "sel" : ""} onMouseEnter={() => setSel(k)} onClick={() => { setSel(k); it.act(); }}>
                <span>{it.on && <I n="check" s={10} w={3} />}{it.label}</span><span>{it.right}{it.go && " ›"}</span>
              </li>
            ))}
            {lockNote && <li className="pk-lcd__lock" onClick={() => openPaywall("music")}><I n="lock" s={10} />Hazte Pro para subir canciones</li>}
            {view === "songs" && owner && m.plan === "pro" && <li className="pk-lcd__hint">MP3 · hasta {m.songMb} MB · máx. {m.max}</li>}
            {m.err && view === "songs" && <li className="pk-lcd__err">{m.err}</li>}
          </ul>
        )}
      </div>
      <div className="pk-x-ipod__wheel" onWheel={e => { e.stopPropagation(); scroll(e.deltaY > 0 ? 1 : -1); }}>
        <button type="button" className="pk-wh pk-wh--menu" onClick={up} aria-label="Menú (volver)">MENU</button>
        <button type="button" className="pk-wh pk-wh--prev" onClick={() => (view === "now" ? m.go(-1) : scroll(-1))} aria-label="Anterior"><I n="prev" s={14} fill /></button>
        <button type="button" className="pk-wh pk-wh--next" onClick={() => (view === "now" ? m.go(1) : scroll(1))} aria-label="Siguiente"><I n="next" s={14} fill /></button>
        <button type="button" className="pk-wh pk-wh--pp" onClick={m.toggle} aria-label="Play / pausa"><I n="play" s={10} fill /><I n="pause" s={10} fill /></button>
        <button type="button" className="pk-wh pk-wh--center" onClick={center} aria-label="Seleccionar" />
      </div>
    </div>
  );
}

// ═══ 2 · Windows Media Player ═══════════════════════════════════════════════════════════════════════════════════
type WmpTab = "now" | "lib" | "look";
function Wmp({ music: m, owner, onHome, initial }: AppProps) {
  const look = m.lookOf("wmp");
  const [tab, setTab] = useState<WmpTab>(initial === "songs" ? "lib" : initial === "style" || initial === "options" || initial === "menu" ? (owner ? "look" : "now") : "now");
  const file = useFilePicker(m);
  const tabs: [WmpTab, string][] = [["now", "Reproduciendo"], ["lib", "Biblioteca"], ...(owner ? [["look", "Apariencia"] as [WmpTab, string]] : [])];
  return (
    <div className={`pk-x pk-x-wmp pk-wmp--${look.c}`} aria-label="Windows Media Player">
      {file.input}
      <div className="pk-wmp__title">
        <button type="button" className="pk-x-exit" onClick={onHome}><I n="back" s={12} w={2.6} />Inicio</button>
        <span className="pk-wmp__name"><i />Reproductor · myLand</span>
        <span className="pk-wmp__winbtns"><b aria-hidden="true">_</b><button type="button" onClick={onHome} aria-label="Cerrar y volver al Inicio"><I n="close" s={11} w={3} /></button></span>
      </div>
      <div className="pk-wmp__tabs" role="tablist">
        {tabs.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      <div className="pk-wmp__body">
        {tab === "now" && (
          <div className={`pk-wmp__vis pk-vis--${look.v}${m.playing ? " on" : ""}`} aria-hidden="true">
            {look.v === "bars" && <div className="pk-vis__bars">{[...Array(22)].map((_, k) => <i key={k} style={{ animationDelay: `${(k * 37) % 400}ms`, animationDuration: `${520 + ((k * 53) % 380)}ms` }} />)}</div>}
            {look.v === "wave" && <svg viewBox="0 0 300 120" preserveAspectRatio="none"><path className="w1" d="M0 60 Q 25 10 50 60 T 100 60 T 150 60 T 200 60 T 250 60 T 300 60" /><path className="w2" d="M0 60 Q 25 100 50 60 T 100 60 T 150 60 T 200 60 T 250 60 T 300 60" /></svg>}
            {look.v === "ambient" && <div className="pk-vis__amb"><i /><i /><i /></div>}
            <div className="pk-wmp__track"><b>{m.track?.title ?? "Sin canciones"}</b><span>{m.track ? `@${m.track.artist}` : ""}</span></div>
          </div>
        )}
        {tab === "lib" && (
          <div className="pk-wmp__lib">
            <table>
              <thead><tr><th>#</th><th>Título</th><th>Duración</th>{owner && <th aria-label="Sacar" />}</tr></thead>
              <tbody>
                {m.songs.map((s, k) => (
                  <tr key={s.id} className={k === m.i ? "cur" : ""} onDoubleClick={() => m.playAt(k)}>
                    <td>{k === m.i && m.playing ? <I n="play" s={9} fill /> : k + 1}</td>
                    <td>{owner ? <input value={s.title} maxLength={TITLE_MAX} onChange={e => m.rename(s.id, e.target.value)} aria-label={`Nombre de la canción ${k + 1}`} /> : <button type="button" onClick={() => m.playAt(k)}>{s.title}</button>}</td>
                    <td>{fmtDur(s.dur)}</td>
                    {owner && <td><button type="button" className="pk-wmp__x" onClick={() => m.remove(s.id)} aria-label={`Sacar ${s.title}`}><I n="close" s={10} w={3} /></button></td>}
                  </tr>
                ))}
                {!m.songs.length && <tr><td colSpan={4} className="pk-wmp__empty">La biblioteca está vacía.</td></tr>}
              </tbody>
            </table>
            {owner && (
              <div className="pk-wmp__libfoot">
                {m.plan === "free" ? <span className="pk-wmp__lock"><I n="lock" s={12} />El reproductor es de myLand Pro. <u role="button" tabIndex={0} onClick={() => openPaywall("music")}>Hazte Pro</u></span>
                  : canAdd(m) ? <button type="button" className="pk-xp-btn" disabled={m.busy} onClick={file.pick}>{addLabel(m)}</button>
                  : <span>Llegaste a {m.max} canciones. Saca una para agregar otra.</span>}
                <span className="pk-wmp__count">{m.songs.length} de {m.plan === "pro" ? m.max : 0}</span>
              </div>
            )}
            {m.err && <p className="pk-wmp__err" role="alert">{m.err}</p>}
          </div>
        )}
        {tab === "look" && owner && (
          <div className="pk-wmp__look">
            <fieldset><legend>Estilo del reproductor</legend>
              <div className="pk-wmp__skins">{SKINS.map(s => <button key={s.id} type="button" aria-pressed={m.cfg.skin === s.id} onClick={() => m.setCfg({ skin: s.id })}><Thumb id={s.id} />{s.label}</button>)}</div>
            </fieldset>
            <div className="pk-wmp__row">
              <fieldset><legend>{SKIN_OPTS.wmp.c.label}</legend>{SKIN_OPTS.wmp.c.opts.map(([id, l]) => <label key={id}><input type="radio" name="wmpc" checked={look.c === id} onChange={() => m.setLook("wmp", { c: id })} />{l}</label>)}</fieldset>
              <fieldset><legend>{SKIN_OPTS.wmp.v.label}</legend>{SKIN_OPTS.wmp.v.opts.map(([id, l]) => <label key={id}><input type="radio" name="wmpv" checked={look.v === id} onChange={() => m.setLook("wmp", { v: id })} />{l}</label>)}</fieldset>
            </div>
            <fieldset><legend>Reproducción</legend>
              <label><input type="checkbox" checked={m.cfg.shuffle} onChange={e => m.setCfg({ shuffle: e.target.checked })} />Aleatorio</label>
              <label>Repetir <select value={m.cfg.loop} onChange={e => m.setCfg({ loop: e.target.value as PlayerCfg["loop"] })}>{Object.entries(LOOP_LABEL).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
              <label><input type="checkbox" checked={m.cfg.on} onChange={e => m.setCfg({ on: e.target.checked })} />Mostrar el reproductor en mi sala</label>
              <label>En el celular <select value={m.cfg.phone} onChange={e => m.setCfg({ phone: e.target.value as PlayerCfg["phone"] })}><option value="top">Arriba de la card</option><option value="bottom">Abajo de la card</option></select></label>
            </fieldset>
          </div>
        )}
      </div>
      <div className="pk-wmp__seek"><i style={{ width: m.track ? `${pctOf(m)}%` : 0 }} /></div>
      <div className="pk-wmp__transport">
        <button type="button" className="pk-wmp__k" onClick={() => { if (m.playing) m.toggle(); m.seek(0); }} aria-label="Detener"><I n="stop" s={11} fill /></button>
        <button type="button" className="pk-wmp__k" onClick={() => m.go(-1)} aria-label="Anterior"><I n="prev" s={12} fill /></button>
        <button type="button" className="pk-wmp__play" onClick={m.toggle} aria-label="Play / pausa"><I n={m.playing ? "pause" : "play"} s={20} fill /></button>
        <button type="button" className="pk-wmp__k" onClick={() => m.go(1)} aria-label="Siguiente"><I n="next" s={12} fill /></button>
        <span className="pk-wmp__vol" aria-hidden="true"><I n="vol" s={14} /><i><b /></i></span>
      </div>
      <div className="pk-wmp__status"><span>{m.track ? `${m.playing ? "Reproduciendo" : "En pausa"}: ${m.track.title}` : "Listo"}</span><span>{fmt(m.t)}</span></div>
    </div>
  );
}

// ═══ 3 · BlackBerry ═════════════════════════════════════════════════════════════════════════════════════════════
type BbView = "now" | "songs" | "options" | "style";
function Bb({ music: m, owner, onHome, initial }: AppProps) {
  const look = m.lookOf("bb");
  const [view, setView] = useState<BbView>(initial === "songs" ? "songs" : initial === "options" && owner ? "options" : initial === "style" && owner ? "style" : "now");
  const [menu, setMenu] = useState(initial === "menu");
  const [focus, setFocus] = useState(1);
  const file = useFilePicker(m);
  const back = () => { if (menu) setMenu(false); else if (view !== "now") setView("now"); else onHome(); };
  const menuItems: [string, () => void][] = [
    ["Reproduciendo", () => setView("now")], ["Canciones", () => setView("songs")],
    ...(owner ? [["Estilo del reproductor", () => setView("style")], ["Opciones", () => setView("options")]] as [string, () => void][] : []),
    ["Inicio", onHome], ["Cerrar", () => {}],
  ];
  const ctrl = [() => m.go(-1), m.toggle, () => m.go(1)];
  const sel = (label: string, value: string, opts: [string, string][], on: (v: string) => void) => (
    <label className="pk-bb__opt"><span>{label}:</span><select value={value} onChange={e => on(e.target.value)}>{opts.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
  );
  return (
    <div className={`pk-x pk-x-bb pk-bb--${look.c}${m.playing ? " playing" : ""}`} aria-label="BlackBerry"
      tabIndex={0} onKeyDown={e => { if (e.key === "Escape") back(); else if (view === "now" && !menu) { if (e.key === "ArrowLeft") setFocus(f => Math.max(0, f - 1)); if (e.key === "ArrowRight") setFocus(f => Math.min(2, f + 1)); if (e.key === "Enter") ctrl[focus](); } }}>
      {file.input}
      <i className="pk-bb__led" aria-hidden="true" />
      <div className="pk-bb__screen">
        <div className="pk-bb__status">
          <button type="button" className="pk-x-exit" onClick={onHome}><I n="back" s={11} w={2.6} />Inicio</button>
          <span>{view === "now" ? "Música" : view === "songs" ? "Canciones" : view === "options" ? "Opciones" : "Estilo"}</span>
          <span className="pk-bb__sig" aria-hidden="true">{[0, 1, 2, 3, 4].map(k => <i key={k} style={{ height: 3 + k * 2 }} />)}<b>EDGE</b></span>
        </div>
        <div className="pk-bb__body">
          {view === "now" && (look.v === "cover" ? (
            <div className="pk-bb__now">
              <div className="pk-bb__art" style={{ background: m.track ? artOf(m.i) : "#222" }}>{!m.track && <I n="music" s={34} />}</div>
              <b>{m.track?.title ?? "Sin canciones"}</b>
              <span>{m.track ? `@${m.track.artist} · ${m.i + 1} de ${m.songs.length}` : owner && m.plan === "free" ? "El reproductor es de myLand Pro" : ""}</span>
              <div className="pk-bb__prog"><i style={{ width: m.track ? `${pctOf(m)}%` : 0 }} /></div>
              <div className="pk-bb__times"><span>{fmt(m.t)}</span><span>{m.track ? fmt(m.track.dur) : "0:00"}</span></div>
            </div>
          ) : (
            <ul className="pk-bb__list">
              {m.songs.map((s, k) => <li key={s.id} className={k === m.i ? "cur" : ""} onClick={() => m.playAt(k)}><I n={k === m.i && m.playing ? "play" : "music"} s={12} fill={k === m.i && m.playing} /><span>{s.title}</span><em>{fmtDur(s.dur)}</em></li>)}
              {!m.songs.length && <li className="pk-bb__muted">Sin canciones</li>}
            </ul>
          ))}
          {view === "now" && (
            <div className="pk-bb__ctrls" role="toolbar" aria-label="Controles">
              {(["prev", m.playing ? "pause" : "play", "next"] as const).map((n, k) => (
                <button key={k} type="button" className={focus === k ? "focus" : ""} onMouseEnter={() => setFocus(k)} onClick={() => { setFocus(k); ctrl[k](); }} aria-label={["Anterior", "Play / pausa", "Siguiente"][k]}><I n={n} s={16} fill /></button>
              ))}
            </div>
          )}
          {view === "songs" && (
            <div className="pk-bb__songs">
              <div className="pk-bb__hdr">Canciones ({m.songs.length}/{m.plan === "pro" ? m.max : 0})</div>
              <ul className="pk-bb__list">
                {m.songs.map((s, k) => (
                  <li key={s.id} className={k === m.i ? "cur" : ""}>
                    {owner ? <input value={s.title} maxLength={TITLE_MAX} onChange={e => m.rename(s.id, e.target.value)} aria-label={`Nombre de la canción ${k + 1}`} /> : <span onClick={() => m.playAt(k)}>{s.title}</span>}
                    <em>{fmtDur(s.dur)}</em>
                    {owner && <button type="button" onClick={() => m.remove(s.id)} aria-label={`Sacar ${s.title}`}><I n="trash" s={13} /></button>}
                  </li>
                ))}
                {owner && canAdd(m) && <li className="pk-bb__add" onClick={file.pick}><I n="plus" s={13} /><span>{addLabel(m)}</span></li>}
                {owner && m.plan === "free" && <li className="pk-bb__muted"><I n="lock" s={12} /> El reproductor es de myLand Pro</li>}
              </ul>
              {m.err && <p className="pk-bb__err" role="alert">{m.err}</p>}
            </div>
          )}
          {view === "options" && owner && (
            <div className="pk-bb__opts">
              <div className="pk-bb__hdr">Opciones del reproductor</div>
              {sel("Repetir", m.cfg.loop, Object.entries(LOOP_LABEL), v => m.setCfg({ loop: v as PlayerCfg["loop"] }))}
              {sel("Aleatorio", m.cfg.shuffle ? "1" : "0", [["0", "No"], ["1", "Sí"]], v => m.setCfg({ shuffle: v === "1" }))}
              {sel(SKIN_OPTS.bb.c.label, look.c, SKIN_OPTS.bb.c.opts, v => m.setLook("bb", { c: v }))}
              {sel(SKIN_OPTS.bb.v.label, look.v, SKIN_OPTS.bb.v.opts, v => m.setLook("bb", { v }))}
              {sel("En mi sala", m.cfg.on ? "1" : "0", [["1", "Sí"], ["0", "No"]], v => m.setCfg({ on: v === "1" }))}
              {sel("En el celular", m.cfg.phone, [["top", "Arriba de la card"], ["bottom", "Abajo de la card"]], v => m.setCfg({ phone: v as PlayerCfg["phone"] }))}
            </div>
          )}
          {view === "style" && owner && (
            <ul className="pk-bb__list pk-bb__style">
              {SKINS.map(s => <li key={s.id} className={m.cfg.skin === s.id ? "cur" : ""} onClick={() => m.setCfg({ skin: s.id })}><Thumb id={s.id} /><span>{s.label}</span>{m.cfg.skin === s.id && <I n="check" s={13} w={3} />}</li>)}
            </ul>
          )}
          {menu && (
            <ul className="pk-bb__menu" role="menu">
              {menuItems.map(([l, act]) => <li key={l} role="menuitem" tabIndex={0} onClick={() => { setMenu(false); act(); }}>{l}</li>)}
            </ul>
          )}
        </div>
      </div>
      <div className="pk-bb__keys">
        <button type="button" className="pk-bb__call" onClick={() => setView("songs")} aria-label="Canciones"><I n="list" s={15} /></button>
        <button type="button" className="pk-bb__menukey" onClick={() => setMenu(v => !v)} aria-label="Menú"><span aria-hidden="true">{[...Array(7)].map((_, k) => <i key={k} />)}</span></button>
        <button type="button" className="pk-bb__ball" onClick={m.toggle} aria-label="Trackball: play / pausa" />
        <button type="button" className="pk-bb__esc" onClick={back} aria-label="Atrás"><I n="back" s={15} w={2.4} /></button>
        <button type="button" className="pk-bb__end" onClick={onHome} aria-label="Salir a Inicio"><I n="home" s={14} /></button>
      </div>
      <div className="pk-bb__kbd" aria-hidden="true">
        {["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map(r => <div key={r}>{r.split("").map(ch => <i key={ch}>{ch}</i>)}</div>)}
      </div>
    </div>
  );
}

// ═══ 4 · Minimalista oscuro ═════════════════════════════════════════════════════════════════════════════════════
type MinTab = "songs" | "style" | "play";
function Minimal({ music: m, owner, onHome, initial }: AppProps) {
  const look = m.lookOf("min");
  const [sheet, setSheet] = useState<MinTab | null>(initial === "songs" ? "songs" : initial === "style" || initial === "menu" ? (owner ? "style" : null) : initial === "options" ? (owner ? "play" : null) : null);
  const file = useFilePicker(m);
  const tabs: [MinTab, string][] = [["songs", "Canciones"], ...(owner ? [["style", "Estilo"], ["play", "Reproducción"]] as [MinTab, string][] : [])];
  const pct = pctOf(m);
  return (
    <div className={`pk-x pk-x-min pk-min--${look.v}`} style={{ ["--mx" as string]: look.c, ["--mart" as string]: artOf(m.i) }} aria-label="Reproductor minimalista">
      {file.input}
      <div className="pk-min__glow" aria-hidden="true" />
      <div className="pk-min__top">
        <button type="button" className="pk-x-exit" onClick={onHome}><I n="down" s={16} w={2.2} />Inicio</button>
        <span>Reproduciendo</span>
        <button type="button" className="pk-min__icon" onClick={() => setSheet(sheet ? null : owner ? "style" : "songs")} aria-label={owner ? "Personalizar el reproductor" : "Canciones"}><I n={owner ? "dots" : "list"} s={18} w={owner ? 3.2 : 2} /></button>
      </div>
      <div className="pk-min__art" style={{ background: m.track ? artOf(m.i) : "#161618" }}>{!m.track && <I n="music" s={40} w={1.4} />}</div>
      <div className="pk-min__meta"><b>{m.track?.title ?? "Sin canciones"}</b><span>{m.track ? `@${m.track.artist}` : owner && m.plan === "free" ? "El reproductor es de myLand Pro" : ""}</span></div>
      <div className="pk-min__prog"><input type="range" min={0} max={m.track?.dur || 1} value={m.t} onChange={e => m.seek(Number(e.target.value))} aria-label="Posición" style={{ ["--p" as string]: `${pct}%` }} /></div>
      <div className="pk-min__times"><span>{fmt(m.t)}</span><span>-{fmt(Math.max(0, (m.track?.dur ?? 0) - m.t))}</span></div>
      <div className="pk-min__ctrls">
        <button type="button" className={m.cfg.shuffle ? "on" : ""} onClick={() => owner && m.setCfg({ shuffle: !m.cfg.shuffle })} aria-label="Aleatorio" aria-pressed={m.cfg.shuffle} disabled={!owner}><I n="shuffle" s={17} /></button>
        <button type="button" onClick={() => m.go(-1)} aria-label="Anterior"><I n="prev" s={22} fill /></button>
        <button type="button" className="pk-min__play" onClick={m.toggle} aria-label="Play / pausa"><I n={m.playing ? "pause" : "play"} s={26} fill /></button>
        <button type="button" onClick={() => m.go(1)} aria-label="Siguiente"><I n="next" s={22} fill /></button>
        <button type="button" className={m.cfg.loop !== "off" ? "on" : ""} onClick={() => owner && m.setCfg({ loop: m.cfg.loop === "list" ? "one" : m.cfg.loop === "one" ? "off" : "list" })} aria-label={`Repetir: ${LOOP_LABEL[m.cfg.loop]}`} disabled={!owner}>
          <I n="repeat" s={17} />{m.cfg.loop === "one" && <small>1</small>}
        </button>
      </div>
      {sheet && (
        <div className="pk-min__sheet" role="dialog" aria-label="Reproductor">
          <div className="pk-min__grab" onClick={() => setSheet(null)} aria-hidden="true" />
          <div className="pk-min__tabs" role="tablist">{tabs.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={sheet === id} onClick={() => setSheet(id)}>{l}</button>)}</div>
          {sheet === "songs" && (
            <div className="pk-min__songs">
              {m.songs.map((s, k) => (
                <div key={s.id} className={`pk-min__song${k === m.i ? " cur" : ""}`}>
                  <span className="pk-min__n">{k === m.i && m.playing ? <I n="play" s={10} fill /> : k + 1}</span>
                  {owner ? <input value={s.title} maxLength={TITLE_MAX} onChange={e => m.rename(s.id, e.target.value)} aria-label={`Nombre de la canción ${k + 1}`} /> : <button type="button" onClick={() => m.playAt(k)}>{s.title}</button>}
                  <em>{fmtDur(s.dur)}</em>
                  {owner && <button type="button" className="pk-min__x" onClick={() => m.remove(s.id)} aria-label={`Sacar ${s.title}`}><I n="close" s={12} w={2.4} /></button>}
                </div>
              ))}
              {owner && (m.plan === "free" ? <p className="pk-min__note"><I n="lock" s={12} /> El reproductor es de myLand Pro. <u role="button" tabIndex={0} onClick={() => openPaywall("music")}>Hazte Pro</u></p>
                : canAdd(m) ? <button type="button" className="pk-min__add" disabled={m.busy} onClick={file.pick}><I n="plus" s={15} />{addLabel(m)}</button>
                : <p className="pk-min__note">Llegaste a {m.max} canciones. Saca una para agregar otra.</p>)}
              {owner && m.plan === "pro" && <p className="pk-min__note">{m.songs.length} de {m.max} · solo MP3 · hasta {m.songMb} MB cada una</p>}
              {m.err && <p className="pk-min__err" role="alert">{m.err}</p>}
            </div>
          )}
          {sheet === "style" && owner && (
            <div className="pk-min__set">
              <div className="pk-min__skins">{SKINS.map(s => <button key={s.id} type="button" aria-pressed={m.cfg.skin === s.id} onClick={() => m.setCfg({ skin: s.id })}><Thumb id={s.id} /><span>{s.label}</span></button>)}</div>
              <div className="pk-min__label">{SKIN_OPTS.min.c.label}</div>
              <div className="pk-min__dots">{SKIN_OPTS.min.c.opts.map(([c, l]) => <button key={c} type="button" aria-pressed={look.c === c} aria-label={l} style={{ background: c }} onClick={() => m.setLook("min", { c })} />)}</div>
              <div className="pk-min__label">{SKIN_OPTS.min.v.label}</div>
              <div className="pk-min__seg">{SKIN_OPTS.min.v.opts.map(([id, l]) => <button key={id} type="button" aria-pressed={look.v === id} onClick={() => m.setLook("min", { v: id })}>{l}</button>)}</div>
            </div>
          )}
          {sheet === "play" && owner && (
            <div className="pk-min__set">
              <div className="pk-min__label">Repetir</div>
              <div className="pk-min__seg">{(Object.keys(LOOP_LABEL) as PlayerCfg["loop"][]).map(id => <button key={id} type="button" aria-pressed={m.cfg.loop === id} onClick={() => m.setCfg({ loop: id })}>{LOOP_LABEL[id]}</button>)}</div>
              <label className="pk-min__sw"><span>Aleatorio</span><input type="checkbox" checked={m.cfg.shuffle} onChange={e => m.setCfg({ shuffle: e.target.checked })} /><i /></label>
              <label className="pk-min__sw"><span>Mostrar el reproductor en mi sala</span><input type="checkbox" checked={m.cfg.on} onChange={e => m.setCfg({ on: e.target.checked })} /><i /></label>
              <div className="pk-min__label">En el celular</div>
              <div className="pk-min__seg">{([["top", "Arriba de la card"], ["bottom", "Abajo de la card"]] as const).map(([id, l]) => <button key={id} type="button" aria-pressed={m.cfg.phone === id} onClick={() => m.setCfg({ phone: id })}>{l}</button>)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
