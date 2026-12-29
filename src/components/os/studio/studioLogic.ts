/**
 * MyLand OS — Etapa 3a (editor del celular, «Estudio»). Lógica pura, sin React, para poder probarla.
 *
 * Arriba se elige el espacio (Card · Muro · Sala); abajo, un Dock de apps propio de cada espacio. Cada app abre una
 * ventana con pestañas de carpeta: arriba las herramientas rápidas de siempre (PhoneStudio) y «Ajustes finos» con
 * todos los controles de la parte (ProfileConfigMenu). Nada de esto cambia qué se guarda ni cómo: solo dónde vive.
 */
import type { ObjectId } from "@/lib/inspectorObjects";

/** Herramientas rápidas de PhoneStudio (una por pestaña con `tool`). */
export type StudioTool = "fx" | "bg" | "text" | "photo" | "move" | "size" | "stickers" | "links" | "buttons" | "border" | "anim";
export const STUDIO_TOOLS: readonly StudioTool[] = ["fx", "bg", "text", "photo", "move", "size", "stickers", "links", "buttons", "border", "anim"];

export type StudioScope = "card" | "muro" | "sala";
export const STUDIO_SCOPES: readonly { id: StudioScope; label: string }[] = [
  { id: "card", label: "Card" }, { id: "muro", label: "Muro" }, { id: "sala", label: "Sala" },
];

/** Trazos 24×24 de los íconos del Dock del Estudio (colores en myland-os.css, `[data-studio]`). */
export const STUDIO_ICON = {
  files: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  text: "M5 6h14M12 6v13M9 19h6",
  photo: "M12 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21c1.5-3.5 4-5 7-5s5.5 1.5 7 5",
  links: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  sticker: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
  design: "M4 4h16v16H4zM4 15l5-5 4 4 3-3 4 4",
  fx: "M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z",
  wall: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
  btn: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 12h6M12 9l3 3-3 3",
  room: "M3 5h18v12H3zM8 21h8M12 17v4",
  music: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  widgets: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  pet: "M5 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.5 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM14.5 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 11c-3 0-6 4-6 7a2 2 0 0 0 2 2c1.5 0 2.5-1 4-1s2.5 1 4 1a2 2 0 0 0 2-2c0-3-3-7-6-7z",
  versions: "M4 8h12v12H4zM8 4h12v12",
  badge: "M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.5l.9 1.7 1.9.3-1.4 1.3.3 1.9-1.7-.9-1.7.9.3-1.9-1.4-1.3 1.9-.3z",
} as const;
export type StudioIcon = keyof typeof STUDIO_ICON;

/** Una pestaña de una ventana. `object` = la parte que edita (se selecciona al abrirla); `tool` = sus herramientas
 * rápidas (sin `tool`, la pestaña muestra directamente los Ajustes finos). */
export interface StudioTab { id: string; label: string; object?: ObjectId; tool?: StudioTool }

export type StudioAppId =
  | "files" | "texts" | "photo" | "links" | "stickers" | "design" | "fx"
  | "wallButton"
  /** Insignias (2026-12-28). */
  | "badges"
  /** Muro (2026-12-14): the back is Pocket OS; this opens its Personalizar (the card turns around). */
  | "pocket"
  | "roomBg" | "roomMusic" | "roomPets" | "roomVersions"
  /** Ventana suelta de una parte sin app propia (se abre tocándola o desde Mi card). */
  | "part";

/** Qué hace una app de la Sala: abrir los ajustes de la sala o una sección del Estudio Pro. */
export type SalaTarget = "room" | "pets" | "versions";

export interface StudioApp {
  id: StudioAppId; label: string; icon: StudioIcon; title: string;
  tabs: readonly StudioTab[];
  /** Solo Sala: adónde lleva. */
  sala?: SalaTarget;
  /** Solo cuando hay Widgets (Mis salas vive ahí). */
  needsWidgets?: boolean;
  /** Muro: abre Pocket OS › Personalizar (no una parte del inspector). */
  pocket?: boolean;
}

