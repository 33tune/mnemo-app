/**
 * Widgets en la sala (2026-12-21, v2): las apps de Pocket OS (Muro, MyBoard, Amigos, Note it) se ponen sueltas en la
 * sala de la compu como ventanas reales, con el tema de Pocket OS de la dueña, y se agrandan o achican libremente desde
 * las esquinas y los bordes (como la card en el editor). El reproductor NO es una de estas: es el de siempre
 * (`card.proPlayer`), con las mismas manijas (cambian su `scale`).
 *
 * Datos: `card.roomApps` (se guarda con la card, como `proPlayer`); una entrada por app, en px de la sala. Sin
 * migración. Poner, mover o agrandar es de Pro (el editor abre el SaleWindow); una visita los ve solo si la base dice
 * que la dueña es Pro, así que un JSON editado a mano no muestra nada.
 * Solo compu: en el celular la sala no se dibuja entera y las apps viven en el dorso.
 */

export type RoomAppId = "wall" | "board" | "friends" | "notes" | "shelf";
export const ROOM_APP_IDS: readonly RoomAppId[] = ["wall", "board", "friends", "notes", "shelf"];
/** Color de la notita de arriba cuando la pila está vacía (y de la cinta). */
export type NoteTone = "yellow" | "pink" | "blue" | "green";
export const NOTE_TONES: readonly NoteTone[] = ["yellow", "pink", "blue", "green"];
/** Lo que hay detrás de la pila de Note it. */
export type NoteBack = "none" | "cork" | "card";
export const NOTE_BACKS: readonly NoteBack[] = ["none", "cork", "card"];

export interface RoomApp {
  id: RoomAppId; x: number; y: number; w: number; h: number;
  /** Fijo: no se mueve ni se agranda por accidente. */
  pin?: boolean;
  /** MyBoard: el board que muestra (id); sin él (o "list", datos viejos), los álbumes. */
  board?: string;
  /** Note it. */
  tone?: NoteTone; back?: NoteBack;
  /** Capas (2026-12-21): su lugar entre imágenes, textos y stickers, como ellos (pinta en zIndex + layer × 100). Sin
   * ellos, justo encima de la card (como antes). */
  zIndex?: number; layer?: 0 | 1 | 2;
}

export interface Box { x: number; y: number; w: number; h: number }
export interface Limits { min: [number, number]; max: [number, number]; def: [number, number] }
/** Medidas de cada app en px de la sala: la más chica en la que se usa bien, la más grande que tiene sentido y con la
 * que llega. El Muro, alto (entran posts); MyBoard, casi cuadrado; Note it, cuadrado. */
export const LIMITS: Record<RoomAppId, Limits> = {
  wall: { min: [140, 160], max: [760, 1000], def: [380, 540] },
  board: { min: [130, 140], max: [900, 900], def: [420, 480] },
  friends: { min: [110, 110], max: [720, 640], def: [340, 400] },
  notes: { min: [70, 70], max: [520, 520], def: [260, 260] },
  shelf: { min: [120, 140], max: [900, 900], def: [400, 460] },
};
/** Como la card (2026-12-21, pedido del usuario): por debajo de este tamaño la app no se aprieta, se dibuja a este
 * tamaño y se achica entera (zoom parejo), así un widget puede quedar chiquito y se sigue viendo igual. */
export const BASE: Record<RoomAppId, [number, number]> = { wall: [280, 320], board: [260, 280], friends: [320, 300], notes: [150, 150], shelf: [300, 340] };
/** El zoom del contenido de una caja `w` × `h` (1 = tamaño real) y la medida en la que se dibuja por dentro. */
export function insideOf(id: RoomAppId, w: number, h: number): { k: number; w: number; h: number } {
  const [bw, bh] = BASE[id];
  const k = Math.min(1, w / bw, h / bh);
  return { k, w: Math.round(w / k), h: Math.round(h / k) };
}
/** El reproductor: su `scale` (las manijas lo agrandan sin deformarlo). */
export const PLAYER_SCALE: [number, number] = [0.25, 1.8];

export const isRoomApp = (v: unknown): v is RoomAppId => typeof v === "string" && (ROOM_APP_IDS as readonly string[]).includes(v);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? Math.round(Math.max(-20000, Math.min(20000, v))) : null);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** La primera versión (del mismo día, sin mergear) guardaba tamaños fijos de grilla: se leen como medidas. */
const LEGACY: Record<string, [number, number]> = { s: [150, 150], m: [312, 312], w: [636, 312] };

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
    const lim = LIMITS[o.id];
    const legacy = typeof o.size === "string" ? LEGACY[o.size] : undefined;
    const w = num(o.w) ?? legacy?.[0] ?? lim.def[0], h = num(o.h) ?? legacy?.[1] ?? lim.def[1];
    const a: RoomApp = { id: o.id, x, y, w: clamp(w, lim.min[0], lim.max[0]), h: clamp(h, lim.min[1], lim.max[1]) };
    if (o.pin === true) a.pin = true;
    const z = num(o.zIndex);
    if (z !== null) a.zIndex = clamp(z, 1, 1_000_000);
    if (o.layer === 0 || o.layer === 1 || o.layer === 2) a.layer = o.layer;
    if (o.id === "board" && typeof o.board === "string" && (o.board === "list" || /^[a-z0-9]{4,24}$/i.test(o.board))) a.board = o.board;
    if (o.id === "notes") {
      if (NOTE_TONES.includes(o.tone as NoteTone)) a.tone = o.tone as NoteTone;
      if (NOTE_BACKS.includes(o.back as NoteBack)) a.back = o.back as NoteBack;
    }
    out.push(a);
  }
  return out.length ? out : undefined;
}

