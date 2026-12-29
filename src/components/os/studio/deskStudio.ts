/**
 * MyLand OS — Etapa 3b (editor de la compu). Lógica pura, sin React, para poder probarla.
 *
 * La compu usa las mismas apps del Estudio del celular (studioLogic.ts), pero con todo a la vista: barra de menú
 * arriba, «Mi card» fija a la izquierda, el inspector a la derecha con las pestañas de carpeta de la app y un Dock
 * abajo. Nada de esto cambia qué se guarda ni cómo: solo dónde vive cada cosa.
 */
import type { ObjectId } from "@/lib/inspectorObjects";
import { STUDIO_APPS, studioApps, studioPlaceOf, type StudioApp, type StudioAppId, type StudioScope } from "./studioLogic";

/** Panel «Mi card» (izquierda), su margen y desde qué ancho queda fijo (más angosto: se abre encima, desde el Dock). */
export const DESK_FILES_W = 272;
export const DESK_FILES_GAP = 12;
export const DESK_FILES_MIN_VW = 1340;
/** Lo que ocupa el panel fijo a la izquierda del lienzo. */
export function deskFilesSpace(viewportW: number): number {
  return viewportW >= DESK_FILES_MIN_VW ? DESK_FILES_W + DESK_FILES_GAP * 2 : 0;
}
/** El Dock del editor (abajo, centrado en el lienzo). */
export const DESK_STUDIO_DOCK_H = 82;

/** Pestañas de carpeta del inspector: las de la app donde vive la parte (solo las que tienen controles propios;
 * Acomodar es arrastrar en la card, y Tamaño / Borde / Animar están dentro de Fondo y Brillos). */
export interface DeskTab { id: string; label: string; object: ObjectId }
export function deskTabsOf(object: ObjectId): { app: StudioApp | null; tabs: DeskTab[] } {
  const place = studioPlaceOf(object).win;
  const app = place.app === "part" ? null : STUDIO_APPS.card.concat(STUDIO_APPS.muro).find(a => a.id === place.app) ?? null;
  if (!app) return { app: null, tabs: [] };
  const tabs = app.tabs.filter((t): t is DeskTab => !!t.object).map(t => ({ id: t.id, label: t.label, object: t.object }));
  return { app, tabs };
}

/** Qué parte abre cada app del Dock (la primera pestaña con controles). Las de la Sala no abren partes. */
export function deskAppObject(app: StudioApp): ObjectId | null {
  return app.tabs.find(t => t.object)?.object ?? null;
}

/** Apps del Dock de la compu: las del celular. «Mi card» abre / cierra el panel de la izquierda. */
export function deskDockApps(scope: StudioScope, widgets: boolean, badges = false): readonly StudioApp[] {
  return studioApps(scope, widgets, badges);
}
/** Atajo de cada app del Dock: su número (1–7), con el foco en el lienzo (⌥1 / ⌥2 ya son Social y Avisos). */
export function deskDockKey(scope: StudioScope, widgets: boolean, id: StudioAppId, badges = false): string | undefined {
  const i = deskDockApps(scope, widgets, badges).findIndex(a => a.id === id);
  return i >= 0 && i < 9 ? String(i + 1) : undefined;
}

/** Menú del clic derecho. Acciones con id: CanvasBoard decide qué hace cada una. */
export type DeskMenuAction =
  | "edit" | "write" | "font" | "hide" | "show" | "cardBg" | "cardFx"
  | "stickerFront" | "stickerBack" | "stickerDelete" | "stickerHide" | "stickerShow"
  | "elFront" | "elForward" | "elBackward" | "elBack" | "elLock" | "elUnlock" | "elDelete";
export interface DeskMenuItem { action: DeskMenuAction; label: string; keys?: string; danger?: boolean }
export type DeskMenuEntry = DeskMenuItem | "sep";

const TEXT_ROLES: readonly ObjectId[] = ["name", "handle", "descriptor", "location", "bio", "about"];