const TEXT_TABS: readonly StudioTab[] = [
  { id: "name", label: "Nombre", object: "name", tool: "text" },
  { id: "handle", label: "@usuario", object: "handle", tool: "text" },
  { id: "descriptor", label: "Frase", object: "descriptor", tool: "text" },
  { id: "location", label: "Ubicación", object: "location", tool: "text" },
  { id: "bio", label: "Bio", object: "bio", tool: "text" },
  { id: "about", label: "Sobre mí", object: "about", tool: "text" },
  { id: "views", label: "Visitas", object: "views" },
  { id: "allText", label: "Todos", object: "allText" },
];

export const STUDIO_APPS: Record<StudioScope, readonly StudioApp[]> = {
  card: [
    { id: "files", label: "Mi card", icon: "files", title: "Mi card", tabs: [{ id: "files", label: "Partes" }] },
    { id: "texts", label: "Textos", icon: "text", title: "Textos", tabs: TEXT_TABS },
    { id: "photo", label: "Foto", icon: "photo", title: "Foto", tabs: [{ id: "photo", label: "Foto", object: "photo", tool: "photo" }] },
    { id: "links", label: "Links", icon: "links", title: "Links", tabs: [
      { id: "links", label: "Redes", object: "links", tool: "links" },
      { id: "buttons", label: "Botones", object: "buttons", tool: "buttons" },
      { id: "logo", label: "Logo", object: "logo" },
      // The wall's button is a block of the front (2026-12-14: it left the Muro group, which is now Personalizar).
      { id: "wallButton", label: "Botón del muro", object: "wallButton" },
    ] },
    { id: "stickers", label: "Stickers", icon: "sticker", title: "Stickers", tabs: [{ id: "stickers", label: "Stickers", object: "stickers", tool: "stickers" }] },
    { id: "design", label: "Diseño", icon: "design", title: "Diseño de la card", tabs: [
      { id: "bg", label: "Fondo", object: "cardBg", tool: "bg" },
      { id: "move", label: "Acomodar", tool: "move" },
      { id: "size", label: "Tamaño", tool: "size" },
      { id: "border", label: "Borde", tool: "border" },
    ] },
    { id: "fx", label: "Efectos", icon: "fx", title: "Efectos", tabs: [
      { id: "fx", label: "Brillos", object: "cardFx", tool: "fx" },
      { id: "anim", label: "Animar", tool: "anim" },
    ] },
  ],
  muro: [
    // Pocket OS (2026-12-14): the old Muro menu (General, Fondo, Efectos, Texto) lives in the phone's Personalizar.
    { id: "pocket", label: "Personalizar", icon: "wall", title: "Personalizar celular", tabs: [], pocket: true },
  ],
  sala: [
    { id: "roomBg", label: "Fondo", icon: "room", title: "Fondo de la sala", tabs: [], sala: "room" },
    { id: "roomMusic", label: "Música", icon: "music", title: "Música de la sala", tabs: [], sala: "room" },
    { id: "roomPets", label: "Widgets", icon: "widgets", title: "Widgets", tabs: [], sala: "pets" },
    { id: "roomVersions", label: "Versiones", icon: "versions", title: "Mis salas", tabs: [], sala: "versions", needsWidgets: true },
  ],
};

const BADGES_APP: StudioApp = { id: "badges", label: "Insignias", icon: "badge", title: "Insignias", tabs: [{ id: "badges", label: "Insignias" }] };

export function studioApps(scope: StudioScope, widgets: boolean, badges = false): readonly StudioApp[] {
  return STUDIO_APPS[scope].filter(a => !a.needsWidgets || widgets).flatMap(a => (badges && a.id === "stickers" ? [a, BADGES_APP] : [a]));
}

export function studioApp(id: StudioAppId): StudioApp | undefined {
  for (const s of STUDIO_SCOPES) { const a = STUDIO_APPS[s.id].find(x => x.id === id); if (a) return a; }
  return undefined;
}