/** La app entera adentro de la sala y con medidas posibles. */
export function clampApp(a: RoomApp, room: Box): RoomApp {
  const lim = LIMITS[a.id];
  const w = Math.round(clamp(a.w, lim.min[0], Math.min(lim.max[0], room.w))), h = Math.round(clamp(a.h, lim.min[1], Math.min(lim.max[1], room.h)));
  return { ...a, w, h, x: Math.round(clamp(a.x, room.x, room.x + room.w - w)), y: Math.round(clamp(a.y, room.y, room.y + room.h - h)) };
}
/** Poner (o mover) una app: queda centrada donde se soltó, adentro de la sala, con su medida (o la de fábrica). */
export function placeApp(list: readonly RoomApp[] | undefined, id: RoomAppId, cx: number, cy: number, room: Box): RoomApp[] {
  const cur = list?.find(a => a.id === id);
  const [w, h] = cur ? [cur.w, cur.h] : LIMITS[id].def;
  const next = clampApp({ ...(cur ?? { id }), id, w, h, x: cx - w / 2, y: cy - h / 2 } as RoomApp, room);
  return [...(list ?? []).filter(a => a.id !== id), next];
}
export function patchApp(list: readonly RoomApp[] | undefined, id: RoomAppId, patch: Partial<Omit<RoomApp, "id">>, room?: Box): RoomApp[] {
  return (list ?? []).map(a => {
    if (a.id !== id) return a;
    const n: RoomApp = { ...a, ...patch };
    (Object.keys(n) as (keyof RoomApp)[]).forEach(k => { if (n[k] === undefined || n[k] === false) delete n[k]; });
    return room ? clampApp(n, room) : n;
  });
}
export const removeApp = (list: readonly RoomApp[] | undefined, id: RoomAppId): RoomApp[] => (list ?? []).filter(a => a.id !== id);
/** Al frente = última de la lista (se dibujan en orden). */
export const raiseApp = (list: readonly RoomApp[], id: RoomAppId): RoomApp[] => {
  const a = list.find(x => x.id === id);
  return a && list[list.length - 1] !== a ? [...list.filter(x => x !== a), a] : [...list];
};
/** Lo que se guarda: undefined cuando no queda ninguna (la card no carga un campo vacío). */
export const roomAppsValue = (list: readonly RoomApp[]): RoomApp[] | undefined => (list.length ? [...list] : undefined);

/** La card se recentró para otra pantalla: los widgets (sus lugares están en px de la sala, guardados en la card) se
 * mueven lo mismo que las imágenes. Sin esto quedaban atrás y se desordenaban (2026-12-24). El reproductor sin lugar
 * propio sigue a la card solo. null = nada que mover. */
export function shiftWidgets<P extends { x?: number; y?: number }>(card: { roomApps?: unknown; proPlayer?: P }, dx: number, dy: number): { roomApps?: RoomApp[]; proPlayer?: P } | null {
  const out: { roomApps?: RoomApp[]; proPlayer?: P } = {};
  const apps = cleanRoomApps(card.roomApps);
  if (apps) out.roomApps = apps.map(a => ({ ...a, x: Math.round(a.x + dx), y: Math.round(a.y + dy) }));
  const p = card.proPlayer;
  if (p && (typeof p.x === "number" || typeof p.y === "number")) {
    out.proPlayer = { ...p, ...(typeof p.x === "number" ? { x: Math.round(p.x + dx) } : {}), ...(typeof p.y === "number" ? { y: Math.round(p.y + dy) } : {}) };
  }
  return out.roomApps || out.proPlayer ? out : null;
}

// ── Capas: los widgets entre las imágenes ──────────────────────────────────────────────────────────────────────
/** Id de un widget en el panel Capas (nunca choca con un elemento: esos son UUID o «tipo-número»). */
export const WIDGET_LAYER_PREFIX = "rw:";
export type WidgetKey = RoomAppId | "player";
export const widgetLayerId = (k: WidgetKey) => `${WIDGET_LAYER_PREFIX}${k}`;
export const widgetOfLayerId = (id: string): WidgetKey | null => {
  if (!id.startsWith(WIDGET_LAYER_PREFIX)) return null;
  const k = id.slice(WIDGET_LAYER_PREFIX.length);
  return k === "player" || isRoomApp(k) ? k : null;
};
export interface WidgetLayer { key: WidgetKey; zIndex: number; layer: 0 | 1 | 2 }
/** Dónde pinta cada widget: el suyo si lo tiene; si no, encima de la card, en el orden de la lista (el reproductor
 * último), como siempre. Lo usan la sala (z de cada caja) y Capas (las filas). */
