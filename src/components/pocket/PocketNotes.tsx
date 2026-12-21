"use client";
/**
 * Note it inside the pocket (Pocket OS 2, 2026-12-17). The pile no longer floats over the room: it is a widget of the
 * back, in the place each theme gives it, filled by the pile (the design canvas's square tile). Same tables and rules
 * as before (note_it_*): it is there when the owner's Widgets switch is on (note_it_boards.shown) and the free trial
 * is not over; a tap opens the same Note it window as before.
 * Loads only when the back is open: one note_it_list read (the floating pile read it on every room load before).
 */
import React, { useCallback, useEffect, useState } from "react";
import { NotePaper, NoteViewer } from "@/components/noteit/NoteIt";
import { loadNoteBoard, NOTE_BOARD_EVENT, type Note, type NoteBoard } from "@/lib/noteIt";

/** 2026-12-17: one read per owner every 3 min (flipping a card again doesn't ask again); a change (NOTE_BOARD_EVENT,
 * the owner's own actions) reads at once. */
const notesCache = new Map<string, { at: number; b: NoteBoard | null }>();
/** Dev testbeds only: a board for an owner without the database (the hooks read it as a fresh cache hit). */
export const _devSeedNotes = (owner: string, b: NoteBoard) => { notesCache.set(owner, { at: Date.now() + 1e12, b }); };
export function usePocketNotes(owner: string, isOwner: boolean, demo?: NoteBoard) {
  const hit = notesCache.get(owner);
  const fresh = !!hit && Date.now() - hit.at < 180_000;
  const [board, setBoardRaw] = useState<NoteBoard | null>(demo ?? (fresh ? hit!.b : null));
  const setBoard = useCallback((b: NoteBoard | null) => { notesCache.set(owner, { at: Date.now(), b }); setBoardRaw(b); }, [owner]);
  const reload = useCallback(() => {
    if (demo) return;
    loadNoteBoard(owner).then(b => { if (b) notesCache.set(owner, { at: Date.now(), b }); else notesCache.delete(owner); setBoardRaw(b); }, () => setBoardRaw(null));
  }, [owner, demo]);
  useEffect(() => {
    const c = notesCache.get(owner);
    if (!demo && c && Date.now() - c.at < 180_000) setBoardRaw(c.b); else reload();
    window.addEventListener(NOTE_BOARD_EVENT, reload);
    return () => window.removeEventListener(NOTE_BOARD_EVENT, reload);
  }, [reload, owner, demo]);
  const on = !!board && !!board.shown && !board.locked && (isOwner || board.mode !== "off");
  return { board, setBoard, reload, on, count: board?.notes.length ?? 0, pending: isOwner ? board?.pending ?? 0 : 0 };
}

/** The pile, as in the design canvas (gen/sticky.py): 3 papers turned, the front one with the drawing and the text,
 * a piece of tape and, if asked, the count. Real notes when there are; blank papers otherwise. */
export function NotePile({ notes, x, y, s, edge, count, blank }: { notes: Note[]; x: number; y: number; s: number; edge?: string; count?: number;
  /** Color de la notita de arriba cuando no hay ninguna (widget de la sala). */
  blank?: string }) {
  const ol = edge ? `,0 0 0 2px ${edge}` : "";
  const sh = `0 6px 14px rgba(0,0,0,.28)${ol}`, sh2 = `0 3px 8px rgba(0,0,0,.2)${ol}`;
  const [a, b, c] = notes;
  const back = (n: Note | undefined, fallback: string, left: number, top: number, rot: number) => n
    ? <NotePaper paper={n.paper} body="" strokes={n.strokes} size={s} style={{ position: "absolute", left, top, transform: `rotate(${rot}deg)`, boxShadow: sh2 }} />
    : <span style={{ position: "absolute", left, top, width: s, height: s, background: fallback, transform: `rotate(${rot}deg)`, boxShadow: sh2 }} />;
  return (
    <span aria-hidden="true" className="pk-pile">
      {back(c, "#C6E4FF", x + Math.round(s * 0.12), y + Math.round(s * 0.04), 9)}
      {back(b, "#FFC9DE", x - Math.round(s * 0.08), y + Math.round(s * 0.08), -10)}
      {a
        ? <NotePaper paper={a.paper} body={a.body} strokes={a.strokes} size={s} style={{ position: "absolute", left: x, top: y, transform: "rotate(-2deg)", boxShadow: sh }} />
        : <span className="pk-pile__blank" style={{ left: x, top: y, width: s, height: s, boxShadow: sh, fontSize: Math.max(9, Math.round(s * 0.1)), ...(blank ? { background: blank } : {}) }}>
            <svg width={Math.round(s * 0.3)} height={Math.round(s * 0.3)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            deja una notita
          </span>}
      <span style={{ position: "absolute", left: x + Math.round(s * 0.32), top: y - Math.round(s * 0.07), width: Math.round(s * 0.36), height: Math.max(10, Math.round(s * 0.12)),
        background: "rgba(255,255,255,.55)", boxShadow: "0 1px 2px rgba(0,0,0,.12)", transform: "rotate(-4deg)" }} />
      {!!count && <span className="pk-pile__count" style={{ left: x + s - 14, top: y - 10 }}>{count}</span>}
    </span>
  );
}

/** The Note it window, opened from the pocket (the same window as before). */
export function PocketNotesWindow({ notes, owner, ownerHandle, isOwner, onClose }: {
  notes: ReturnType<typeof usePocketNotes>; owner: string; ownerHandle: string; isOwner: boolean; onClose: () => void;
}) {
  if (!notes.board) return null;
  return <NoteViewer board={notes.board} owner={owner} ownerHandle={ownerHandle} isOwner={isOwner} demo={false}
    onClose={onClose} onChange={b => { if (b) notes.setBoard(b); else notes.reload(); }} />;
}
