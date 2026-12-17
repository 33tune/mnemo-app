"use client";
/**
 * Note it (2026-12-09): una pila de notitas en la sala.
 *  - NoteIt: la pila flotando (las 3 más nuevas, una encima de la otra) con el número. Un toque abre el visor.
 *  - Visor (ventana de vidrio): la pila grande; se pasan de a una (flechas, deslizar o ← →). Quitar / Aprobar, y la
 *    dueña elige Abiertas · Con aprobación · Apagadas.
 *  - Editor: dibujar con el dedo o el mouse, 10 colores, 4 grosores, goma, deshacer, borrar todo, 6 papeles y un texto
 *    de hasta 120 letras.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { requestVerify } from "@/lib/verify";
import { useViewerId } from "@/lib/viewer";
import { useDragWindow } from "@/lib/useDragWindow";
import { timeAgo } from "@/lib/comments";
import { openPaywall } from "@/components/pro/Paywall";
import {
  loadNoteBoard, putNote, trialDaysLeft, setNotePos, placeNoteIt, fracOf, DEFAULT_POS, NOTE_BOARD_EVENT, removeNote, approveNote, setNoteMode, packStroke, strokesSize, strokePath, paperOf,
  PAPERS, NOTE_COLORS, NOTE_SIZES, NOTE_PX, NOTE_TEXT_MAX, type Paper, type Stroke, type Note, type NoteBoard, type NoteMode,
} from "@/lib/noteIt";

const Svg = ({ d, size = 18, sw = 2 }: { d: string; size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const I = {
  prev: "M15 6l-6 6 6 6", next: "M9 6l6 6-6 6",
  pen: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  erase: "M7 20h12M5.5 14.5l7-7 5 5-5.5 5.5H9z",
  undo: "M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  plus: "M12 5v14M5 12h14",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
};

/** Una notita dibujada. */
export function NotePaper({ paper, body, strokes, size, live, style }: { paper: Paper; body: string; strokes: Stroke[]; size: number; live?: Stroke | null; style?: React.CSSProperties }) {
  const pp = paperOf(paper);
  const all = live ? [...strokes, live] : strokes;
  return (
    <span className="ml-note" style={{ width: size, height: size, background: pp.bg, ...style }}>
      <svg viewBox={`0 0 ${NOTE_PX} ${NOTE_PX}`} width="100%" height="100%" aria-hidden style={{ position: "absolute", inset: 0 }}>
        {all.map((s, k) => <path key={k} d={strokePath(s.p)} fill="none" stroke={s.e ? pp.bg : s.c} strokeWidth={s.w * 2} strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      {body && <span className="ml-note__text" data-no-i18n="" style={{ color: pp.ink, fontSize: Math.max(8, size * 0.075) }}>{body}</span>}
    </span>
  );
}

const BOARD_EVENT = NOTE_BOARD_EVENT;
const W = 86, H = 104;
const PAYWALL_SEEN = "ml_noteit_paywall_seen";

/**
 * La pila en la sala. Solo está si la dueña la prendió en Widgets. La dueña la mueve: mantener apretado (dedo o mouse)
 * y arrastrar; queda guardada para la compu y para el celular por separado. Un toque corto abre el visor.
 */
export function NoteIt({ owner, ownerHandle, isOwner, phone, top, bottom, demo }: {
  owner: string; ownerHandle: string; isOwner: boolean; phone: boolean; top: number; bottom: number; demo?: NoteBoard;
}) {
  const [board, setBoard] = useState<NoteBoard | null>(demo ?? null);
  const [open, setOpen] = useState(false);
  const [vp, setVp] = useState<{ w: number; h: number } | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const skipClick = useRef(false);
  const press = useRef<{ t: number | null; sx: number; sy: number; ox: number; oy: number; on: boolean; moved: boolean } | null>(null);
  const reload = useCallback(() => { if (demo) return; loadNoteBoard(owner).then(setBoard, () => setBoard(null)); }, [owner, demo]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    if (demo) return;
    const t = window.setInterval(() => { if (document.visibilityState === "visible") reload(); }, 180_000);
    window.addEventListener(BOARD_EVENT, reload);
    return () => { window.clearInterval(t); window.removeEventListener(BOARD_EVENT, reload); };
  }, [reload, demo]);
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on(); window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  // Prueba gratis terminada con Note it prendido: la pila se va y la dueña ve el cartel de Pro una vez.
  const lockedOn = !!board && isOwner && !!board.locked && !!board.shown;
  useEffect(() => {
    if (!lockedOn) return;
    try { if (localStorage.getItem(PAYWALL_SEEN)) return; localStorage.setItem(PAYWALL_SEEN, "1"); } catch { return; }
    const t = window.setTimeout(() => openPaywall("notes"), 1200);
    return () => window.clearTimeout(t);
  }, [lockedOn]);
  if (!board || !vp || !board.shown || board.locked) return null;
  if (board.mode === "off" && !isOwner) return null;

  const key = phone ? "p" : "d";
  const frac = board.pos?.[key] ?? DEFAULT_POS[key];
  const at = drag ?? placeNoteIt(frac, vp.w, vp.h, W, H, top, bottom);
  const tops = board.notes.slice(0, 3);
  const n = board.notes.length;

  const end = () => { const p = press.current; if (p?.t) window.clearTimeout(p.t); press.current = null; };
  const down = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (!isOwner || e.button > 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = { t: null as number | null, sx: e.clientX, sy: e.clientY, ox: at.x, oy: at.y, on: false, moved: false };
    p.t = window.setTimeout(() => { p.on = true; p.t = null; setDrag({ x: p.ox, y: p.oy }); try { navigator.vibrate?.(12); } catch { /* */ } }, 380);
    press.current = p;
  };
  const move = (e: React.PointerEvent) => {
    const p = press.current; if (!p) return;
    const dx = e.clientX - p.sx, dy = e.clientY - p.sy;
    if (!p.on) { if (Math.hypot(dx, dy) > 8) { p.moved = true; if (p.t) { window.clearTimeout(p.t); p.t = null; } } return; }
    const lim = placeNoteIt([1, 1], vp.w, vp.h, W, H, top, bottom), min = placeNoteIt([0, 0], vp.w, vp.h, W, H, top, bottom);
    setDrag({ x: Math.min(lim.x, Math.max(min.x, p.ox + dx)), y: Math.min(lim.y, Math.max(min.y, p.oy + dy)) });
  };
  // Abrir va en el click, no al soltar: en la tablet el toque abría la ventana al soltar y el «mousedown» que el
  // navegador manda después caía en el fondo de la ventana y la cerraba.
  const up = () => {
    const p = press.current; end();
    if (p?.on && drag && (drag.x !== p.ox || drag.y !== p.oy)) {
      const f = fracOf(drag.x, drag.y, vp.w, vp.h, W, H, top, bottom);
      const pos = { ...(board.pos ?? {}), [key]: f };
      setBoard({ ...board, pos }); setDrag(null);
      skipClick.current = true;
      if (!demo) void setNotePos({ [key]: f });
      return;
    }
    setDrag(null);
    if (p?.moved) skipClick.current = true;
  };

  return (
    <>
      <button type="button" className="ml-noteit" data-mnemo-ui="" data-export-skip="" data-dragging={drag ? "" : undefined}
        style={{ left: at.x, top: at.y, touchAction: isOwner ? "none" : undefined }}
        onClick={() => { if (skipClick.current) { skipClick.current = false; return; } setOpen(true); }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { end(); setDrag(null); }}
        onContextMenu={e => { if (isOwner) e.preventDefault(); }}
        title={isOwner ? "Mantén apretado para moverla" : undefined}
        aria-label={n ? `Note it: ${n} notitas` : "Note it: deja una notita"}>
        <span className="ml-noteit__stack" aria-hidden>
          {tops.length === 0 && <span className="ml-note ml-noteit__blank"><Svg d={I.plus} size={22} sw={2.4} /></span>}
          {tops.slice().reverse().map((nt, k, arr) => (
            <NotePaper key={nt.id} paper={nt.paper} body={nt.body} strokes={nt.strokes} size={64}
              style={{ position: "absolute", left: 0, top: 0, transform: `translate(${(arr.length - 1 - k) * 4}px, ${(arr.length - 1 - k) * -3}px) rotate(${nt.tilt}deg)` }} />
          ))}
        </span>
        <span className="ml-noteit__label">Note it</span>
        {n > 0 && <span className="ml-noteit__count">{n}</span>}
        {isOwner && !!board.pending && <span className="ml-noteit__dot" aria-label="Notitas para aprobar" />}
      </button>
      {open && <NoteViewer board={board} owner={owner} ownerHandle={ownerHandle} isOwner={isOwner} demo={!!demo}
        onClose={() => setOpen(false)} onChange={b => { if (b) setBoard(b); else reload(); }} />}
    </>
  );
}

export function NoteViewer({ board, owner, ownerHandle, isOwner, demo, onClose, onChange }: {
  board: NoteBoard; owner: string; ownerHandle: string; isOwner: boolean; demo: boolean; onClose: () => void; onChange: (b?: NoteBoard) => void;
}) {
  const viewer = useViewerId();
  const [i, setI] = useState(0);
  const [writing, setWriting] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => { setWide(window.matchMedia("(min-width: 700px) and (hover: hover)").matches); }, []);
  const drag = useDragWindow(wide);
  const notes = board.notes;
  const cur = notes[Math.min(i, notes.length - 1)];
  const go = useCallback((d: number) => setI(k => Math.max(0, Math.min(notes.length - 1, k + d))), [notes.length]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); if (writing) setWriting(false); else onClose(); }
      else if (!writing && e.key === "ArrowLeft") { e.stopPropagation(); go(-1); }
      else if (!writing && e.key === "ArrowRight") { e.stopPropagation(); go(1); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose, go, writing]);
  const swipe = useRef<number | null>(null);
  const write = () => {
    if (viewer === null && !demo) { window.location.href = `/login?next=/${ownerHandle}`; return; }
    setWriting(true);
  };
  const mode = (m: NoteMode) => {
    if (demo) { onChange({ ...board, mode: m }); return; }
    onChange({ ...board, mode: m });
    void setNoteMode(m).then(() => window.dispatchEvent(new Event(BOARD_EVENT)));
  };
  const drop = (nt: Note) => {
    const next = { ...board, notes: notes.filter(x => x.id !== nt.id) };
    onChange(next);
    setI(k => Math.max(0, Math.min(k, next.notes.length - 1)));
    if (!demo) void removeNote(nt.id).then(() => window.dispatchEvent(new Event(BOARD_EVENT)));
  };
  const ok = (nt: Note) => {
    onChange({ ...board, pending: Math.max(0, (board.pending ?? 1) - 1), notes: notes.map(x => (x.id === nt.id ? { ...x, approved: true } : x)) });
    if (!demo) void approveNote(nt.id);
  };
  if (typeof document === "undefined") return null;
  const stage = 280;
  return createPortal(
    <div className="ml-noteit-scrim" data-mnemo-ui="" data-export-skip="" onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      onPointerDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}>
      <section ref={drag.ref as React.RefObject<HTMLElement>} role="dialog" aria-modal="true" aria-label="Note it"
        className="gf-win ml-glasswin ml-noteitwin" style={drag.style}>
        <div className="gf-head" {...drag.headProps}>
          {writing && <button type="button" className="ml-btn ml-btn--tertiary ml-btn--sm" onClick={() => setWriting(false)}>Volver</button>}
          <h2 className="gf-title" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {writing ? "Tu notita" : `Note it · @${ownerHandle}`}
          </h2>
          <button type="button" className="ml-btn ml-btn--primary ml-btn--sm" onClick={onClose}>Cerrar</button>
        </div>
        {writing ? (
          <NoteEditor owner={owner} demo={demo} onSaved={() => { setWriting(false); setI(0); onChange(); window.dispatchEvent(new Event(BOARD_EVENT)); }} />
        ) : (
          <div className="ml-noteitwin__body">
            {isOwner && (() => { const d = trialDaysLeft(board.trialEnd); return d ? <p className="ml-noteitwin__hint">{d === 1 ? "Prueba gratis: te queda 1 día. Después, Note it es de Pro." : `Prueba gratis: te quedan ${d} días. Después, Note it es de Pro.`}</p> : null; })()}
            {board.mode === "off" && <p className="ml-noteitwin__hint">Las notitas están apagadas: nadie ve la pila ni puede dejar una.</p>}
            {isOwner && !!board.pending && <p className="ml-noteitwin__hint">{board.pending === 1 ? "1 notita espera que la apruebes" : `${board.pending} notitas esperan que las apruebes`}</p>}
            <div className="ml-noteitwin__stage" style={{ height: stage + 24 }}
              onPointerDown={e => { swipe.current = e.clientX; }}
              onPointerUp={e => { const s = swipe.current; swipe.current = null; if (s != null && Math.abs(e.clientX - s) > 40) go(e.clientX < s ? 1 : -1); }}>
              {notes.length === 0 ? (
                <span className="ml-note ml-noteitwin__empty" style={{ width: stage, height: stage }}>
                  <b>{isOwner ? "Todavía nadie te dejó una notita" : "Sé la primera persona en dejar una notita"}</b>
                </span>
              ) : (
                notes.slice(i, i + 4).reverse().map((nt, k, arr) => {
                  const depth = arr.length - 1 - k;
                  return (
                    <NotePaper key={nt.id} paper={nt.paper} body={nt.body} strokes={nt.strokes} size={stage}
                      style={{ position: "absolute", left: "50%", top: 8, marginLeft: -stage / 2, opacity: depth === 0 && !nt.approved ? 0.6 : 1,
                        transform: `translate(${depth * 7}px, ${depth * -6}px) rotate(${depth === 0 ? nt.tilt * 0.4 : nt.tilt}deg)`,
                        boxShadow: depth === 0 ? "0 14px 30px rgba(0,0,0,.35)" : "0 4px 10px rgba(0,0,0,.25)" }} />
                  );
                })
              )}
            </div>
            {cur && (
              <div className="ml-noteitwin__meta">
                <button type="button" className="ml-btn ml-btn--secondary ml-btn--icon ml-btn--sm" aria-label="Anterior" disabled={i === 0} onClick={() => go(-1)}><Svg d={I.prev} /></button>
                <span className="ml-noteitwin__who">
                  <a href={`/${cur.handle}`} data-no-i18n="">@{cur.handle}</a>
                  <em>{`${timeAgo(cur.at)} · ${i + 1} de ${notes.length}`}</em>
                </span>
                <button type="button" className="ml-btn ml-btn--secondary ml-btn--icon ml-btn--sm" aria-label="Siguiente" disabled={i >= notes.length - 1} onClick={() => go(1)}><Svg d={I.next} /></button>
              </div>
            )}
            {cur && (isOwner || cur.author === viewer) && (
              <div className="ml-noteitwin__row">
                {isOwner && !cur.approved && <button type="button" className="ml-btn ml-btn--secondary ml-btn--sm" onClick={() => ok(cur)}>Aprobar</button>}
                <button type="button" className="ml-btn ml-btn--danger ml-btn--sm" onClick={() => drop(cur)}>Quitar</button>
              </div>
            )}
            {board.mode !== "off" && (
              <button type="button" className="ml-btn ml-btn--primary ml-btn--block" onClick={write}>
                <Svg d={I.pen} size={16} />{isOwner ? "Pegar una notita" : "Dejar una notita"}
              </button>
            )}
            {isOwner && (
              <div className="ml-noteitwin__mode">
                <span>Quién ve y deja notitas</span>
                <div className="ml-seg" role="tablist" style={{ ["--ml-seg-n" as string]: 3, ["--ml-seg-i" as string]: ["open", "approve", "off"].indexOf(board.mode) } as React.CSSProperties}>
                  <span className="ml-seg__pill" aria-hidden />
                  {([["open", "Abiertas"], ["approve", "Las reviso"], ["off", "Apagadas"]] as const).map(([id, label]) => (
                    <button key={id} type="button" role="tab" className="ml-seg__tab" aria-selected={board.mode === id} onClick={() => mode(id)}>{label}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}

type Tool = "draw" | "text" | "erase";

function NoteEditor({ owner, demo, onSaved }: { owner: string; demo: boolean; onSaved: () => void }) {
  const [paper, setPaper] = useState<Paper>("yellow");
  const [body, setBody] = useState("");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [undo, setUndo] = useState<Stroke[][]>([]);
  const [tool, setTool] = useState<Tool>("draw");
  const [w, setW] = useState<number>(6);
  const [color, setColor] = useState(NOTE_COLORS[2]);
  const [live, setLive] = useState<Stroke | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const cur = useRef<Stroke | null>(null);
  useEffect(() => { if (tool === "text") text.current?.focus(); }, [tool]);
  const pp = paperOf(paper);

  const pt = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * NOTE_PX, ((e.clientY - r.top) / r.height) * NOTE_PX];
  };
  const down = (e: React.PointerEvent) => {
    if (tool === "text") return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    cur.current = { c: color, w: tool === "erase" ? w * 2.5 : w, p: pt(e), ...(tool === "erase" ? { e: 1 as const } : null) };
    setLive(cur.current);
  };
  const move = (e: React.PointerEvent) => {
    const s = cur.current; if (!s) return;
    s.p = [...s.p, ...pt(e)];
    setLive({ ...s });
  };
  const up = () => {
    const s = cur.current; cur.current = null; setLive(null);
    if (!s) return;
    setUndo(u => [...u, strokes].slice(-30));
    setStrokes(list => [...list, packStroke(s)]);
    setErr(null);
  };
  const back = () => setUndo(u => { if (!u.length) return u; setStrokes(u[u.length - 1]); return u.slice(0, -1); });
  const clear = () => { if (!strokes.length && !body) return; setUndo(u => [...u, strokes].slice(-30)); setStrokes([]); setBody(""); };
  const send = async () => {
    if (busy) return;
    if (strokesSize(strokes) > 23000) { setErr("Tu dibujo es muy grande: borra un poco."); return; }
    if (demo) { onSaved(); return; }
    setBusy(true); setErr(null);
    const r = await putNote(owner, paper, body.trim(), strokes);
    setBusy(false);
    if (r === "verify") { requestVerify(); return; }
    if (r === "login") { window.location.href = "/login"; return; }
    if (r) { setErr(r); return; }
    onSaved();
  };
  const empty = !strokes.length && !body.trim();
  return (
    <div className="ml-noteed">
      <div ref={box} className="ml-note ml-noteed__paper" style={{ background: pp.bg, cursor: tool === "text" ? "text" : "crosshair" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => tool === "text" && text.current?.focus()}>
        <svg viewBox={`0 0 ${NOTE_PX} ${NOTE_PX}`} width="100%" height="100%" aria-hidden style={{ position: "absolute", inset: 0 }}>
          {[...strokes, ...(live ? [live] : [])].map((s, k) => <path key={k} d={strokePath(s.p)} fill="none" stroke={s.e ? pp.bg : s.c} strokeWidth={s.w * 2} strokeLinecap="round" strokeLinejoin="round" />)}
        </svg>
        {(body || tool === "text") && (
          <textarea ref={text} value={body} maxLength={NOTE_TEXT_MAX} rows={3} onChange={e => setBody(e.target.value.replace(/\n/g, " "))}
            placeholder={tool === "text" ? "Escribe algo…" : ""} aria-label="Texto de la notita"
            className="ml-noteed__text" style={{ color: pp.ink, pointerEvents: tool === "text" ? "auto" : "none" }} readOnly={tool !== "text"}
            onPointerDown={e => tool === "text" && e.stopPropagation()} />
        )}
      </div>
      <div className="ml-seg" role="tablist" aria-label="Herramienta" style={{ ["--ml-seg-n" as string]: 3, ["--ml-seg-i" as string]: ["draw", "text", "erase"].indexOf(tool) } as React.CSSProperties}>
        <span className="ml-seg__pill" aria-hidden />
        {([["draw", "Dibujar", I.pen], ["text", "Escribir", I.text], ["erase", "Goma", I.erase]] as const).map(([id, label, d]) => (
          <button key={id} type="button" role="tab" className="ml-seg__tab ml-noteed__tool" aria-selected={tool === id} onClick={() => setTool(id)}><Svg d={d} size={15} />{label}</button>
        ))}
      </div>
      <div className="ml-noteed__colors" role="radiogroup" aria-label="Color">
        {NOTE_COLORS.map(c => <button key={c} type="button" role="radio" aria-checked={color === c && tool !== "erase"} aria-label={c} style={{ background: c }}
          onClick={() => { setColor(c); if (tool !== "draw") setTool("draw"); }} />)}
      </div>
      <div className="ml-noteed__row">
        {NOTE_SIZES.map(s => (
          <button key={s} type="button" className="ml-noteed__size" aria-pressed={w === s} aria-label={`Grosor ${s}`} onClick={() => setW(s)}>
            <i style={{ width: Math.min(22, s + 3), height: Math.min(22, s + 3), background: tool === "erase" ? "#fff" : color }} />
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" className="ml-btn ml-btn--secondary ml-btn--icon ml-btn--sm" aria-label="Deshacer" disabled={!undo.length} onClick={back}><Svg d={I.undo} size={16} /></button>
        <button type="button" className="ml-btn ml-btn--secondary ml-btn--icon ml-btn--sm" aria-label="Borrar todo" disabled={empty} onClick={clear}><Svg d={I.trash} size={16} /></button>
      </div>
      <div className="ml-noteed__papers" role="radiogroup" aria-label="Papel">
        {PAPERS.map(p => <button key={p.id} type="button" role="radio" aria-checked={paper === p.id} aria-label={p.label} title={p.label} style={{ background: p.bg }} onClick={() => setPaper(p.id)} />)}
      </div>
      {err && <p className="ml-noteed__err" role="status">{err}</p>}
      <button type="button" className="ml-btn ml-btn--primary ml-btn--block" disabled={busy || empty} onClick={() => void send()}>
        {busy ? "Pegando…" : "Pegar en la pila"}
      </button>
    </div>
  );
}
