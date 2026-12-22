"use client";
/**
 * Pocket OS › Personalizar (owner, editor only; loaded on demand). The approved prototype's tabs on the real fields:
 *  - The 5 new themes and their tabs: Premium. Without Premium, touching them is a TRY (PocketOS shows it, «Aplicar» asks the paywall).
 *  - Dock: Estilos rápidos and Íconos are free too (2026-12-22).
 *  - Fondo, Mosaicos, Interfaz, Muro y visitas: free, saved at once. The wallpaper never carries a Premium key with it
 *    (only free keys are written; the editor and the database check it again).
 * Today's wall fields keep their place: own background = card.wallEffects + commentsBox.bgMode, font / colors / corners
 * = commentsBox, hidden = commentsBox.hidden, who writes = profiles.comments_off, Fragmentos = resource settings.
 * Every control of the editor's old «Muro» menu (ProfileWallMenu, removed 2026-12-14) lives here now, with the same
 * components and the same writes: «Tu fondo» = ProfileBackgroundMenu, «Propios» = CardEffectsSection, Letra =
 * FontField with every CANVAS_FONTS font. Only the wall's button stays in the editor (Card › Botón): it is on the front.
 */
import React, { useState } from "react";
import type { CardEffects, CommentsBoxStyle, ProfileCardData } from "@/types";
import { POCKET_APPS, POCKET_THEMES, WALLPAPERS, applyThemePatch, cleanPocket, resolvePocketLook, restorePrevPatch, themeOf,
  type IconStyle, type Pal, type PocketLook, type PocketPrefs, type TileStyle } from "@/lib/pocket";
import { uploadToStorage } from "@/lib/storage";
import { useWallSettings } from "@/hooks/useWall";
import { useResourceSettings } from "@/hooks/useResources";
import { FontField } from "@/ui";
import { CANVAS_FONTS } from "@/lib/fontList";
import { COMMENTS_RADIUS } from "@/lib/comments";
import { resolveWallLook, wallOwnBg } from "@/lib/wall";
import ProfileBackgroundMenu from "@/components/canvas/ProfileBackgroundMenu";
import { CardEffectsSection } from "@/components/canvas/ProfileEffectsMenu";
import { Choice, Icon, cVars, lookVars, palColor, wallCss } from "./pocketUi";
import type { PocketPatch } from "./PocketOS";
import { HOME_SLOTS, type PocketWidget } from "@/lib/pocketOs";
import { ACC, FILL_NAMES, LAYOUTS, LAYOUT_META, OWN, SHAPE_NAMES, TINT_NAMES, resolveOs, type OsLayout, type OsLook, type PocketLayout } from "@/lib/pocketOs";
import { wallpaperSwatches } from "./PocketThemes";
import type { usePocketNotes } from "./PocketNotes";
import { noteBoardChanged, setNoteMode, setNoteShown, type NoteMode } from "@/lib/noteIt";
import { openPaywall } from "@/components/pro/Paywall";

let startAtWidgets = false;
/** The next Personalizar opens on «Widgets». */
export function pocketSettingsAtWidgets() { startAtWidgets = true; }

type SetTab = "temas" | "fondo" | "mosaicos" | "iconos" | "interfaz" | "widgets" | "visitas";
const SET_TABS: { id: SetTab; label: string; premium?: boolean }[] = [
  { id: "temas", label: "Estilos rápidos" }, { id: "fondo", label: "Fondo" }, { id: "mosaicos", label: "Mosaicos" },
  { id: "iconos", label: "Íconos" }, { id: "interfaz", label: "Interfaz" }, { id: "widgets", label: "Widgets" }, { id: "visitas", label: "Muro y visitas" },
];
/** Personalizar of the 5 new themes (the design canvas's PersonalizarTema): every one is Premium but Widgets / visits. */
type OsTab = "estilo" | "fondo" | "colores" | "iconos" | "widgets" | "visitas";
const OS_TABS: { id: OsTab; label: string; premium?: boolean }[] = [
  { id: "estilo", label: "Estilo", premium: true }, { id: "fondo", label: "Fondo", premium: true }, { id: "colores", label: "Colores", premium: true },
  { id: "iconos", label: "Íconos", premium: true }, { id: "widgets", label: "Widgets" }, { id: "visitas", label: "Muro y visitas" },
];
const PAL_OPTS: [string, string][] = [["multi", "Uno por app"], ["pastel", "Pastel"], ["accent", "Mi color"], ["mono", "Grafito"]];
const ACCENTS = ["#FF5C9A", "#C6FF3A", "#9ED8FF", "#1BA1E2", "#FFB43B", "#B98BFF", "#F5F5F7", "#121015"];