/** Una parte de la card. `hidden` = undefined si esa parte no se puede ocultar (no hay campo para eso). */
export function deskPartMenu(id: ObjectId, hidden: boolean | undefined): DeskMenuEntry[] {
  const out: DeskMenuEntry[] = [{ action: "edit", label: "Editar" }];
  if (TEXT_ROLES.includes(id) && id !== "handle") out.push({ action: "write", label: "Escribir" });
  if (TEXT_ROLES.includes(id)) out.push({ action: "font", label: "Fuente" });
  if (hidden !== undefined) out.push({ action: hidden ? "show" : "hide", label: hidden ? "Mostrar" : "Ocultar" });
  out.push("sep", { action: "cardBg", label: "Fondo de la card" }, { action: "cardFx", label: "Efectos de la card" });
  return out;
}

/** Un sticker de la card. */
export function deskStickerMenu(hidden: boolean): DeskMenuEntry[] {
  return [
    { action: "edit", label: "Editar sticker" },
    { action: "stickerFront", label: "Traer adelante" },
    { action: "stickerBack", label: "Enviar atrás" },
    { action: hidden ? "stickerShow" : "stickerHide", label: hidden ? "Mostrar" : "Ocultar" },
    "sep",
    { action: "stickerDelete", label: "Borrar", danger: true },
  ];
}

/** Una imagen, texto o música de la sala. */
export function deskElementMenu(locked: boolean): DeskMenuEntry[] {
  return [
    { action: "edit", label: "Editar" },
    "sep",
    { action: "elFront", label: "Traer al frente" },
    { action: "elForward", label: "Subir" },
    { action: "elBackward", label: "Bajar" },
    { action: "elBack", label: "Enviar al fondo" },
    "sep",
    { action: locked ? "elUnlock" : "elLock", label: locked ? "Desbloquear" : "Bloquear" },
    { action: "elDelete", label: "Borrar", keys: "⌫", danger: true },
  ];
}

/** El menú «Agregar» de la barra (antes el «+» del rail). */
export const DESK_ADD_ITEMS = [
  { id: "text", label: "Texto", sub: "Título, frase, lo que quieras" },
  { id: "image", label: "Imagen", sub: "Foto, logo o GIF" },
] as const;

/**
 * Mapa de reubicación (Etapa 3b): cada cosa del rail y de la barra de antes del editor de la compu → dónde vive
 * ahora. `menu` = «Menú › Ítem» de la barra de menú; `place` = otro lugar. El test comprueba que cada ítem de menú
 * nombrado existe de verdad.
 */
export const DESK_RELOCATION: Record<string, { menu?: string; place?: string }> = {
  "Rail › Seleccionar (V)": { menu: "Editar › Seleccionar", place: "tecla V con el foco en el lienzo" },
  "Rail › Agregar (A)": { menu: "Agregar › Texto", place: "Dock › Agregar y tecla A" },
  "Rail › Capas (L)": { menu: "Ver › Capas", place: "Mi card en Sala › Capas y orden, y tecla L" },
  "Rail › Tu sala": { menu: "Ver › Ajustes de la sala", place: "barra › Sala" },
  "Rail › Buscar": { menu: "Ver › Buscar cards", place: "⌘K busca en los ajustes" },
  "Barra › Inicio": { menu: "myLand › Volver a Inicio", place: "⌘E / Ctrl+E" },
  "Barra › Deshacer": { menu: "Editar › Deshacer", place: "botón de la barra" },
  "Barra › Rehacer": { menu: "Editar › Rehacer", place: "botón de la barra" },
  "Barra › Vista previa": { menu: "Archivo › Ver mi perfil público", place: "botón del ojo en la barra" },
  "Barra › Compartir": { menu: "Archivo › Compartir como historia" },
  "Barra › Publicar": { menu: "Archivo › Publicar", place: "botón Publicar de la barra" },
  "Barra › Más opciones › Salir": { menu: "myLand › Salir" },
  "Barra › Más opciones › My Land": { place: "es la única sala: el editor siempre está en ella" },
  "Atajos › Cuadrícula": { menu: "Ver › Mostrar cuadrícula" },
  "Atajos › Ajustar a la cuadrícula": { menu: "Ver › Ajustar a la cuadrícula" },
  "Atajos › Copiar / Pegar / Duplicar": { menu: "Editar › Duplicar" },
  "Atajos › Borrar": { menu: "Editar › Borrar" },
};
