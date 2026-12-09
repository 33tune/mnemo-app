"use client";
/**
 * Note it (2026-12-09): notitas apiladas en la sala. Quien visita deja un dibujo (dedo o mouse) y/o un texto corto;
 * se apilan una encima de la otra. Directo a Supabase (note_it_* RPCs, migración 20261209150000_note_it.sql). Si la
 * migración todavía no está aplicada, el widget no aparece.
 */
import { createClient } from "@/lib/supabase/client";

export type Paper = "yellow" | "pink" | "blue" | "green" | "lilac" | "black";
export const PAPERS: { id: Paper; label: string; bg: string; ink: string }[] = [
  { id: "yellow", label: "Amarillo", bg: "#FFEE8A", ink: "#2b2614" },
  { id: "pink", label: "Rosa", bg: "#FFC9DE", ink: "#3a1424" },
  { id: "blue", label: "Celeste", bg: "#C6E4FF", ink: "#0f2a44" },
  { id: "green", label: "Verde", bg: "#D2F5A6", ink: "#1d3008" },
  { id: "lilac", label: "Lila", bg: "#E2D2FF", ink: "#271446" },
  { id: "black", label: "Negro", bg: "#1E1D23", ink: "#F4F2F8" },
];
export const paperOf = (id: Paper) => PAPERS.find(p => p.id === id) ?? PAPERS[0];
export const NOTE_COLORS = ["#1c1b22", "#ffffff", "#ff2d55", "#ff7a1a", "#ffc82e", "#34c759", "#2f86f6", "#9b5cf6", "#ff5fa8", "#8e5a2b"];
export const NOTE_SIZES = [3, 6, 11, 18] as const;
export const NOTE_PX = 600;
export const NOTE_TEXT_MAX = 120;

/** Un trazo: color, grosor, puntos (0–600) en una lista plana, goma (se pinta con el color del papel). */
export interface Stroke { c: string; w: number; p: number[]; e?: 1 }
export type NoteMode = "open" | "approve" | "off";
export interface Note { id: string; author: string; handle: string; paper: Paper; body: string; strokes: Stroke[]; tilt: number; approved: boolean; at: string }
/** locked: cuenta gratis con la prueba de 3 días terminada (la dueña ve el candado de Pro; las visitas, nada). */
/** shown: el interruptor de Widgets (apagado = no está en la sala). pos: dónde la puso la dueña (fracciones de la
 *  pantalla, compu `d` y celular `p`). */
export type NotePos = { d?: [number, number]; p?: [number, number] };
export interface NoteBoard { mode: NoteMode; pending?: number | null; notes: Note[]; locked?: boolean; pro?: boolean; trialEnd?: string | null; shown?: boolean; pos?: NotePos }

export async function loadNoteBoard(owner: string): Promise<NoteBoard | null> {
  const { data, error } = await createClient().rpc("note_it_list", { p_owner: owner });
  if (error) return null;
  const d = (data ?? {}) as Partial<NoteBoard> & { trial_end?: string | null };
  return { mode: (d.mode as NoteMode) ?? "open", pending: d.pending ?? null, notes: (d.notes ?? []) as Note[], locked: !!d.locked, pro: !!d.pro,
    trialEnd: d.trial_end ?? null, shown: !!d.shown, pos: (d.pos ?? {}) as NotePos };
}

/** null si se pegó; "verify" si falta verificar; si no, el texto del error. */
export async function putNote(owner: string, paper: Paper, body: string, strokes: Stroke[]): Promise<string | null> {
  const { error } = await createClient().rpc("note_it_put", { p_owner: owner, p_paper: paper, p_body: body, p_strokes: strokes });
  if (!error) return null;
  const m = error.message ?? "";
  if (/verify_required/.test(m)) return "verify";
  if (/not_signed_in/.test(m)) return "login";
  if (/blocked/.test(m)) return "No puedes dejar notitas acá.";
  if (/too_big/.test(m)) return "Tu dibujo es muy grande: borra un poco.";
  if (/empty/.test(m)) return "Dibuja o escribe algo primero.";
  if (/slow_down/.test(m)) return "Espera unos segundos antes de pegar otra.";
  if (/notes_off/.test(m)) return "Las notitas están apagadas en esta sala.";
  if (/notes_locked/.test(m)) return "Las notitas de esta sala están pausadas.";
  return "No se pudo pegar tu notita.";
}

