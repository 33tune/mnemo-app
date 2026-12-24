"use client";
/**
 * Pocket OS › Personalizar (owner, editor only; loaded on demand). The approved prototype's tabs on the real fields:
 *  - The 5 new themes and their tabs: Premium. Without Premium, touching them is a TRY (PocketOS shows it, «Aplicar» asks the paywall).
 *  - Dock: Estilos rápidos and Íconos are free too (2026-12-22).
 *  - Everything else on Dock, and Privacidad: free, saved at once. The wallpaper never carries a Premium key with it
 *    (only free keys are written; the editor and the database check it again).
 * Today's wall fields keep their place: own background = card.wallEffects + commentsBox.bgMode, font / colors / corners
 * = commentsBox, hidden = commentsBox.hidden, who writes = profiles.comments_off, Fragmentos = resource settings.
 * Every control of the editor's old «Muro» menu (ProfileWallMenu, removed 2026-12-14) lives here now, with the same
 * components and the same writes: «Tu fondo» = ProfileBackgroundMenu, «Propios» = CardEffectsSection, Letra =
 * FontField with every CANVAS_FONTS font. Only the wall's button stays in the editor (Card › Botón): it is on the front.
 */
import React, { useState } from "react";
import type { CardEffects, CommentsBoxStyle, ProfileCardData } from "@/types";
import { POCKET_THEMES, WALLPAPERS, applyThemePatch, cleanPocket, resolvePocketLook, restorePrevPatch,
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
import { LookShell, type LookSec, type SecId } from "./PocketLookShell";
import { ACC, FILL_NAMES, LAYOUTS, LAYOUT_META, OWN, SHAPE_NAMES, TINT_NAMES, resolveOs, type OsLayout, type OsLook, type PocketLayout } from "@/lib/pocketOs";
import { wallpaperSwatches } from "./PocketThemes";
import type { usePocketNotes } from "./PocketNotes";
import { noteBoardChanged, setNoteMode, type NoteMode } from "@/lib/noteIt";

const PAL_OPTS: [Pal, string][] = [["multi", "Varios"], ["pastel", "Pastel"], ["accent", "Tu color"], ["mono", "Grafito"]];
const ACCENTS: [string, string][] = [...ACC.filter(([n]) => n !== "Grafito"), ["Blanco", "#F5F5F7"], ["Negro", "#121015"]];
const INKS: [string, string][] = [["Blanco", "#F5F5F7"], ["Negro", "#17151c"], ["Verde claro", "#E9FFE0"], ["Rosa claro", "#FFE1EE"], ["Celeste", "#9ED8FF"]];
const ICON_STYLES: [IconStyle, string][] = [["gel", "Gel"], ["flat", "Plano"], ["bb", "Clásico"], ["line", "Línea"], ["pixel", "Pixel"]];
const TILE_STYLES: [TileStyle, string][] = [["solid", "Sólido"], ["glass", "Vidrio"], ["outline", "Contorno"], ["bevel", "Biselado"]];
const SHOWN_APPS = ["wall", "friends", "mp3", "board", "notes", "shelf"] as const;

/** Round colors, plus any other one. `cur` not in the list = the last one is the picked one. */
function Swatches({ label, list, cur, custom, onPick, onCustom, children }: {
  label: string; list: [string, string][]; cur?: string; custom: string; onPick: (hex: string, k: number) => void; onCustom: (hex: string) => void; children?: React.ReactNode;
}) {
  const same = (h: string) => cur?.toLowerCase() === h.toLowerCase();
  return (
    <div className="pk-swatches" role="radiogroup" aria-label={label}>
      {children}
      {list.map(([name, hex], k) => <button key={hex} type="button" role="radio" aria-checked={same(hex)} aria-label={name} title={name} style={{ background: hex }} onClick={() => onPick(hex, k)} />)}
      <label className={`pk-sw-custom${cur && !list.some(([, h]) => same(h)) ? " is-on" : ""}`} title="Otro color"><input type="color" value={custom} aria-label="Otro color" onChange={e => onCustom(e.target.value)} /></label>
    </div>
  );
}
/** Options shown as what they look like, not only by name. */
function Looks<T extends string | number>({ label, value, onChange, options, cols, wide }: { label: string; value: T; onChange: (v: T) => void; options: [T, string, React.ReactNode][]; cols: number; wide?: boolean }) {
  return (
    <div className={`pz__looks${wide ? " pz__looks--wide" : ""}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
      {options.map(([id, name, art]) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}><span aria-hidden="true">{art}</span>{name}</button>)}
    </div>
  );
}
const Switch = ({ label, sub, on, set, disabled }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) => (
  <label className="pk-switch"><span>{label}{sub && <em>{sub}</em>}</span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={e => set(e.target.checked)} /><i aria-hidden="true" /></label>
);

export default function PocketSettings({ card, saved, look, premium, trying, onSave, onSaveFree, preview, notes, at, setAt, onBack, onDone }: {
  /** The card as shown (with the try). */
  card: ProfileCardData;
  /** The card as saved. */
  saved: ProfileCardData;
  look: PocketLook;
  /** The owner has Premium (database). */
  premium: boolean;
  trying: boolean;
  at: SecId | null; setAt: (id: SecId | null) => void;
  onBack: () => void; onDone: () => void;
  onSave: (patch: Pick<ProfileCardData, "pocket" | "commentsBox"> & PocketPatch, premium: boolean) => void;
  onSaveFree: (patch: PocketPatch) => void;
  preview: React.ReactNode;
  notes: ReturnType<typeof usePocketNotes>;
}) {
  const pocket = cleanPocket(card.pocket);
  const layout: PocketLayout = pocket.l ?? "dock";
  const box = card.commentsBox ?? {};
  const wall = useWallSettings();
  const res = useResourceSettings();
  const [upErr, setUpErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      <div className="pz__themes" role="radiogroup" aria-label="Tema">
        {LAYOUTS.map(l => (
          <button key={l} type="button" role="radio" aria-checked={layout === l} className={`pk-layout pk-layout--${l}`} onClick={() => pickLayout(l)}>
            <span className="pk-layout__art" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="pk-layout__label">{LAYOUT_META[l].label}{l !== "dock" && !premium && <em className="pz__tag"><Icon n="lock" s={9} w={2.6} />Premium</em>}</span>
          </button>
        ))}
      </div>
      {!premium && <p className="pk-note">Prueba cualquiera: solo tú lo ves hasta que toques «Aplicar».</p>}
      {hasPrevSafe(pocket) && !trying && layout === "dock" && <button type="button" className="pk-linkbtn" onClick={() => { const r = restorePrevPatch(saved); if (r) onSaveFree(r); }}><Icon n="undo" s={13} w={2} />Mi estilo de antes</button>}
    </>
  );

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

  const privacy: LookSec = { id: "privacidad", label: "Privacidad", value: wall.off ? "Solo tú escribes" : "Todos escriben", live: null,
    body: <PrivacyTab box={box} wall={wall} res={res} notes={notes} onSaveFree={onSaveFree} setBox={setBox} /> };
  const dot = (c: string) => <i className="pz__dot" style={{ background: c }} />;
  const shell = (secs: LookSec[]) => <LookShell at={at} setAt={setAt} trying={trying} secs={secs} preview={preview} onBack={onBack} onDone={onDone} />;
  if (layout !== "dock") {
    const L = layout as OsLayout;
    const r = resolveOs(L, osLook);
    const wps = wallpaperSwatches(L, r);
    const photoAt = wps.length - 1;
    const wpOf = (k: number) => (k === photoAt ? 3 : k);
    const curWp = L === "mosaico" ? Math.min(r.wp, 2) : r.wp;
    const art = (look2: Partial<OsLook>, app: (typeof SHOWN_APPS)[number], size: number) => {
      const x = resolveOs(L, { ...(osLook ?? {}), ...look2 }).icon(app, size);
      return <i key={app} className="pz__ico" style={{ width: size, height: size, borderRadius: x.r, background: x.bg, boxShadow: x.sh, color: x.fg }}>
        <svg width={size / 2} height={size / 2} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={x.d} /></svg></i>;
    };
    const wpCss = curWp >= photoAt ? undefined : wps[curWp].css;
    return shell([
      { id: "tema", label: "Tema", value: LAYOUT_META[L].label, body: themePicker },
      { id: "fondo", label: "Fondo", value: <><i className="pz__dot pz__dot--sq" style={{ background: wps[Math.min(curWp, photoAt)]?.css }} />{wps[Math.min(curWp, photoAt)]?.name}</>, body: <>
              <div className="pk-wps" role="radiogroup" aria-label="Fondo de pantalla">
                {wps.map((w, k) => (
                  <button key={w.name} type="button" role="radio" aria-checked={(k === photoAt ? (L === "mosaico" ? curWp >= 2 : curWp >= 3) : curWp === k)}
                    onClick={() => setOs({ wp: wpOf(k) || undefined })}>
                    <span className={k === photoAt ? "pk-wps__card" : undefined} style={k === photoAt ? undefined : { background: w.css }} />{w.name}
                  </button>
                ))}
              </div>
              <p className="pk-note">«Tu foto» pone el fondo de tu card detrás de tu pocket.</p>
      </> },
      { id: "colores", label: "Colores", value: dot(r.accHex), body: <>
              <div className="pk-section">Modo</div>
              <Choice value={r.dark ? "dark" : "light"} locked={!premium} onChange={v => setOs({ dk: v === "dark" })} options={[["dark", "Oscuro"], ["light", "Claro"]]} />
              <div className="pk-section">Color</div>
              <Swatches label="Color" list={ACC} cur={osLook?.c ?? r.accHex} custom={r.accHex} onPick={(_, k) => setOs({ pal: k, c: undefined })} onCustom={c => setOs({ c })} />
              <p className="pk-note">Un solo color arma todos los tonos del tema.</p>
      </> },
      { id: "iconos", label: "Íconos", value: art({}, "wall", 26), live: <div className="pz__icons" style={{ background: wpCss }} aria-hidden="true">{SHOWN_APPS.map(a => art({}, a, 44))}</div>, body: <>
              <div className="pk-section">Forma</div>
              <Looks label="Forma de los íconos" cols={6} value={r.shape} onChange={k => setOs({ sh: k })} options={SHAPE_NAMES.map((n, k) => [k, n, art({ sh: k }, "wall", 34)])} />
              <div className="pk-section">Relleno</div>
              <Looks label="Relleno de los íconos" cols={6} value={r.fill} onChange={k => setOs({ fi: k })} options={FILL_NAMES.map((n, k) => [k, n, art({ fi: k }, "wall", 34)])} />
              <div className="pk-section">Color</div>
              <Looks label="Color de los íconos" cols={3} wide value={r.tint} onChange={k => setOs({ ti: k })} options={TINT_NAMES.map((n, k) => [k, n, (["wall", "friends", "mp3"] as const).map(a => art({ ti: k }, a, 24))])} />
      </> },
      { id: "detalles", label: "Letra y detalles", value: OWN[L].find(o => o.id === "letra")?.opts[r.own.letra ?? 0], body: <>
              {[...OWN[L]].sort((a, b) => Number(yes(a)) - Number(yes(b))).map(o => yes(o) ? (
                <Switch key={o.id} label={o.label} on={!!r.own[o.id]} set={v => setOs({ o: { ...(osLook?.o ?? {}), [o.id]: v ? 1 : 0 } })} />
              ) : (
                <React.Fragment key={o.id}>
                  <div className="pk-section">{o.label}</div>
                  <Choice value={String(r.own[o.id])} locked={!premium} onChange={v => setOs({ o: { ...(osLook?.o ?? {}), [o.id]: Number(v) } })}
                    options={o.opts.map((t, k) => [String(k), t] as [string, string])} />
                </React.Fragment>
              ))}
      </> },
      privacy,
    ]);
  }
  const pals = PAL_OPTS.map(([p, n]) => [p, n, (p === "accent" ? (["wall"] as const) : (["wall", "friends", "mp3", "board"] as const)).map(a => <i key={a} className="pz__pal" style={{ background: palColor(look, p, a) }} />)] as [Pal, string, React.ReactNode]);
  const ico = (st: IconStyle, app: (typeof SHOWN_APPS)[number], pal: Pal = look.iconPal) => <i key={app} className={`pz__dk pk-ic-${st}`} style={cVars(palColor(look, pal, app))}><b className="pk-app__icon"><Icon n={app} s={24} w={2} /></b></i>;
  return shell([
    { id: "tema", label: "Tema", value: LAYOUT_META.dock.label, body: <>
      {themePicker}
      <div className="pk-section">Estilos rápidos</div>
            <div className="pk-themes" role="radiogroup" aria-label="Temas">
              {POCKET_THEMES.map(t => (
                <ThemeCard key={t.id} id={t.id} label={t.label} active={(pocket.t ?? "myland") === t.id}
                  onPick={() => onSave(applyThemePatch(card, t.id), false)} />
              ))}
            </div>
            <p className="pk-note">Cambian fondo, colores, íconos y letra de una vez. Después ajustas lo que quieras.</p>
    </> },
    { id: "fondo", label: "Fondo", value: look.wallpaper === "card" ? "Como la card" : look.wallpaper === "own" ? "Tu fondo" : WALLPAPERS[look.wallpaper as keyof typeof WALLPAPERS]?.label, body: <>
            <div className="pk-wps" role="radiogroup" aria-label="Fondo de pantalla">
              <button type="button" role="radio" aria-checked={look.wallpaper === "card"} onClick={() => pickWallpaper("card")}><span className="pk-wps__card" />Como la card</button>
              <label className="pk-wps__up" aria-checked={look.wallpaper === "own" && !!ownBg?.image} role="radio">
                <span style={ownBg?.image ? { background: `center / cover url("${ownBg.image}")` } : undefined}>
                  {!ownBg?.image && <Icon n="plus" s={18} />}
                  <input type="file" accept="image/*" disabled={busy} onChange={e => { void ownImage(e.target.files?.[0]); e.target.value = ""; }} aria-label="Subir imagen de fondo" />
                </span>{busy ? "Subiendo…" : "Tu imagen"}
              </label>
              <label className="pk-wps__up" aria-checked={look.wallpaper === "own" && !ownBg?.image} role="radio">
                <span style={{ background: ownBg?.color ?? "#1d3b30" }}><input type="color" value={ownBg?.color ?? "#1d3b30"} onChange={e => ownColor(e.target.value)} aria-label="Color de fondo" /></span>Color
              </label>
              {Object.entries(WALLPAPERS).map(([id, w]) => (
                <button key={id} type="button" role="radio" aria-checked={look.wallpaper === id} onClick={() => pickWallpaper(id)}>
                  <span style={{ background: w.css }} />{w.label}
                </button>
              ))}
            </div>
            {upErr && <p className="pk-note" role="alert">{upErr}</p>}
            {look.wallpaper === "own"
              ? <details className="pk-fine"><summary>Ajustar tu fondo <em>colores, degradado, imagen</em></summary>
                  <div className="pk-fine__body" data-mnemo-ui=""><ProfileBackgroundMenu effective={ownFx} raw={ownFx} onChange={setOwnBg} /></div></details>
              : null}
            <div className="pk-section">Oscurecer el fondo <em>{look.dim}%</em></div>
            <input className="pk-range" type="range" min={0} max={60} step={5} value={look.dim} onChange={e => free({ dim: Number(e.target.value) || undefined })} aria-label="Oscurecer el fondo" />
            <div className="pk-section">Efecto</div>
            <Choice value={look.fx} onChange={v => {
              if (v === "card" || v === "none" || v === "own") onSaveFree({ pocket: setPocket({ fx: undefined }), commentsBox: setBox({ fxMode: v, fx: undefined }) });
              else free({ fx: v as PocketPrefs["fx"] });
            }} options={[["card", "Como la card"], ["none", "Ninguno"], ["own", "Propios"], ["glitter", "Brillitos"], ["holo", "Holo"], ["scan", "Líneas"]]} />
            {look.fx === "own" && (
              <details className="pk-fine" open><summary>Efectos propios <em>holo, glitter, strass, borde…</em></summary>
                <div className="pk-fine__body" data-mnemo-ui=""><CardEffectsSection effective={wallFx} raw={wallFx} onChange={setOwnFx} /></div></details>
            )}
    </> },
    { id: "colores", label: "Colores", value: dot(look.accent), body: <>
            <div className="pk-section">Modo</div>
            <Choice value={look.theme} onChange={v => free({ th: v as "dark" | "light" })} options={[["dark", "Oscuro"], ["light", "Claro"]]} />
            <div className="pk-section">Tu color</div>
            <Swatches label="Tu color" list={ACCENTS} cur={look.accent} custom={look.accent} onPick={c => onSaveFree({ commentsBox: setBox({ accent: c }) })} onCustom={accent => onSaveFree({ commentsBox: setBox({ accent }) })} />
            <div className="pk-section">Widgets</div>
            <Looks label="Color de los widgets" cols={4} value={look.tilePal} onChange={v => free({ tp: v })} options={pals} />
            <div className="pk-section">Letra</div>
            <Swatches label="Color de la letra" list={INKS} cur={box.color} custom={box.color ?? wallLook.color} onPick={c => onSaveFree({ commentsBox: setBox({ color: c }) })} onCustom={color => onSaveFree({ commentsBox: setBox({ color }) })}>
              <button type="button" role="radio" aria-checked={!box.color} className="pk-sw-auto" onClick={() => onSaveFree({ commentsBox: setBox({ color: undefined }) })}>Automático</button>
            </Swatches>
    </> },
    { id: "iconos", label: "Íconos", value: ICON_STYLES.find(x => x[0] === look.iconStyle)?.[1],
      live: <div className="pz__icons" style={{ ...lookVars(look), background: look.wallpaper === "card" || look.wallpaper === "own" ? undefined : wallCss(look) }} aria-hidden="true">{SHOWN_APPS.map(a => ico(look.iconStyle, a))}</div>, body: <>
            <div className="pk-section">Estilo</div>
            <Looks label="Estilo de los íconos" cols={5} value={look.iconStyle} onChange={v => free({ ic: v })} options={ICON_STYLES.map(([id, n]) => [id, n, ico(id, "wall")])} />
            <div className="pk-section">Color</div>
            <Looks label="Color de los íconos" cols={4} value={look.iconPal} onChange={v => free({ ip: v })} options={pals} />
    </> },
    { id: "detalles", label: "Letra y detalles", value: CANVAS_FONTS.find(x => x.key === (box.font ?? wallLook.font))?.label ?? box.font ?? wallLook.font, body: <>
            <div className="pk-section">Letra</div>
            <div className="pk-fine__body pk-fine__body--flat" data-mnemo-ui="">
              <FontField label="Letra del celular" value={box.font ?? wallLook.font} fonts={CANVAS_FONTS} sample={`@${card.handle || "tu"}`}
                modified={!!box.font} onReset={() => onSaveFree({ commentsBox: setBox({ font: undefined }) })} onChange={v => onSaveFree({ commentsBox: setBox({ font: v }) })} />
            </div>
            <div className="pk-section">Estilo de los widgets</div>
            <Looks label="Estilo de los widgets" cols={4} value={look.tileStyle} onChange={v => free({ tile: v })} options={TILE_STYLES.map(([id, n]) => [id, n, <i key={id} className={`pz__tile pk-ts-${id}`}><b className="pk-tile" style={cVars(palColor(look, look.tilePal, "wall"))} /></i>])} />
            <div className="pk-section">Esquinas</div>
            <input className="pk-range" type="range" min={COMMENTS_RADIUS.min} max={COMMENTS_RADIUS.max} step={1} value={Math.min(COMMENTS_RADIUS.max, look.radius)} onChange={e => onSaveFree({ commentsBox: setBox({ radius: Number(e.target.value) }) })} aria-label="Redondez de las esquinas" />
            <Switch label="Animaciones" sub="Los widgets se mueven y muestran lo nuevo" on={look.live} set={v => free({ live: v })} />
    </> },
    privacy,
  ]);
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

/** A theme's Sí / No option is a switch. */
const yes = (o: { opts: string[] }) => o.opts.length === 2 && o.opts[0] === "No";
const hasPrevSafe = (p: PocketPrefs) => !!p.prev;

/** What visits can do: the same for every theme. Which apps they see = the widgets left on the Inicio (Editar › Widgets). */
function PrivacyTab({ box, wall, res, notes, onSaveFree, setBox }: {
  box: CommentsBoxStyle; wall: ReturnType<typeof useWallSettings>; res: ReturnType<typeof useResourceSettings>; notes: ReturnType<typeof usePocketNotes>;
  onSaveFree: (patch: PocketPatch) => void; setBox: (patch: Partial<CommentsBoxStyle>) => CommentsBoxStyle | undefined;
}) {
  const b = notes.board;
  const [err, setErr] = useState(false);
  const mode = async (m: NoteMode) => {
    if (!b) return;
    setErr(false); notes.setBoard({ ...b, mode: m });
    if (!(await setNoteMode(m))) { notes.setBoard(b); setErr(true); return; }
    noteBoardChanged();
  };
  return (
    <>
      <div className="pk-section">Quién escribe en tu muro</div>
      <Choice value={wall.off ? "me" : "all"} onChange={v => wall.setOff(v === "me")} options={[["all", "Todos"], ["me", "Solo yo"]]} />
      {!!b?.shown && !b.locked && <>
        <div className="pk-section">Quién te deja notitas</div>
        <Choice value={b.mode} onChange={v => { void mode(v as NoteMode); }} options={[["open", "Todos"], ["approve", "Las reviso antes"], ["off", "Nadie"]]} />
        {err && <p className="pk-note" role="alert">No se pudo guardar. Prueba de nuevo.</p>}
      </>}
      <div className="pk-section">Tus visitas</div>
      <Switch label="Pueden dar vuelta tu card" sub="Apagado, nadie entra a tu pocket" on={!box.hidden} set={v => onSaveFree({ commentsBox: setBox({ hidden: v ? undefined : true }) })} />
      <Switch label="Pueden descargar tus imágenes" on={!res.locked} disabled={!res.loaded} set={v => res.set({ locked: !v })} />
      {/* Only for who hid them before (2026-12-24): there is nothing else left to show or hide. */}
      {res.loaded && res.hidden && <Switch label="Pueden ver tus Fragmentos" on={false} set={() => res.set({ hidden: false })} />}
      <p className="pk-note">Para que no vean una app, quítala en Editar › Widgets.</p>
    </>
  );
}
