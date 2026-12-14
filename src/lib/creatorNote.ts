/**
 * «Una nota del creador» (2026-12-14, pedido del usuario): una sola vez por cuenta, a quienes ya tenían cuenta la
 * próxima vez que entran y a las cuentas nuevas apenas terminan el registro. Lógica pura (testeada).
 *
 * Dónde se guarda: en la metadata del usuario de Supabase Auth (`user_metadata.creator_note_v1` = fecha de aceptación),
 * por cuenta y no por navegador. Esa metadata viaja dentro de la sesión, así que leerla no cuesta ninguna consulta;
 * no hay tabla, trigger ni función nueva en la base. `auth.updateUser` hace un merge: no toca el resto de la metadata.
 */
export const CREATOR_NOTE_KEY = "creator_note_v1";

/** Rutas donde nunca sale: antes de tener cuenta (login, registro, elegir @), páginas legales, admin, /app y /pro. */
export const CREATOR_NOTE_SKIP = /^\/(app|admin|terminos|privacidad|reembolsos|login|auth|reset-password|setup|crear|dev|pro|regalo)(\/|$)/;

/** Esta cuenta ya la aceptó (según la metadata que trae la sesión o la que devolvió Auth). */
export function creatorNoteAccepted(meta: unknown): boolean {
  if (!meta || typeof meta !== "object") return false;
  const v = (meta as Record<string, unknown>)[CREATOR_NOTE_KEY];
  return typeof v === "string" && v.length > 0;
}

/** El final real del texto está a la vista dentro de la caja con scroll (2 px de tolerancia por el redondeo). */
export function reachedEnd(scrollTop: number, clientHeight: number, scrollHeight: number): boolean {
  return scrollTop + clientHeight >= scrollHeight - 2;
}

/** Marca local (solo para no repetir una consulta a Auth ni mostrarla en otra pestaña): nunca decide sola. */
export const localAckKey = (uid: string) => `ml_creator_note_ok:${uid}`;
