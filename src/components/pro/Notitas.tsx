"use client";
/**
 * Notitas (v6 · 5c/5d): the board of post-its in a room and the page to draw / write yours.
 *  - NotesBoard: «notitas ♥», up to the owner's max, «la tuya», «Dejar una notita».
 *  - NoteEditor: a 600×600 post-it — Dibujar / Escribir / Borrar, three widths, undo (25), clear, 8 colours, 4 papers.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavBar, BackButton, BarButton } from "@/components/v6/ui";
import { V6Icon } from "@/components/v6/icons";
import { requestVerify } from "@/lib/verify";
import { useViewerId } from "@/lib/viewer";
import {
  loadNotes, putNote, removeNote, approveNote, packStroke, strokesSize, strokePath,
  PAPERS, NOTE_COLORS, NOTE_SIZES, NOTE_PX, type Paper, type Stroke, type RoomNote, type NotesState,
} from "@/lib/roomNotes";

const paperOf = (id: Paper) => PAPERS.find(p => p.id === id) ?? PAPERS[0];

/** One post-it, drawn. */
export function NotePaper({ paper, body, strokes, size = 120, tilt = 0, live }: { paper: Paper; body: string; strokes: Stroke[]; size?: number; tilt?: number; live?: Stroke | null }) {
  const pp = paperOf(paper);
  const all = live ? [...strokes, live] : strokes;
  return (
    <span className="v6-note" style={{ width: size, height: size, background: pp.bg, transform: tilt ? `rotate(${tilt}deg)` : undefined }}>
      <svg viewBox={`0 0 ${NOTE_PX} ${NOTE_PX}`} width="100%" height="100%" aria-hidden style={{ position: "absolute", inset: 0 }}>
        {all.map((s, k) => <path key={k} d={strokePath(s.p)} fill="none" stroke={s.e ? pp.bg : s.c} strokeWidth={s.w * 2} strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      {body && <span className="v6-note__text" data-no-i18n="" style={{ color: pp.ink, fontSize: Math.max(9, size * 0.11) }}>{body}</span>}
    </span>
  );
}

export function NotesBoard({ owner, ownerHandle, isOwner, compact }: { owner: string; ownerHandle: string; isOwner: boolean; compact?: boolean }) {
  const viewer = useViewerId();
  const [st, setSt] = useState<NotesState | null>(null);
  const [writing, setWriting] = useState(false);
  const reload = useCallback(() => { loadNotes(owner).then(setSt, () => setSt({ on: false, notes: [] })); }, [owner]);
  useEffect(() => { reload(); }, [reload]);
  // Just turned on in Widgets: the prefs save lands ~1 s later, so the owner asks once more.
  const tries = useRef(0);
  useEffect(() => {
    if (!isOwner || !st || st.on || st.missing || tries.current >= 3) return;
    tries.current++;
    const t = window.setTimeout(reload, 2500);
    return () => window.clearTimeout(t);
  }, [isOwner, st, reload]);
  if (!st) return null;
  if (!st.on) {
    if (!isOwner) return null;
    return <div className="v6 v6-notes" data-mnemo-ui=""><p className="v6-notes__empty">{st.missing ? "Las notitas todavía no están activadas en myLand." : "Activa Notitas en Widgets para que te dejen dibujos."}</p></div>;
  }
  const mine = st.notes.find(n => n.author === viewer);
  const shown = st.notes.filter(n => n.approved || isOwner || n.author === viewer);
  const size = compact ? 92 : 104;
  return (
    <div className="v6 v6-notes" data-mnemo-ui="" data-export-skip="" onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <div className="v6-notes__head">
        <b>notitas ♥</b>
        <span>{!st.total ? "Sé la primera visita" : st.total === 1 ? "1 visita dejó una" : `${st.total} visitas dejaron una`}</span>
      </div>
      {isOwner && !!st.pending && <p className="v6-notes__pending">{st.pending === 1 ? "1 notita espera que la apruebes" : `${st.pending} notitas esperan que las apruebes`}</p>}
      <div className="v6-notes__grid">
        {shown.map(n => <NoteCell key={n.id} n={n} size={size} canRemove={isOwner || n.author === viewer} canApprove={isOwner && !n.approved} onChange={reload} />)}
        {!mine && (
          <button type="button" className="v6-notes__add v6-press" style={{ width: size, height: size }} onClick={() => setWriting(true)} aria-label="Dejar una notita">
            <V6Icon name="plus" size={26} /><span>la tuya</span>
          </button>
        )}
      </div>
      {isOwner && shown.length === 0 && <p className="v6-notes__empty">Todavía nadie te dejó una notita. Deja la primera.</p>}
      {(
        <button type="button" className="v6-btn v6-gel v6-press v6-notes__cta" onClick={() => { if (viewer === null) { window.location.href = `/login?next=/${ownerHandle}`; return; } setWriting(true); }}>
          <V6Icon name="pencil" size={16} />{mine ? "Cambiar mi notita" : "Dejar una notita"}
        </button>
      )}
      {writing && <NoteEditor owner={owner} ownerHandle={ownerHandle} start={mine} onClose={() => setWriting(false)} onSaved={() => { setWriting(false); reload(); }} />}
    </div>
  );
}

function NoteCell({ n, size, canRemove, canApprove, onChange }: { n: RoomNote; size: number; canRemove: boolean; canApprove: boolean; onChange: () => void }) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="v6-notes__cell" style={{ width: size }}>
      <button type="button" className="v6-notes__paper" onClick={() => (canRemove || canApprove) && setMenu(m => !m)} aria-label={`Notita de @${n.handle}`}
        style={{ opacity: n.approved ? 1 : 0.55 }}>
        <span className="v6-notes__tape" aria-hidden />
        <NotePaper paper={n.paper} body={n.body} strokes={n.strokes} size={size} tilt={n.tilt} />
      </button>
      <span className="v6-notes__who" data-no-i18n="">@{n.handle}</span>
      {menu && (
        <span className="v6-notes__menu">
          {canApprove && <button type="button" onClick={() => { setMenu(false); approveNote(n.id).then(onChange); }}>Aprobar</button>}
          {canRemove && <button type="button" data-danger="" onClick={() => { setMenu(false); removeNote(n.id).then(onChange); }}>Quitar</button>}
        </span>
      )}
    </div>
  );
}

