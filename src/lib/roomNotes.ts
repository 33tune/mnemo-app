"use client";
/**
 * Notitas (v6 · 5c/5d, 2026-12-07): post-its in a room — each visitor leaves one drawing / short text. Straight to
 * Supabase (room_notes_* RPCs, migration 20261207120000_room_notes.sql). If the migration is not applied yet the
 * widget quietly says so instead of failing.
 */
import { createClient } from "@/lib/supabase/client";

export type Paper = "yellow" | "pink" | "blue" | "black";
export const PAPERS: { id: Paper; label: string; bg: string; ink: string }[] = [
  { id: "yellow", label: "Amarillo", bg: "#FFF1A0", ink: "#2b2614" },
  { id: "pink", label: "Rosa", bg: "#FFD3E4", ink: "#3a1424" },
  { id: "blue", label: "Celeste", bg: "#CFE8FF", ink: "#0f2a44" },
  { id: "black", label: "Negro", bg: "#18171c", ink: "#FF5FA8" },
];
export const NOTE_COLORS = ["#1c1b22", "#ffffff", "#ff2d7a", "#9b5cf6", "#2f86f6", "#2fb84a", "#ffc82e", "#ff7a1a"];
export const NOTE_SIZES = [3, 6, 12] as const;
export const NOTE_PX = 600;

/** One stroke: colour, width, flat list of points (0–600), eraser (drawn in the paper's colour). */
export interface Stroke { c: string; w: number; p: number[]; e?: 1 }
export interface RoomNote { id: string; author: string; handle: string; paper: Paper; body: string; strokes: Stroke[]; tilt: number; approved: boolean; at: string }
export interface NotesState { on: boolean; who?: "verified" | "favorites"; total?: number; pending?: number | null; notes: RoomNote[]; missing?: boolean }

const missing = (e: { message?: string; code?: string } | null) => !!e && (e.code === "PGRST202" || /room_notes_list|Could not find the function/i.test(e.message ?? ""));

export async function loadNotes(owner: string): Promise<NotesState> {
  const { data, error } = await createClient().rpc("room_notes_list", { p_owner: owner });
  if (error) return { on: false, notes: [], missing: missing(error) };
  const d = (data ?? {}) as Partial<NotesState>;
  return { on: !!d.on, who: d.who, total: d.total ?? 0, pending: d.pending ?? null, notes: (d.notes ?? []) as RoomNote[] };
}

export async function putNote(owner: string, paper: Paper, body: string, strokes: Stroke[]): Promise<string | null> {
  const { error } = await createClient().rpc("room_note_put", { p_owner: owner, p_paper: paper, p_body: body, p_strokes: strokes });
  if (!error) return null;
  const m = error.message ?? "";
  if (/verify_required/.test(m)) return "verify";
  if (/favorites_only/.test(m)) return "Solo pueden dejar notitas las personas que tiene en favoritos.";
  if (/blocked/.test(m)) return "No puedes dejar notitas acá.";
  if (/too_big/.test(m)) return "Tu dibujo es muy grande: borra un poco.";
  if (/empty/.test(m)) return "Dibuja o escribe algo primero.";
  if (/slow_down/.test(m)) return "Espera unos segundos.";
  if (/notes_off/.test(m)) return "Las notitas están apagadas en esta sala.";
  return "No se pudo pegar tu notita.";
}

export async function removeNote(id: string): Promise<boolean> {
  const { error } = await createClient().rpc("room_note_remove", { p_id: id });
  return !error;
}
export async function approveNote(id: string): Promise<boolean> {
  const { error } = await createClient().rpc("room_note_approve", { p_id: id });
  return !error;
}

/** Keep it small: integer points, drop the ones closer than 3 px to the last one. */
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