export const removeNote = (id: string) => createClient().rpc("note_it_remove", { p_id: id }).then(r => !r.error);
export const approveNote = (id: string) => createClient().rpc("note_it_approve", { p_id: id }).then(r => !r.error);
/** El interruptor de Widgets. null si se guardó; "locked" si la prueba gratis terminó. */
export const setNoteShown = (on: boolean) => createClient().rpc("note_it_set_shown", { p_on: on })
  .then(r => (!r.error ? null : /notes_locked/.test(r.error.message ?? "") ? "locked" : "error"));
export const setNotePos = (pos: NotePos) => createClient().rpc("note_it_set_pos", { p_pos: pos }).then(r => !r.error);
/** Avisa a la pila de la sala que algo cambió (Widgets, el visor). */
export const NOTE_BOARD_EVENT = "ml-noteit-changed";
export const noteBoardChanged = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTE_BOARD_EVENT)); };

export const DEFAULT_POS = { d: [0.02, 0.62] as [number, number], p: [0.96, 0.62] as [number, number] };
/** Dónde va la pila en píxeles, dentro de los bordes que deja la pantalla (barras arriba y abajo). */
export function placeNoteIt(frac: [number, number], vw: number, vh: number, w: number, h: number, top: number, bottom: number) {
  const maxX = Math.max(0, vw - w - 8), minY = top, maxY = Math.max(top, vh - bottom - h);
  const x = Math.round(8 + Math.min(1, Math.max(0, frac[0])) * (maxX - 8));
  const y = Math.round(minY + Math.min(1, Math.max(0, frac[1])) * (maxY - minY));
  return { x, y };
}
export function fracOf(x: number, y: number, vw: number, vh: number, w: number, h: number, top: number, bottom: number): [number, number] {
  const maxX = Math.max(9, vw - w - 8), minY = top, maxY = Math.max(top + 1, vh - bottom - h);
  return [Math.round(Math.min(1, Math.max(0, (x - 8) / (maxX - 8))) * 1e4) / 1e4, Math.round(Math.min(1, Math.max(0, (y - minY) / (maxY - minY))) * 1e4) / 1e4];
}

export const setNoteMode = (mode: NoteMode) => createClient().rpc("note_it_set_mode", { p_mode: mode }).then(r => !r.error);

/** Chico: puntos enteros dentro del papel, sin los que quedan a menos de 3 px del anterior. */
export function packStroke(s: Stroke): Stroke {
  const out: number[] = [];
  for (let k = 0; k < s.p.length; k += 2) {
    const x = Math.round(Math.max(0, Math.min(NOTE_PX, s.p[k]))), y = Math.round(Math.max(0, Math.min(NOTE_PX, s.p[k + 1])));
    const n = out.length;
    if (n >= 2 && Math.abs(out[n - 2] - x) < 3 && Math.abs(out[n - 1] - y) < 3 && k < s.p.length - 2) continue;
    out.push(x, y);
  }
  return { ...s, p: out };
}
export const strokesSize = (list: Stroke[]) => JSON.stringify(list).length;

export function strokePath(p: number[]): string {
  if (p.length < 2) return "";
  if (p.length === 2) return `M${p[0]} ${p[1]}l0.01 0`;
  let d = `M${p[0]} ${p[1]}`;
  for (let k = 2; k < p.length - 2; k += 2) {
    const mx = (p[k] + p[k + 2]) / 2, my = (p[k + 1] + p[k + 3]) / 2;
    d += `Q${p[k]} ${p[k + 1]} ${mx} ${my}`;
  }
  return d + `L${p[p.length - 2]} ${p[p.length - 1]}`;
}

/** Días que le quedan a la prueba gratis (1–3), o null si es Pro / no hay prueba / ya terminó. */
export function trialDaysLeft(trialEnd: string | null | undefined, now = Date.now()): number | null {
  if (!trialEnd) return null;
  const ms = Date.parse(trialEnd) - now;
  return ms > 0 ? Math.ceil(ms / 86400e3) : null;
}
