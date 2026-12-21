/**
 * Widgets en la sala (2026-12-21, pedido del usuario): las apps de Pocket OS (Muro, MyBoard, Amigos, Note it, MP3)
 * también se pueden poner sueltas en la sala de la compu, como tiles de una grilla tipo Lumia (1×1, 2×2, 4×2) con
 * el look iOS 6 / Mac OS X de myLand. El dorso de la card sigue igual: el tile abre la misma app en el dorso.
 *
 * Datos: `card.roomApps` (se guarda con la card, como `proPlayer`); una entrada por app, en coordenadas de la sala.
 * Sin migración. Poner o mover uno es de Pro (el editor abre el SaleWindow); una visita los ve solo si la base dice
 * que la dueña es Pro (`ownerPro`, igual que el reproductor), así que un JSON editado a mano no muestra nada.
 * Solo compu: en el celular la sala no se dibuja entera y los widgets viven en el dorso.
 */
import type { PocketWidget } from "@/lib/pocketOs";

export type RoomAppId = PocketWidget;
export const ROOM_APP_IDS: readonly RoomAppId[] = ["wall", "board", "friends", "notes", "mp3"];
/** s = 1×1, m = 2×2, w = 4×2 (las tres medidas de un tile de Lumia). */
export type TileSize = "s" | "m" | "w";
export const TILE_SIZES: readonly TileSize[] = ["s", "m", "w"];
export interface RoomApp { id: RoomAppId; x: number; y: number; size: TileSize; pin?: boolean }

/** Medida de un tile en la sala (px de la sala): unidad 150, separación 12. */
export const TILE_UNIT = 150;
export const TILE_GAP = 12;
export function tilePx(size: TileSize): { w: number; h: number } {
  const u = TILE_UNIT, g = TILE_GAP;
  return size === "s" ? { w: u, h: u } : size === "m" ? { w: 2 * u + g, h: 2 * u + g } : { w: 4 * u + 3 * g, h: 2 * u + g };
}
/** El tamaño con el que cada app llega a la sala (el Muro, ancho: entran los posts). */
export const DEFAULT_SIZE: Record<RoomAppId, TileSize> = { wall: "w", board: "m", friends: "m", notes: "s", mp3: "m" };
export const isRoomApp = (v: unknown): v is RoomAppId => typeof v === "string" && (ROOM_APP_IDS as readonly string[]).includes(v);

const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? Math.round(Math.max(-20000, Math.min(20000, v))) : null);

/** Solo lo conocido, una vez cada app (lo escribe el navegador de la dueña: nunca se confía). */
export function cleanRoomApps(raw: unknown): RoomApp[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: RoomApp[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (!isRoomApp(o.id) || out.some(a => a.id === o.id)) continue;
    const x = num(o.x), y = num(o.y);
    if (x === null || y === null) continue;
    const size = TILE_SIZES.includes(o.size as TileSize) ? (o.size as TileSize) : DEFAULT_SIZE[o.id];
    out.push({ id: o.id, x, y, size, ...(o.pin === true ? { pin: true } : {}) });
  }
  return out.length ? out : undefined;
}

export interface Box { x: number; y: number; w: number; h: number }
/** El tile entero adentro de la sala. */
export function clampTile(a: RoomApp, room: Box): RoomApp {
  const { w, h } = tilePx(a.size);
  return { ...a, x: Math.round(Math.max(room.x, Math.min(room.x + room.w - w, a.x))), y: Math.round(Math.max(room.y, Math.min(room.y + room.h - h, a.y))) };
}
/** Poner (o mover) una app: queda centrada donde se soltó, adentro de la sala. */
export function placeApp(list: readonly RoomApp[] | undefined, id: RoomAppId, cx: number, cy: number, room: Box, size?: TileSize): RoomApp[] {
  const cur = list?.find(a => a.id === id);
  const s = size ?? cur?.size ?? DEFAULT_SIZE[id];
  const { w, h } = tilePx(s);
  const next = clampTile({ id, x: cx - w / 2, y: cy - h / 2, size: s, ...(cur?.pin ? { pin: true } : {}) }, room);
  return [...(list ?? []).filter(a => a.id !== id), next];
}
export function patchApp(list: readonly RoomApp[] | undefined, id: RoomAppId, patch: Partial<Omit<RoomApp, "id">>, room?: Box): RoomApp[] {
  return (list ?? []).map(a => {
    if (a.id !== id) return a;
    const n = { ...a, ...patch };
    if (patch.pin === false) delete n.pin;
    return room ? clampTile(n, room) : n;
  });
}
export const removeApp = (list: readonly RoomApp[] | undefined, id: RoomAppId): RoomApp[] => (list ?? []).filter(a => a.id !== id);
/** Lo que se guarda: undefined cuando no queda ninguna (la card no carga un campo vacío). */
export const roomAppsValue = (list: readonly RoomApp[]): RoomApp[] | undefined => (list.length ? [...list] : undefined);

/** Un lugar libre cerca de la card para «Poner en la sala» sin arrastrar: a la derecha, después abajo, después a la
 * izquierda, en columnas de la grilla, sin pisar otro tile. */
export function freeSpot(list: readonly RoomApp[] | undefined, id: RoomAppId, card: Box, room: Box, size?: TileSize): { x: number; y: number } {
  const s = size ?? DEFAULT_SIZE[id];
  const { w, h } = tilePx(s);
  const others = (list ?? []).filter(a => a.id !== id).map(a => ({ ...tilePx(a.size), x: a.x, y: a.y }));
  const hits = (x: number, y: number) => [...others, { x: card.x, y: card.y, w: card.w, h: card.h }]
    .some(b => x < b.x + b.w + TILE_GAP && x + w + TILE_GAP > b.x && y < b.y + b.h + TILE_GAP && y + h + TILE_GAP > b.y);
  const step = TILE_UNIT + TILE_GAP;
  const cols = [card.x + card.w + 48, card.x - w - 48, card.x + card.w + 48 + 2 * step, card.x - w - 48 - 2 * step];
  for (const x0 of cols) {
    for (let y = card.y; y + h <= room.y + room.h; y += step) {
      const p = clampTile({ id, x: x0, y, size: s }, room);
      if (!hits(p.x, p.y)) return { x: p.x + w / 2, y: p.y + h / 2 };
    }
  }
  return { x: card.x + card.w + 48 + w / 2, y: card.y + h / 2 };
}