type Mode = "draw" | "text" | "erase";

export function NoteEditor({ owner, ownerHandle, start, onClose, onSaved }: { owner: string; ownerHandle: string; start?: RoomNote; onClose: () => void; onSaved: () => void }) {
  const [paper, setPaper] = useState<Paper>(start?.paper ?? "yellow");
  const [body, setBody] = useState(start?.body ?? "");
  const [strokes, setStrokes] = useState<Stroke[]>(start?.strokes ?? []);
  const [undo, setUndo] = useState<Stroke[][]>([]);
  const [mode, setMode] = useState<Mode>("draw");
  const [w, setW] = useState<number>(6);
  const [color, setColor] = useState(NOTE_COLORS[2]);
  const [live, setLive] = useState<Stroke | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLInputElement>(null);
  const cur = useRef<Stroke | null>(null);
  useEffect(() => { if (mode === "text") text.current?.focus(); }, [mode]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);

  const pt = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * NOTE_PX, ((e.clientY - r.top) / r.height) * NOTE_PX];
  };
  const down = (e: React.PointerEvent) => {
    if (mode === "text") return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    cur.current = { c: color, w: mode === "erase" ? w * 2.5 : w, p: pt(e), ...(mode === "erase" ? { e: 1 as const } : null) };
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
    setUndo(u => [...u, strokes].slice(-25));
    setStrokes(list => [...list, packStroke(s)]);
    setErr(null);
  };
  const back = () => setUndo(u => { if (!u.length) return u; setStrokes(u[u.length - 1]); return u.slice(0, -1); });
  const clear = () => { if (!strokes.length) return; setUndo(u => [...u, strokes].slice(-25)); setStrokes([]); };
  const send = async () => {
    if (busy) return;
    if (strokesSize(strokes) > 23000) { setErr("Tu dibujo es muy grande: borra un poco."); return; }
    setBusy(true); setErr(null);
    const r = await putNote(owner, paper, body.trim(), strokes);
    setBusy(false);
    if (r === "verify") { requestVerify(); return; }
    if (r) { setErr(r); return; }
    onSaved();
  };
  const pp = paperOf(paper);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="v6 v6-noted" role="dialog" aria-modal="true" aria-label="Tu notita" data-mnemo-ui="" data-export-skip=""
      onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onKeyDown={e => { if (e.key !== "Escape") e.stopPropagation(); }}>
      <NavBar safe title="Tu notita" left={<BackButton label={`@${ownerHandle}`} onClick={onClose} />}
        right={<BarButton primary onClick={() => void send()} disabled={busy || (!strokes.length && !body.trim())}>{busy ? "Pegando…" : "Pegar"}</BarButton>} />
      <div className="v6-noted__stage">
        <div ref={box} className="v6-noted__paper" style={{ background: pp.bg, touchAction: "none", cursor: mode === "text" ? "text" : "crosshair" }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => mode === "text" && text.current?.focus()}>
          <svg viewBox={`0 0 ${NOTE_PX} ${NOTE_PX}`} width="100%" height="100%" aria-hidden style={{ position: "absolute", inset: 0 }}>
            {[...strokes, ...(live ? [live] : [])].map((s, k) => <path key={k} d={strokePath(s.p)} fill="none" stroke={s.e ? pp.bg : s.c} strokeWidth={s.w * 2} strokeLinecap="round" strokeLinejoin="round" />)}
          </svg>
          {(body || mode === "text") && (
            <input ref={text} value={body} maxLength={120} onChange={e => setBody(e.target.value)} placeholder={mode === "text" ? "Escribe algo…" : ""} aria-label="Texto de la notita"
              className="v6-noted__text" style={{ color: pp.ink }} readOnly={mode !== "text"} onPointerDown={e => mode === "text" && e.stopPropagation()} />
          )}
        </div>
      </div>
      <div className="v6-noted__tools">
        <div className="v6-seg v6-seg--fill" role="group" aria-label="Herramienta">
          {([["draw", "Dibujar", "pencil"], ["text", "Escribir", "type"], ["erase", "Borrar", "x"]] as const).map(([id, label, icon]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}><V6Icon name={icon} size={15} stroke={2.1} />{label}</button>
          ))}
        </div>
        <div className="v6-noted__row">
          <span className="v6-noted__label">Grosor</span>
          {NOTE_SIZES.map(s => (
            <button key={s} type="button" className="v6-noted__size v6-press" aria-pressed={w === s} aria-label={`Grosor ${s}`} onClick={() => setW(s)}>
              <i style={{ width: s + 4, height: s + 4 }} />
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button type="button" className="v6-noted__size v6-press" aria-label="Deshacer" disabled={!undo.length} onClick={back}><V6Icon name="undo" size={18} /></button>
          <button type="button" className="v6-noted__size v6-press" aria-label="Borrar todo" disabled={!strokes.length} onClick={clear}><V6Icon name="trash" size={18} /></button>
        </div>
        <div className="v6-noted__colors" role="radiogroup" aria-label="Color">
          {NOTE_COLORS.map(c => <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} className="v6-press" style={{ background: c }}
            onClick={() => { setColor(c); if (mode === "erase") setMode("draw"); }} />)}
        </div>
        <div className="v6-noted__row">
          <span className="v6-noted__label">Papel</span>
          {PAPERS.map(p => (
            <button key={p.id} type="button" className="v6-noted__paperbtn v6-press" aria-pressed={paper === p.id} onClick={() => setPaper(p.id)} style={{ background: p.bg, color: p.ink }}>{p.label}</button>
          ))}
        </div>
        {err && <p className="v6-noted__err" role="status">{err}</p>}
      </div>
    </div>,
    document.body,
  );
}
