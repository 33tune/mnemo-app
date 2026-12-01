"use client";
/** Mis salas (2026-12-01): saved copies of the whole room (Pro 3 · Fundador 5; locked without Pro). Migración
 * 20261201170000_room_presets.sql. Saving and putting one is done by the editor (CanvasBoard): it owns the room. */
import { createClient } from "@/lib/supabase/client";

export interface PresetThumb { wallpaper?: string | null; bg?: string | null; photo?: string | null; name?: string | null; cardBg?: string | null }
export interface RoomPreset { id: string; name: string; created_at: string; updated_at: string; applied_at: string | null; thumb: PresetThumb }
export interface PresetList { limit: number; items: RoomPreset[] }

export async function listPresets(): Promise<PresetList | null> {
  const { data, error } = await createClient().rpc("room_preset_list");
  return error || !data ? null : (data as PresetList);
}
export const renamePreset = (id: string, name: string) => createClient().rpc("room_preset_rename", { p_id: id, p_name: name }).then(({ error }) => !error, () => false);
export const deletePreset = (id: string) => createClient().rpc("room_preset_delete", { p_id: id }).then(({ error }) => !error, () => false);

export function presetError(code: string | null | undefined): string {
  const c = code ?? "";
  if (c.includes("pro_required")) return "Hazte Pro para usar tus salas guardadas.";
  if (c.includes("preset_limit")) return "Ya usaste todos tus lugares. Borra una sala o reemplázala.";
  if (c.includes("too_big")) return "Tu sala es demasiado grande para guardarla.";
  return "No se pudo. Prueba de nuevo.";
}