/** «En tu inicio»: every widget the owner can show, in the Inicio's order, and which are on (at most HOME_SLOTS). */
export type HomeWidgets = { list: { id: PocketWidget; label: string; icon: React.ComponentProps<typeof Icon>["n"]; desc: string }[]; on: PocketWidget[]; set: (on: PocketWidget[]) => void };
export default function PocketSettings({ card, saved, look, premium, trying, onSave, onSaveFree, preview, notes, onArrange, home }: {
  /** The card as shown (with the try). */
  card: ProfileCardData;
  /** The card as saved. */
  saved: ProfileCardData;
  look: PocketLook;
  /** The owner has Premium (database). */
  premium: boolean;
  trying: boolean;
  /** «Ordenar el inicio»: back to the Inicio with its widgets ready to swap (free). */
  onArrange?: () => void;
  home?: HomeWidgets;
  onSave: (patch: Pick<ProfileCardData, "pocket" | "commentsBox"> & PocketPatch, premium: boolean) => void;
  onSaveFree: (patch: PocketPatch) => void;
  preview: React.ReactNode;
  notes: ReturnType<typeof usePocketNotes>;
}) {
  // Celular (2026-12-21): «Widgets» del Estudio abre esta pestaña (en el celular los widgets son las apps del dorso).
  const [atWidgets] = useState(() => { const w = startAtWidgets; startAtWidgets = false; return w; });
  const [tab, setTab] = useState<SetTab>(atWidgets ? "widgets" : "temas");
  const [osTab, setOsTab] = useState<OsTab>(atWidgets ? "widgets" : "estilo");
  const pocket = cleanPocket(card.pocket);
  const layout: PocketLayout = pocket.l ?? "dock";
  const box = card.commentsBox ?? {};
  const wall = useWallSettings();
  const res = useResourceSettings();
  const [upErr, setUpErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [homeOpen, setHomeOpen] = useState(false);

  const setPocket = (patch: Partial<PocketPrefs>) => {
    const next: PocketPrefs = { ...pocket, ...patch };
    for (const k of Object.keys(next) as (keyof PocketPrefs)[]) if (next[k] === undefined) delete next[k];
    return Object.keys(next).length ? next : undefined;
  };
  const setBox = (patch: Partial<CommentsBoxStyle>): CommentsBoxStyle | undefined => {
    const next: CommentsBoxStyle = { ...box, ...patch };
    for (const k of Object.keys(next) as (keyof CommentsBoxStyle)[]) if (next[k] === undefined) delete next[k];
    return Object.keys(next).length ? next : undefined;
  };
  const free = (patch: Partial<PocketPrefs>) => onSaveFree({ pocket: setPocket(patch) });
  const paid = (patch: Partial<PocketPrefs>) => onSave({ pocket: setPocket(patch) }, true);
  // Going back to Dock takes a Premium key away: always allowed. The other themes are Premium (a try without the plan).
  // Back to Dock also drops the themes' looks being tried (they don't show on Dock): what was saved stays.
  const pickLayout = (l: PocketLayout) => (l === "dock" ? onSave({ pocket: setPocket({ l: undefined, os: cleanPocket(saved.pocket).os }) }, false) : paid({ l }));
  const osLook = layout === "dock" ? undefined : pocket.os?.[layout];
  const setOs = (patch: Partial<OsLook>) => {
    if (layout === "dock") return;
    const next: OsLook = { ...(osLook ?? {}), ...patch };
    for (const k of Object.keys(next) as (keyof OsLook)[]) if (next[k] === undefined) delete next[k];
    const os = { ...(pocket.os ?? {}), [layout]: next };
    if (!Object.keys(next).length) delete os[layout];
    paid({ os: Object.keys(os).length ? os : undefined });
  };
  const themePicker = (
    <>
      <div className="pk-themeline">
        <span>Tema{!premium && <em className="pk-prem"> · los nuevos son Premium</em>}</span>
        {hasPrevSafe(pocket) && !trying && layout === "dock" && <button type="button" className="pk-linkbtn" onClick={() => { const r = restorePrevPatch(saved); if (r) onSaveFree(r); }}><Icon n="undo" s={13} w={2} />Mi estilo de antes</button>}
      </div>
      <div className="pk-layouts" role="radiogroup" aria-label="Tema">
        {LAYOUTS.map(l => (
          <button key={l} type="button" role="radio" aria-checked={layout === l} className={`pk-layout pk-layout--${l}`} onClick={() => pickLayout(l)}>
            <span className="pk-layout__art" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="pk-layout__label">{layout === l && <Icon n="check" s={12} w={2.6} />}{LAYOUT_META[l].label}{l !== "dock" && !premium && <Icon n="lock" s={10} w={2.4} />}</span>
          </button>
        ))}
      </div>
      {home && (
        <button type="button" className="pk-arrangebtn" onClick={() => setHomeOpen(true)}>
          <Icon n="apps" s={18} w={2} />
          <span><b>Widgets del inicio</b><span>Elige cuáles se ven y en qué orden</span></span>
          <Icon n="next" s={16} w={2.2} />
        </button>
      )}
    </>
  );
  const widgets = <WidgetsTab notes={notes} />;

  const pickWallpaper = (id: string) => {
    if (id === "card" || id === "own") {
      // Own with nothing stored yet starts from what the back shows now (as the old menu did), so nothing jumps.
      const seed = id === "own" && !card.wallEffects?.bg && !box.bg ? { wallEffects: { ...card.wallEffects, bg: { color: wallLook.bg } } } : {};
      onSaveFree({ pocket: setPocket({ wp: undefined }), commentsBox: setBox({ bgMode: id }), ...seed });
      return;
    }
    onSaveFree({ pocket: setPocket({ wp: id as PocketPrefs["wp"] }) });
  };
  const ownColor = (color: string) => onSaveFree({
    pocket: setPocket({ wp: undefined }), commentsBox: setBox({ bgMode: "own" }),
    wallEffects: { ...card.wallEffects, bg: { ...(card.wallEffects?.bg ?? {}), color, image: undefined } },
  });
  const ownImage = async (f: File | undefined) => {
    if (!f) return;
    setUpErr(null); setBusy(true);
    try {
      const { publicUrl } = await uploadToStorage(f);
      onSaveFree({ pocket: setPocket({ wp: undefined }), commentsBox: setBox({ bgMode: "own" }),
        wallEffects: { ...card.wallEffects, bg: { ...(card.wallEffects?.bg ?? {}), image: publicUrl } } });
    } catch (e) { setUpErr(e instanceof Error ? e.message : "No se pudo subir la imagen."); }
    setBusy(false);
  };
  const ownBg = card.wallEffects?.bg;
  const wallLook = resolveWallLook(card);
  // «Tu fondo» (the old Muro › Fondo › Propio): the same background menu as the card, on card.wallEffects.
  const ownFx = { ...card.wallEffects, ...wallOwnBg(card) } as CardEffects;
  const setOwnBg = (patch: Partial<CardEffects>) => {
    const next: CardEffects = { ...card.wallEffects, bg: patch.bg, gradient: patch.gradient };
    if (!next.bg) delete next.bg;
    if (!next.gradient) delete next.gradient;
    onSaveFree({ pocket: setPocket({ wp: undefined }), wallEffects: Object.keys(next).length ? next : undefined,
      commentsBox: setBox({ bgMode: "own", ...(box.bg || box.bgImage || box.opacity !== undefined ? { bg: undefined, bgImage: undefined, opacity: undefined } : {}) }) });
  };
  // «Propios» (the old Muro › Efectos › Propios): the effects gallery on card.wallEffects; the own background stays.
  const wallFx = card.wallEffects ?? {};
  const setOwnFx = (patch: CardEffects) => {
    const next: CardEffects = { ...patch, bg: wallFx.bg, gradient: wallFx.gradient };
    if (!next.bg) delete next.bg;
    if (!next.gradient) delete next.gradient;
    onSaveFree({ wallEffects: Object.keys(next).length ? next : undefined });
  };

  // «Widgets del inicio»: its own screen (the tabs' area is too short for a list), same bar and boxes as Personalizar.
  if (homeOpen && home) return (
    <div className="pk-appview">
      <div className="pk-appbar" style={cVars(palColor(look, look.iconPal, "settings"))}>
        <button type="button" className="pk-appbar__icon pk-appbar__back" onClick={() => setHomeOpen(false)} aria-label="Volver a Personalizar"><Icon n="back" s={16} w={2.2} /></button>
        <h2 className="pk-appbar__title">Widgets del inicio</h2>
      </div>
      <div className="pk-scroll pk-set"><HomeTab home={home} onArrange={onArrange} /></div>
    </div>
  );
  if (layout !== "dock") {
    const L = layout as OsLayout;
    const r = resolveOs(L, osLook);
    const wps = wallpaperSwatches(L, r);
    const photoAt = wps.length - 1;
    const wpOf = (k: number) => (k === photoAt ? 3 : k);
    const curWp = L === "mosaico" ? Math.min(r.wp, 2) : r.wp;
    const icon = (k: number, f: number, size: number) => resolveOs(L, { ...(osLook ?? {}), sh: k, fi: f }).icon("wall", size);
    return (
      <div className="pk-appview">
        <div className="pk-appbar" style={cVars(palColor(look, look.iconPal, "settings"))}>
          <span className="pk-appbar__icon"><Icon n="settings" s={16} w={2} /></span>
          <h2 className="pk-appbar__title">Personalizar</h2>
        </div>
        <div className="pk-preview" aria-label="Vista previa del inicio"><div className="pk-preview__inner">{preview}</div></div>
        {themePicker}
        <div className="pk-skins pk-settabs" role="tablist" aria-label="Qué personalizar">
          {OS_TABS.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={osTab === t.id} onClick={() => setOsTab(t.id)}
              ref={el => { if (el && osTab === t.id) el.parentElement?.scrollTo({ left: el.offsetLeft - 14 }); }}>
              {t.label}{t.premium && !premium && <Icon n="lock" s={10} w={2.4} />}
            </button>
          ))}
        </div>
        <div className="pk-scroll pk-set">
          {osTab === "estilo" && (
            <>
              <p className="pk-note">{LAYOUT_META[L].intro}</p>
              {OWN[L].map(o => (
                <React.Fragment key={o.id}>
                  <div className="pk-section">{o.label}</div>
                  <Choice value={String(r.own[o.id])} locked={!premium} onChange={v => setOs({ o: { ...(osLook?.o ?? {}), [o.id]: Number(v) } })}
                    options={o.opts.map((t, k) => [String(k), t] as [string, string])} />
                </React.Fragment>
              ))}
            </>
          )}
          {osTab === "fondo" && (
            <>
              <div className="pk-section">Fondo de pantalla</div>
              <div className="pk-wps" role="radiogroup" aria-label="Fondo de pantalla">
                {wps.map((w, k) => (
                  <button key={w.name} type="button" role="radio" aria-checked={(k === photoAt ? (L === "mosaico" ? curWp >= 2 : curWp >= 3) : curWp === k)}
                    onClick={() => setOs({ wp: wpOf(k) || undefined })}>
                    <span className={k === photoAt ? "pk-wps__card" : undefined} style={k === photoAt ? undefined : { background: w.css }} />{w.name}
                  </button>
                ))}
              </div>
              <p className="pk-note">«Tu foto» pone el fondo de tu card detrás de tu pocket.</p>
            </>
          )}
          {osTab === "colores" && (
            <>
              <div className="pk-section">Modo</div>
              <Choice value={r.dark ? "dark" : "light"} locked={!premium} onChange={v => setOs({ dk: v === "dark" })} options={[["dark", "Oscuro"], ["light", "Claro"]]} />
              <div className="pk-section">Color</div>
              <div className="pk-swatches" role="radiogroup" aria-label="Color">
                {ACC.map(([name, hex], k) => <button key={hex} type="button" role="radio" aria-checked={!osLook?.c && r.accHex === hex} aria-label={name} style={{ background: hex }} onClick={() => setOs({ pal: k, c: undefined })} />)}
                <label className="pk-sw-custom" aria-label="Tu color"><input type="color" value={r.accHex} onChange={e => setOs({ c: e.target.value })} /></label>
              </div>
              <p className="pk-note">Un solo color arma todos los tonos del tema.</p>
            </>
          )}
          {osTab === "iconos" && (
            <>
              <div className="pk-section">Forma</div>
              <div className="pk-icopick" role="radiogroup" aria-label="Forma de los íconos">
                {SHAPE_NAMES.map((n, k) => { const x = icon(k, r.fill, 40); return (
                  <button key={n} type="button" role="radio" aria-checked={r.shape === k} onClick={() => setOs({ sh: k })}>
                    <span style={{ borderRadius: x.r, background: x.bg, boxShadow: x.sh, color: x.fg }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={x.d} /></svg></span>{n}
                  </button>); })}
              </div>
              <div className="pk-section">Relleno</div>
              <div className="pk-icopick" role="radiogroup" aria-label="Relleno de los íconos">
                {FILL_NAMES.map((n, k) => { const x = icon(r.shape, k, 40); return (
                  <button key={n} type="button" role="radio" aria-checked={r.fill === k} onClick={() => setOs({ fi: k })}>
                    <span style={{ borderRadius: x.r, background: x.bg, boxShadow: x.sh, color: x.fg }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={x.d} /></svg></span>{n}
                  </button>); })}
              </div>
              <div className="pk-section">Color de los íconos</div>
              <Choice value={String(r.tint)} locked={!premium} onChange={v => setOs({ ti: Number(v) })} options={TINT_NAMES.map((t, k) => [String(k), t] as [string, string])} />
            </>
          )}
          {osTab === "widgets" && widgets}
          {osTab === "visitas" && <VisitsTab box={box} pocket={pocket} wall={wall} res={res} free={free} onSaveFree={onSaveFree} setBox={setBox} />}
          {!premium && osTab !== "widgets" && osTab !== "visitas" && (
            <p className="pk-note">Los temas nuevos son de Premium. Pruébalos acá: solo tú los ves y nada se guarda hasta que toques «Aplicar».</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="pk-appview">
      <div className="pk-appbar" style={cVars(palColor(look, look.iconPal, "settings"))}>
        <span className="pk-appbar__icon"><Icon n="settings" s={16} w={2} /></span>
        <h2 className="pk-appbar__title">Personalizar</h2>
      </div>
      <div className="pk-preview" aria-label="Vista previa del inicio"><div className="pk-preview__inner">{preview}</div></div>
      {themePicker}
      <div className="pk-skins pk-settabs" role="tablist" aria-label="Qué personalizar">
        {SET_TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            ref={el => { if (el && tab === t.id) el.parentElement?.scrollTo({ left: el.offsetLeft - 14 }); }}>
            {t.label}{t.premium && !premium && <Icon n="lock" s={10} w={2.4} />}
          </button>
        ))}
      </div>
      <div className="pk-scroll pk-set">
        {tab === "temas" && (
          <>
            <div className="pk-themes" role="radiogroup" aria-label="Temas">
              {POCKET_THEMES.map(t => (
                <ThemeCard key={t.id} id={t.id} label={t.label} active={(pocket.t ?? "myland") === t.id}
                  onPick={() => onSave(applyThemePatch(card, t.id), false)} />
              ))}
            </div>
            <p className="pk-note">Estilo actual: <b>{themeOf(pocket.t).label}</b></p>
            <p className="pk-note">Un estilo cambia fondo, mosaicos, íconos, letra y colores juntos. Después puedes tocar cualquier detalle.</p>
          </>
        )}
        {tab === "fondo" && (
          <>
            <div className="pk-section">Fondo de pantalla</div>
            <div className="pk-wps" role="radiogroup" aria-label="Fondo de pantalla">
              <button type="button" role="radio" aria-checked={look.wallpaper === "card"} onClick={() => pickWallpaper("card")}><span className="pk-wps__card" />Como la card</button>
              {Object.entries(WALLPAPERS).map(([id, w]) => (
                <button key={id} type="button" role="radio" aria-checked={look.wallpaper === id} onClick={() => pickWallpaper(id)}>
                  <span style={{ background: w.css }} />{w.label}
                </button>
              ))}
              <label className="pk-wps__up" aria-checked={look.wallpaper === "own" && !ownBg?.image} role="radio">
                <span style={{ background: ownBg?.color ?? "#1d3b30" }}><input type="color" value={ownBg?.color ?? "#1d3b30"} onChange={e => ownColor(e.target.value)} aria-label="Color de fondo" /></span>Color
              </label>
              <label className="pk-wps__up" aria-checked={look.wallpaper === "own" && !!ownBg?.image} role="radio">
                <span style={ownBg?.image ? { background: `center / cover url("${ownBg.image}")` } : undefined}>
                  {!ownBg?.image && <Icon n="plus" s={18} />}
                  <input type="file" accept="image/*" disabled={busy} onChange={e => { void ownImage(e.target.files?.[0]); e.target.value = ""; }} aria-label="Subir imagen de fondo" />
                </span>{busy ? "Subiendo…" : "Tu imagen"}
              </label>
            </div>
            {upErr && <p className="pk-note" role="alert">{upErr}</p>}
            {look.wallpaper === "own"
              ? <details className="pk-fine"><summary>Ajustar tu fondo <em>colores, degradado, imagen</em></summary>
                  <div className="pk-fine__body" data-mnemo-ui=""><ProfileBackgroundMenu effective={ownFx} raw={ownFx} onChange={setOwnBg} /></div></details>
              : <button type="button" className="pk-linkbtn" onClick={() => pickWallpaper("own")}><Icon n="plus" s={13} w={2} />Usar tu fondo (colores, degradado, imagen)</button>}
            <div className="pk-section">Oscurecer el fondo <em>{look.dim}%</em></div>
            <input className="pk-range" type="range" min={0} max={60} step={5} value={look.dim} onChange={e => free({ dim: Number(e.target.value) || undefined })} aria-label="Oscurecer el fondo" />
            <div className="pk-section">Efectos del fondo</div>
            <Choice value={look.fx} onChange={v => {
              if (v === "card" || v === "none" || v === "own") onSaveFree({ pocket: setPocket({ fx: undefined }), commentsBox: setBox({ fxMode: v, fx: undefined }) });
              else free({ fx: v as PocketPrefs["fx"] });
            }} options={[["card", "Como la card"], ["none", "Ninguno"], ["own", "Propios"], ["glitter", "Brillitos"], ["holo", "Holo"], ["scan", "Líneas"]]} />
            {look.fx === "own" && (
              <details className="pk-fine" open><summary>Efectos propios <em>holo, glitter, strass, borde…</em></summary>
                <div className="pk-fine__body" data-mnemo-ui=""><CardEffectsSection effective={wallFx} raw={wallFx} onChange={setOwnFx} /></div></details>
            )}
            <p className="pk-note">El fondo es gratis para todos.</p>
          </>
        )}
        {tab === "mosaicos" && (
          <>
            <div className="pk-section">Estilo</div>
            <Choice value={look.tileStyle} onChange={v => free({ tile: v as TileStyle })} options={[["solid", "Sólido"], ["glass", "Vidrio"], ["outline", "Contorno"], ["bevel", "Biselado"]]} />
            <div className="pk-section">Colores</div>
            <Choice value={look.tilePal} onChange={v => free({ tp: v as Pal })} options={PAL_OPTS} />
            <label className="pk-switch"><span>Mosaicos vivos<em>se mueven y muestran lo nuevo</em></span>
              <input type="checkbox" checked={look.live} onChange={e => free({ live: e.target.checked })} /><i aria-hidden="true" /></label>
          </>
        )}
        {tab === "iconos" && (
          <>
            <div className="pk-section">Estilo de íconos</div>
            <Choice value={look.iconStyle} onChange={v => free({ ic: v as IconStyle })} options={[["gel", "Gel"], ["flat", "Plano"], ["bb", "Clásico"], ["line", "Línea"], ["pixel", "Pixel"]]} />
            <div className="pk-section">Color de íconos</div>
            <Choice value={look.iconPal} onChange={v => free({ ip: v as Pal })} options={PAL_OPTS} />
            <p className="pk-note">Se usan igual en el inicio, en la barra de cada app y en Mejores amigos.</p>
          </>
        )}
        {tab === "interfaz" && (
          <>
            <div className="pk-section">Modo</div>
            <Choice value={look.theme} onChange={v => free({ th: v as "dark" | "light" })} options={[["dark", "Oscuro"], ["light", "Claro"]]} />
            <div className="pk-section">Mi color <em>acento y «Mi color»</em></div>
            <div className="pk-swatches" role="radiogroup" aria-label="Color">
              {ACCENTS.map(c => <button key={c} type="button" role="radio" aria-checked={look.accent === c} aria-label={c} style={{ background: c }} onClick={() => onSaveFree({ commentsBox: setBox({ accent: c }) })} />)}
              <label className="pk-sw-custom" aria-label="Otro color"><input type="color" value={look.accent} onChange={e => onSaveFree({ commentsBox: setBox({ accent: e.target.value }) })} /></label>
            </div>
            <div className="pk-section">Color del texto</div>
            <div className="pk-swatches" role="radiogroup" aria-label="Color del texto">
              <button type="button" role="radio" aria-checked={!box.color} className="pk-sw-auto" onClick={() => onSaveFree({ commentsBox: setBox({ color: undefined }) })}>Auto</button>
              {["#F5F5F7", "#17151c", "#E9FFE0", "#FFE1EE", "#9ED8FF"].map(c => <button key={c} type="button" role="radio" aria-checked={box.color === c} aria-label={c} style={{ background: c }} onClick={() => onSaveFree({ commentsBox: setBox({ color: c }) })} />)}
              <label className="pk-sw-custom" aria-label="Otro color de texto"><input type="color" value={box.color ?? wallLook.color} onChange={e => onSaveFree({ commentsBox: setBox({ color: e.target.value }) })} /></label>
            </div>
            <div className="pk-section">Letra</div>
            <div className="pk-fine__body pk-fine__body--flat" data-mnemo-ui="">
              <FontField label="Letra del celular" value={box.font ?? wallLook.font} fonts={CANVAS_FONTS} sample={`@${card.handle || "tu"}`}
                modified={!!box.font} onReset={() => onSaveFree({ commentsBox: setBox({ font: undefined }) })} onChange={v => onSaveFree({ commentsBox: setBox({ font: v }) })} />
            </div>
            <div className="pk-section">Esquinas <em>{look.radius} px</em></div>
            <input className="pk-range" type="range" min={COMMENTS_RADIUS.min} max={COMMENTS_RADIUS.max} step={1} value={Math.min(COMMENTS_RADIUS.max, look.radius)} onChange={e => onSaveFree({ commentsBox: setBox({ radius: Number(e.target.value) }) })} aria-label="Redondez de las esquinas" />
            <div className="pk-section">Barra de abajo</div>
            <Choice value={look.nav} onChange={v => free({ nav: v as PocketPrefs["nav"] })} options={[["pearl", "Perla"], ["keys", "Teclas"], ["bar", "Mínima"]]} />
          </>
        )}
        {tab === "widgets" && widgets}
        {tab === "visitas" && <VisitsTab box={box} pocket={pocket} wall={wall} res={res} free={free} onSaveFree={onSaveFree} setBox={setBox} />}
      </div>
    </div>
  );
}

/** A theme's mini home, drawn from its own values (no phone mounted for it). */
function ThemeCard({ id, label, active, onPick }: { id: string; label: string; active: boolean; onPick: () => void }) {
  const l = resolvePocketLook({ pocket: { t: id } }, true);
  return (
    <button type="button" role="radio" aria-checked={active} className="pk-themecard" onClick={onPick}>
      <span className={`pk-themecard__art pk-ts-${l.tileStyle} pk-ic-${l.iconStyle} pk-t-${l.theme}`}
        style={{ ...lookVars(l), background: l.wallpaper === "card" ? "linear-gradient(160deg,#ffd6f0,#b98bff 45%,#3b2a6b)" : wallCss(l) }}>
        <i className="pk-tile" style={{ ...cVars(palColor(l, l.tilePal, "wall")), gridColumn: "1 / -1" }} />
        <i className="pk-tile" style={cVars(palColor(l, l.tilePal, "mp3"))} />
        <i className="pk-tile" style={cVars(palColor(l, l.tilePal, "friends"))} />
        <span className="pk-themecard__icons">{(["wall", "friends", "mp3", "board"] as const).map(a => <i key={a} className="pk-app__icon" style={cVars(palColor(l, l.iconPal, a))} />)}</span>
      </span>
      <span className="pk-themecard__label">{active && <Icon n="check" s={13} w={2.6} />}{label}</span>
    </button>
  );
}

const hasPrevSafe = (p: PocketPrefs) => !!p.prev;

/** Muro y visitas: the same for every theme. */
function VisitsTab({ box, pocket, wall, res, free, onSaveFree, setBox }: {
  box: CommentsBoxStyle; pocket: PocketPrefs; wall: ReturnType<typeof useWallSettings>; res: ReturnType<typeof useResourceSettings>;
  free: (patch: Partial<PocketPrefs>) => void; onSaveFree: (patch: PocketPatch) => void; setBox: (patch: Partial<CommentsBoxStyle>) => CommentsBoxStyle | undefined;
}) {
  return (
    <>
      <label className="pk-switch"><span>Mostrar mi celular<em>apagado: la card no tiene botón para dar vuelta</em></span>
        <input type="checkbox" checked={!box.hidden} onChange={e => onSaveFree({ commentsBox: setBox({ hidden: e.target.checked ? undefined : true }) })} /><i aria-hidden="true" /></label>
      <div className="pk-section">Quién puede escribir en el muro</div>
      <Choice value={wall.off ? "me" : "all"} onChange={v => wall.setOff(v === "me")} options={[["all", "Todos"], ["me", "Solo yo"]]} />
      <label className="pk-switch"><span>Mostrar mis Fragmentos</span>
        <input type="checkbox" checked={!res.hidden} disabled={!res.loaded} onChange={e => res.set({ hidden: !e.target.checked })} /><i aria-hidden="true" /></label>
      {!res.hidden && <><div className="pk-section">Permitir descargas</div>
        <Choice value={res.locked ? "none" : "all"} onChange={v => res.set({ locked: v === "none" })} options={[["all", "Todas"], ["none", "Ninguna"]]} /></>}
      <div className="pk-section">Apps que ven las visitas</div>
      {POCKET_APPS.filter(a => !a.owner && !a.fixed).map(a => (
        <label key={a.id} className="pk-switch pk-switch--tight"><span>{a.label}</span>
          <input type="checkbox" checked={!pocket.hide?.includes(a.id)} onChange={e => {
            const hide = e.target.checked ? (pocket.hide ?? []).filter(x => x !== a.id) : [...(pocket.hide ?? []), a.id];
            free({ hide: hide.length ? hide : undefined });
          }} /><i aria-hidden="true" /></label>
      ))}
      <p className="pk-note"><Icon n="lock" s={12} w={2} /> Personalizar nunca aparece para las visitas. El MP3 solo lo ven si tu plan incluye el reproductor y tiene canciones.</p>
    </>
  );
}

/** Widgets: Note it (its switch and who writes; free for everyone since 2026-12-22). */
/** «En tu inicio»: a switch per widget; the Inicio has room for HOME_SLOTS, and at least one stays. */
function HomeTab({ home, onArrange }: { home: HomeWidgets; onArrange?: () => void }) {
  const full = home.on.length >= HOME_SLOTS;
  return (
    <>
      <div className="pk-section pk-section--first">En tu inicio</div>
      <p className="pk-note pk-note--top">{`Elige qué widgets se ven en el inicio de tu pocket (hasta ${HOME_SLOTS}). Los que saques siguen en Todas las apps.`}</p>
      {home.list.map(w => {
        const on = home.on.includes(w.id), last = on && home.on.length === 1, blocked = !on && full;
        return (
          <label key={w.id} className={`pk-switch pk-switch--tight pk-switch--icon${blocked ? " is-blocked" : ""}`}>
            <span className="pk-switch__ic" aria-hidden="true"><Icon n={w.icon} s={16} w={2} /></span>
            <span>{w.label}<em>{blocked ? "Saca otro para sumarlo" : w.desc}</em></span>
            <input type="checkbox" checked={on} disabled={last || blocked}
              onChange={e => home.set(e.target.checked ? [...home.on, w.id] : home.on.filter(x => x !== w.id))} /><i aria-hidden="true" />
          </label>
        );
      })}
      {onArrange && home.on.length > 1 && (
        <button type="button" className="pk-arrangebtn pk-arrangebtn--in" onClick={onArrange}>
          <Icon n="apps" s={18} w={2} />
          <span><b>Cambiar el orden</b><span>Toca dos widgets en tu inicio para cambiarlos de lugar</span></span>
          <Icon n="next" s={16} w={2.2} />
        </button>
      )}
    </>
  );
}
function WidgetsTab({ notes }: { notes: ReturnType<typeof usePocketNotes> }) {
  const b = notes.board;
  const [err, setErr] = useState<string | null>(null);
  if (!b) return <p className="pk-note">Cargando…</p>;
  const flip = async (on: boolean) => {
    if (on && b.locked) { openPaywall("notes"); return; }
    setErr(null); notes.setBoard({ ...b, shown: on });
    const r = await setNoteShown(on);
    if (r === "locked") { notes.setBoard({ ...b, shown: false, locked: true }); openPaywall("notes"); return; }
    if (r) { notes.setBoard(b); setErr("No se pudo guardar. Prueba de nuevo."); return; }
    noteBoardChanged();
  };
  const mode = async (m: NoteMode) => {
    setErr(null); notes.setBoard({ ...b, mode: m });
    if (!(await setNoteMode(m))) { notes.setBoard(b); setErr("No se pudo guardar. Prueba de nuevo."); return; }
    noteBoardChanged();
  };
  return (
    <>
      <label className="pk-switch"><span>Note it<em>Notitas y dibujos que te dejan en tu pocket.</em></span>
        <input type="checkbox" checked={!!b.shown && !b.locked} onChange={e => { void flip(e.target.checked); }} /><i aria-hidden="true" /></label>
      {!!b.shown && !b.locked && (
        <>
          <div className="pk-section">Quién deja notitas</div>
          <Choice value={b.mode} onChange={v => { void mode(v as NoteMode); }} options={[["open", "Abiertas"], ["approve", "Las reviso"], ["off", "Apagadas"]]} />
        </>
      )}
      {err && <p className="pk-note" role="alert">{err}</p>}
      <p className="pk-note">Note it aparece en tu pocket, en el lugar que le da cada tema. Las notitas quedan guardadas aunque lo apagues.</p>
    </>
  );
}