export function widgetLayers(apps: readonly RoomApp[], player: { zIndex?: number; layer?: 0 | 1 | 2 } | null, card: { zIndex?: number; layer?: number }): WidgetLayer[] {
  const cl = card.layer === 1 || card.layer === 2 ? card.layer : 0;
  const cz = (card.zIndex ?? 0) + 1;
  const list: { key: WidgetKey; s: { zIndex?: number; layer?: 0 | 1 | 2 } }[] = [...apps.map(a => ({ key: a.id as WidgetKey, s: a })), ...(player ? [{ key: "player" as const, s: player }] : [])];
  return list.map((x, i) => ({ key: x.key, zIndex: x.s.zIndex ?? cz + i, layer: x.s.layer ?? (x.s.zIndex !== undefined ? 1 : cl) }));
}
export const widgetPaintZ = (w: WidgetLayer) => w.zIndex + w.layer * 100;

// ── Agrandar / achicar desde una manija (como la card en el editor) ─────────────────────────────────────────────
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export const HANDLES: readonly Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
/**
 * La caja después de arrastrar la manija `h` dx, dy (px de la sala). El borde opuesto queda quieto; con `ratio` (Shift,
 * o el reproductor) mantiene la proporción. Nunca más chica que `min` ni más grande que `max`, ni afuera de la sala.
 */
export function resizeBox(b: Box, h: Handle, dx: number, dy: number, min: [number, number], max: [number, number], room: Box, ratio = false): Box {
  const east = h.includes("e"), west = h.includes("w"), south = h.includes("s"), north = h.includes("n");
  // El borde que se mueve no pasa la sala: el máximo se achica a lo que hay hasta la pared.
  const maxW = Math.min(max[0], east ? room.x + room.w - b.x : west ? b.x + b.w - room.x : max[0]);
  const maxH = Math.min(max[1], south ? room.y + room.h - b.y : north ? b.y + b.h - room.y : max[1]);
  let w = b.w + (east ? dx : west ? -dx : 0);
  let hh = b.h + (south ? dy : north ? -dy : 0);
  if (ratio) {
    const r = b.w / b.h;
    // Manda el lado que más se movió; en un borde solo, el otro lado lo sigue.
    if (!east && !west) w = hh * r;
    else if (!north && !south) hh = w / r;
    else if (Math.abs(w - b.w) / b.w >= Math.abs(hh - b.h) / b.h) hh = w / r; else w = hh * r;
    w = Math.max(1, w); hh = Math.max(1, hh);
    // Adentro de [min, max] sin deformar: lo que pide el mínimo, salvo que no entre (la pared manda).
    const lo = Math.max(min[0] / w, min[1] / hh), hi = Math.min(maxW / w, maxH / hh);
    const f = Math.min(Math.max(1, lo), Math.max(0, hi));
    w *= f; hh *= f;
  } else {
    w = clamp(w, min[0], Math.max(min[0], maxW));
    hh = clamp(hh, min[1], Math.max(min[1], maxH));
  }
  w = Math.round(w); hh = Math.round(hh);
  // En una esquina con proporción y un borde solo, el lado que sigue crece hacia los dos costados.
  const x = west ? b.x + b.w - w : east ? b.x : ratio && (north || south) && !east && !west ? Math.round(b.x + (b.w - w) / 2) : b.x;
  const y = north ? b.y + b.h - hh : south ? b.y : ratio && (east || west) && !north && !south ? Math.round(b.y + (b.h - hh) / 2) : b.y;
  return { x, y, w, h: hh };
}

/** Un lugar libre cerca de la card para «Agregar» sin arrastrar: a la derecha, después a la izquierda, bajando, sin
 * pisar otra app ni la card. Devuelve el centro. */
export function freeSpot(list: readonly RoomApp[] | undefined, id: RoomAppId, card: Box, room: Box, extra: Box[] = []): { x: number; y: number } {
  const [w, h] = list?.find(a => a.id === id) ? [list.find(a => a.id === id)!.w, list.find(a => a.id === id)!.h] : LIMITS[id].def;
  const gap = 28;
  const others: Box[] = [...(list ?? []).filter(a => a.id !== id), card, ...extra];
  const hits = (x: number, y: number) => others.some(b => x < b.x + b.w + gap && x + w + gap > b.x && y < b.y + b.h + gap && y + h + gap > b.y);
  const cols = [card.x + card.w + 56, card.x - w - 56, card.x + card.w + 56 + 420, card.x - w - 56 - 420];
  for (const x0 of cols) {
    for (let y = Math.max(room.y, card.y - 120); y + h <= room.y + room.h; y += 40) {
      const p = clampApp({ id, x: x0, y, w, h }, room);
      if (!hits(p.x, p.y)) return { x: p.x + w / 2, y: p.y + h / 2 };
    }
  }
  return { x: card.x + card.w + 56 + w / 2, y: card.y + h / 2 };
}
