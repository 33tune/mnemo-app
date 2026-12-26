/**
 * Diseño de posts (2026-12-09). Lógica pura, sin React:
 *  - qué partes de un diseño son Pro (Caja, Globo, Blinkies, Mascota) y cómo quedarse solo con lo gratis;
 *  - los diseños gratis guardados (hasta 2: letra, color, globo, tamaño, animación) en profiles.post_style.designs;
 *  - la lista de la fila «Diseños» del escritor (Sin diseño · mis diseños · plantillas) y cuál está activo;
 *  - el borrador del que prueba cosas Pro sin serlo (se aplica solo si después paga).
 */
import type { PostLook, ProPrefs, BoxDesign } from "@/lib/proCore";
import { cleanPostStyle, sameStyle, type PostStyle } from "@/lib/wall";

export const FREE_DESIGNS_MAX = 2;
/** Abrir «Diseñar post» desde afuera del escritor (el Dock «Post», Vos › myLand Pro). */
export const OPEN_POST_DESIGNER = "ml-open-post-designer";

export type ProPart = "caja" | "globo" | "blinkies" | "mascota";
export const PRO_PART_LABEL: Record<ProPart, string> = { caja: "Caja", globo: "Degradé o marco", blinkies: "Blinkies", mascota: "Mascota" };

/** Las partes Pro que usa un diseño (en el orden de las pestañas). */
export function proPartsOf(look: PostLook | undefined | null): ProPart[] {
  if (!look) return [];
  const out: ProPart[] = [];
  if (look.frame || look.theme || look.card) out.push("caja");
  if (look.box && Object.keys(look.box).length) out.push("globo");
  if (look.deco?.items?.length) out.push("blinkies");
  if (look.pets?.length || look.pet) out.push("mascota");
  return out;
}

/** El diseño sin nada Pro (lo que queda es solo el estilo del texto, que va aparte). */
export function freeLook(): PostLook { return {}; }

/** ¿La animación es Pro para esta cuenta? (cuentas gratis nuevas: sí). */
export function fxIsPro(style: PostStyle, fxLocked: boolean): boolean { return fxLocked && !!style.fx; }

export type FreeDesign = { id: string; name: string; style: PostStyle };

const cleanName = (s: unknown, i: number) => {
  const n = typeof s === "string" ? s.replace(/[<>]/g, "").trim().slice(0, 24) : "";
  return n || `Diseño ${i + 1}`;
};

/** Lo guardado en post_style.designs, limpio (lo mismo que hace set_post_designs en la base). */
export function cleanFreeDesigns(raw: unknown): FreeDesign[] {
  if (!Array.isArray(raw)) return [];
  const out: FreeDesign[] = [];
  for (const e of raw) {
    if (out.length >= FREE_DESIGNS_MAX) break;
    if (!e || typeof e !== "object") continue;
    const o = e as { id?: unknown; name?: unknown; style?: unknown };
    const style = cleanPostStyle(o.style as PostStyle);
    if (!Object.keys(style).length) continue;
    const id = typeof o.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(o.id) ? o.id : `d${out.length + 1}`;
    out.push({ id, name: cleanName(o.name, out.length), style });
  }
  return out;
}

/** Agregar (o reemplazar por id) un diseño gratis; null = ya hay 2 y es uno nuevo. */
export function addFreeDesign(list: FreeDesign[], d: FreeDesign): FreeDesign[] | null {
  const i = list.findIndex(x => x.id === d.id);
  const clean = { ...d, name: cleanName(d.name, i < 0 ? list.length : i), style: cleanPostStyle(d.style) };
  if (i >= 0) return list.map((x, j) => (j === i ? clean : x));
  if (list.length >= FREE_DESIGNS_MAX) return null;
  return [...list, clean];
}

/** Una opción de la fila «Diseños» / del selector. */
export type DesignChoice = {
  id: string;
  name: string;
  kind: "plain" | "free" | "pro" | "template";
  look: PostLook;
  style: PostStyle;
  /** Necesita Pro para publicarse así. */
  pro: boolean;
};

/**
 * Las opciones, en orden: Sin diseño · mis diseños (Pro: los presets; gratis: sus 2 diseños y, si alguna vez fue
 * Pro, sus presets con candado) · plantillas de caja.
 */
export function designChoices(opts: {
  isPro: boolean;
  prefs: ProPrefs | null | undefined;
  free: FreeDesign[];
  templates: readonly (Omit<BoxDesign, "id"> & { name: string })[];
}): { mine: DesignChoice[]; templates: DesignChoice[] } {
  const mine: DesignChoice[] = [{ id: "plain", name: "Sin diseño", kind: "plain", look: {}, style: {}, pro: false }];
  if (!opts.isPro) for (const d of opts.free) mine.push({ id: `f:${d.id}`, name: d.name, kind: "free", look: {}, style: d.style, pro: false });
  for (const p of opts.prefs?.presets ?? []) {
    const { style, ...look } = p.look;
    mine.push({ id: `p:${p.id}`, name: p.name, kind: "pro", look, style: cleanPostStyle(style as PostStyle), pro: proPartsOf(look).length > 0 || !opts.isPro });
  }
  const templates: DesignChoice[] = opts.templates.map((t, i) => {
    const { name, ...rest } = t;
    return { id: `t${i}`, name, kind: "template", look: { frame: { ...rest, id: `t${i}` } }, style: {}, pro: true };
  });
  return { mine, templates };
}

/** Cuál opción está puesta ahora (para marcarla). */
export function activeChoiceId(opts: { isPro: boolean; prefs: ProPrefs | null | undefined; free: FreeDesign[]; style: PostStyle }): string | null {
  if (opts.isPro && opts.prefs) {
    const pr = opts.prefs;
    if (pr.plain || !pr.look || !Object.keys(pr.look).length) {
      const f = opts.free.find(d => sameStyle(d.style, opts.style));
      return f ? `f:${f.id}` : "plain";
    }
    if (pr.active && pr.presets?.some(x => x.id === pr.active)) return `p:${pr.active}`;
    const fid = pr.look.frame?.id;
    if (fid && /^t\d+$/.test(fid)) return fid;
    return null;
  }
  const f = opts.free.find(d => sameStyle(d.style, opts.style));
  if (f) return `f:${f.id}`;
  return Object.keys(cleanPostStyle(opts.style)).length ? null : "plain";
}

/** Borrador de quien probó cosas Pro sin serlo: se aplica solo cuando pasa a Pro. */
export const DESIGN_DRAFT_KEY = "ml_post_design_draft";
export type DesignDraft = { look: PostLook; style: PostStyle; at: number };
const DRAFT_TTL = 14 * 24 * 3600e3;
export function readDraft(raw: string | null, now = Date.now()): DesignDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as DesignDraft;
    if (!d || typeof d !== "object" || typeof d.at !== "number" || now - d.at > DRAFT_TTL) return null;
    // Something Pro (caja, globo, blinkies, mascota) or, since Premium (2026-12-10), at least a style.
    if (!proPartsOf(d.look).length && !Object.keys(cleanPostStyle(d.style)).length) return null;
    return { look: d.look, style: cleanPostStyle(d.style), at: d.at };
  } catch { return null; }
}