/** La ventana abierta. `fine` = pestaña en Ajustes finos (todos los controles); `tall` = alta. `object` solo en
 * «part» (una parte sin app propia). */
/** `focus`: Textos opens with the keyboard up in the text's field. */
export interface StudioWin { app: StudioAppId; tab: string; fine?: boolean; tall?: boolean; object?: ObjectId; focus?: boolean }

/** Las pestañas de una ventana. */
export function studioTabs(win: StudioWin, caption: (o: ObjectId) => string): readonly StudioTab[] {
  if (win.app === "part") return win.object ? [{ id: win.object, label: caption(win.object), object: win.object }] : [];
  return studioApp(win.app)?.tabs ?? [];
}
export function studioTab(win: StudioWin, caption: (o: ObjectId) => string): StudioTab | undefined {
  const tabs = studioTabs(win, caption);
  return tabs.find(t => t.id === win.tab) ?? tabs[0];
}

/** Dónde vive cada parte: app y pestaña (tocar una parte dos veces, Mi card, la guía). */
export function studioPlaceOf(id: ObjectId): { scope: StudioScope; win: StudioWin } {
  for (const s of STUDIO_SCOPES) {
    for (const a of STUDIO_APPS[s.id]) {
      const t = a.tabs.find(x => x.object === id);
      if (t) return { scope: s.id, win: { app: a.id, tab: t.id } };
    }
  }
  return { scope: "card", win: { app: "part", tab: id, object: id, fine: true } };
}

/** La pastilla contextual: tres acciones de la parte tocada (+ «⋯» = su ventana entera). */
export interface PillAction { label: string; win: StudioWin }
export function studioPill(id: ObjectId): PillAction[] {
  const place = studioPlaceOf(id).win;
  const at = (tab: string, label: string, fine = false, focus = false): PillAction => ({ label, win: { ...place, tab, fine, ...(focus ? { focus } : {}) } });
  switch (id) {
    case "name": case "handle": case "descriptor": case "location": case "bio": case "about":
      return [at(id, "Escribir", false, true), at(id, "Fuente"), at(id, "Estilo", true)];
    case "photo": return [at("photo", "Cambiar"), at("photo", "Forma"), at("photo", "Efectos", true)];
    case "links": return [at("links", "Redes", true), at("links", "Íconos")];
    case "buttons": return [at("buttons", "Botones", true), at("buttons", "Estilo")];
    case "views": return [at("views", "Ajustes", true)];
    case "logo": return [at("logo", "Ajustes", true)];
    default: return [{ label: "Ajustes", win: { ...place, fine: true } }];
  }
}

/** Mapa de reubicación (Etapa 3a): cada herramienta del Estudio de antes (tira de abajo) → app y pestaña nueva.
 * «Todo» (la hoja completa con buscador) sigue: botón «⤢» de cada ventana. */
export const TOOL_RELOCATION: Record<StudioTool, { app: StudioAppId; tab: string }> = {
  fx: { app: "fx", tab: "fx" },
  anim: { app: "fx", tab: "anim" },
  bg: { app: "design", tab: "bg" },
  move: { app: "design", tab: "move" },
  size: { app: "design", tab: "size" },
  border: { app: "design", tab: "border" },
  text: { app: "texts", tab: "name" },
  photo: { app: "photo", tab: "photo" },
  stickers: { app: "stickers", tab: "stickers" },
  links: { app: "links", tab: "links" },
  buttons: { app: "links", tab: "buttons" },
};

/** Alturas de la ventana (px, sin la zona segura): baja y alta. */
export const STUDIO_DOCK_H = 100;
export function studioWinHeight(tall: boolean, screenH: number): number {
  return tall ? Math.round(Math.max(360, Math.min(screenH * 0.72, screenH - 150))) : Math.round(Math.max(280, Math.min(screenH * 0.42, 340)));
}

/** Mantener apretado: tiempo y tolerancia (los mismos del Dock). */
export const STUDIO_HOLD_MS = 450;
export const STUDIO_HOLD_SLOP = 10;
