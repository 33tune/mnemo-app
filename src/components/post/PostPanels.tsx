"use client";
/**
 * Lo que se le puede poner a un post (2026-12-28), one panel per icon of the writer (QuickPost.tsx): Estilos · Color ·
 * Letra · Efecto · Extras. Everything is in view, in a grid that scrolls down: nothing to drag sideways.
 * Anybody can put anything Pro on and see it; using it is what opens the paywall (usePostWriter › `offer`).
 */
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArtBox } from "@/components/pro/ArtBox";
import Blinkie, { BLINKIE_TEMPLATES } from "@/components/pro/Blinkie";
import BlinkieMaker, { fromTemplate } from "@/components/pro/BlinkieMaker";
import { BOX_TEMPLATES } from "@/components/pro/Look";
import { PieceSample } from "@/components/pro/PieceSample";
import { FX_LABEL, FX_LABEL_EN, PostText } from "@/components/wall/PostText";
import { ART_BOXES, artLook } from "@/lib/artBoxes";
import { GOTHIC_FONTS, ensureFont, isGothic } from "@/lib/gothicFonts";
import { useLang } from "@/lib/i18n/useLang";
import { PETS } from "@/lib/pets";
import { postFontFace } from "@/lib/postFonts";
import { wornKey } from "@/lib/postWorn";
import { postPetsOf, saveMyProPrefs, MAX_BLINKIES, MAX_DECO, MAX_POST_PETS, type Blinkie as BlinkieT, type BoxDesign, type PostDeco } from "@/lib/pro";
import { FREE_BGS, FREE_COLORS, POST_SIZES, contrast, postFontFamily, type PostFx } from "@/lib/wall";
import { BoxFields } from "./BoxFields";
import { unboxed, type PostWriter } from "./usePostWriter";

export type PanelId = "styles" | "color" | "font" | "fx" | "more";
export const Ico = ({ d, s = 21 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const PLUS = "M12 5v14M5 12h14", CROSS = "M6 6l12 12M18 6 6 18", PEN = "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", NONE = "M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z";
const FX: PostFx[] = ["glow", "shimmer", "rainbow", "bounce", "wave", "shake"];
const SIZE_LABEL = { 12: "Chica", 15: "Normal", 18: "Grande" } as const;
const PET_MODES = [["roam", "Pasea"], ["sit", "Sentada"], ["sleep", "Dormida"]] as const;
const CLASSIC = BOX_TEMPLATES.map(({ name, ...b }, i) => ({ name, box: { ...b, id: `t${i}` } as BoxDesign }));
const LETTERS: [string, string][] = [
  ["DM Sans", "Simple"], ["Playfair Display", "Elegante"], ["Quicksand", "Suave"], ["Poppins", "Redonda"], ["Bebas Neue", "Cartel"], ["Impact", "Fuerte"], ["Dancing Script", "A mano"], ["Great Vibes", "Carta"],
  ["Pacifico", "Dulce"], ["Comic Sans MS", "Cómic"], ["Space Mono", "Código"], ["Courier New", "Máquina"], ["UnifrakturCook", "Gótica"], ["Georgia", "Georgia"], ["Times New Roman", "Times"], ["Arial", "Arial"], ["Verdana", "Verdana"], ["Trebuchet MS", "Trebuchet"],
];
/** The letters of this account. The other gothic ones come with Pro; the one that is on is always there, even an old one. */
function lettersFor(pro: boolean, value: string): [string, string][] {
  const list = [...LETTERS, ...(pro ? GOTHIC_FONTS.filter(f => f.key !== "UnifrakturCook").map(f => [f.key, f.label] as [string, string]) : [])];
  return list.some(([k]) => k === value) ? list : [[value, GOTHIC_FONTS.find(f => f.key === value)?.label ?? value], ...list];
}

/** A theme that never comes into view neither draws nor downloads its pictures. */
function Near({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false), ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "160px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} aria-hidden className="npw__pic">{on && <span className="npw__mini">{children}</span>}</span>;
}
const Tile = ({ name, on, go, del, children }: { name: string; on: boolean; go: () => void; del?: () => void; children: ReactNode }) => (
  <div className="npw__cell">
    <button type="button" className="npw__card" aria-label={name} aria-pressed={on} onClick={go}>{children}</button>
    {del && <button type="button" className="npw__del" aria-label={`Borrar ${name}`} title="Borrar" onClick={del}><Ico s={13} d={CROSS} /></button>}
  </div>
);
const Any = ({ label, value, on, set }: { label: string; value: string; on: boolean; set: (c: string) => void }) => (
  <label className="npw__sw npw__sw--any" title="Otro color" data-on={on || undefined}><input type="color" value={value} aria-label={label} onChange={e => set(e.target.value)} /></label>
);
/** What is behind the words, as one color. */
export const behindOf = (w: PostWriter) => (w.def ? w.def.variants[w.av]?.a ?? w.def.a : w.look.frame ? w.look.frame.bg.a : w.now.bg.toLowerCase());
/** Letters that can be read there (a theme has more than one color behind: less is asked of it). */
export const inksFor = (w: PostWriter) => { const b = behindOf(w); return FREE_COLORS.filter(c => contrast(c, b) >= (w.def ? 2 : 3)); };
export const wordOf = (text: string) => (text.trim().split(/\s+/)[0] ?? "").slice(0, 7) || "Hola";

/** Mine on top (up to three), and every other one under them. */
function Styles({ w }: { w: PostWriter }) {
  const { look, style, art, av, def, isPro } = w, word = wordOf(w.text), handle = w.me?.handle ?? "tu", on = wornKey({ look, style });
  // Each theme is drawn in its own letter: the gothic one is a separate small sheet.
  useEffect(() => { ART_BOXES.forEach(b => ensureFont(b.font)); }, []);
  const room = w.saved.length < w.savedMax;
  const keepable = room && !w.busy && !w.locked && !w.styleLocked && on !== wornKey({ look: {}, style: {} }) && !w.saved.some(s => wornKey(s) === on);
  const all = useMemo(() => <>
    {ART_BOXES.map(b => <Tile key={b.id} name={b.name} on={art === b.id} go={() => w.pick(b.id)}>
      <Near><ArtBox id={b.id} variant={art === b.id ? av : 0} live={art === b.id}><span style={{ display: "block", minHeight: 62, fontFamily: postFontFamily(b.font), fontWeight: postFontFace(b.font).w, fontSize: 25 * postFontFace(b.font).k, lineHeight: 1.1 }}>{word}</span></ArtBox></Near>
    </Tile>)}
    {CLASSIC.map(({ name, box }) => <Tile key={box.id} name={name} on={look.frame?.id === box.id} go={() => w.wear(box)}><Near><PieceSample look={{ frame: box }} handle={handle} text={word} /></Near></Tile>)}
  </>, [art, av, look.frame?.id, word, handle, w.pro]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    {def && def.variants.length > 1 && (
      <div className="npw__vars" role="radiogroup" aria-label="Tono">
        {def.variants.map((v, i) => <button key={v.name} type="button" role="radio" aria-label={v.name} aria-checked={av === i} className="npw__var" onClick={() => w.change({ ...look, frame: artLook(def.id, i).frame })}><i style={{ background: v.dot }} /></button>)}
      </div>
    )}
    {w.saved.length > 0 ? <>
      <h3 className="npw__h">Guardados <small>{w.saved.length}/{w.savedMax}</small></h3>
      <div className="npw__grid" role="group" aria-label="Guardados">
        {w.saved.map((s, i) => <Tile key={s.id} name={`Guardado ${i + 1}`} on={wornKey(s) === on} go={() => w.wearAll(s, s.id)} del={() => w.forget(s.id)}><Near><PieceSample look={s.look} style={s.style} text={word} handle={handle} /></Near></Tile>)}
        {room && <button type="button" className="npw__card" disabled={!keepable} onClick={() => void w.save()}><span className="npw__pic npw__pic--slot"><Ico d={PLUS} />{keepable ? "Guardar este" : "Lugar libre"}</span></button>}
      </div>
    </> : keepable && <button type="button" className="npw__keep" onClick={() => void w.save()}><Ico s={18} d={PLUS} />Guardar este estilo <small>{`hasta ${w.savedMax}`}</small></button>}
    <h3 className="npw__h">Más estilos {!isPro && w.pro === null && <small>Pro · pruébalos</small>}
      <button type="button" className="npw__dice" onClick={() => { const l = ART_BOXES.filter(b => b.id !== art), b = l[Math.floor(Math.random() * l.length)]; w.pick(b.id, Math.floor(Math.random() * b.variants.length)); }}><Ico s={16} d="M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" />Al azar</button>
    </h3>
    <div className="npw__grid" role="group" aria-label="Más estilos">
      <Tile name="Sin estilo" on={!look.frame && !look.theme && !look.card} go={w.bare}><span aria-hidden className="npw__pic npw__pic--none"><Ico d={NONE} />Sin estilo</span></Tile>
      {all}
    </div>
  </>;
}

function Colors({ w, oneWord }: { w: PostWriter; oneWord?: () => void }) {
  const { look, style, styleLocked, dress, boxColor } = w, bg = w.now.bg.toLowerCase(), color = w.now.color.toLowerCase(), behind = behindOf(w);
  const [finer, setFiner] = useState(!!look.box);
  return <>
    <h3 className="npw__h">Caja</h3>
    <div className="npw__swg" role="group" aria-label="Color de la caja">
      {FREE_BGS.map(c => <button key={c} type="button" className="npw__sw" aria-label={c} aria-pressed={!look.frame && !look.box?.bg && bg === c} style={{ background: c }} onClick={() => boxColor(c)} />)}
      {!styleLocked && <Any label="Color de la caja: otro" value={bg} on={!look.frame && !look.box?.bg && !!style.bg && !FREE_BGS.includes(bg)} set={boxColor} />}
    </div>
    <h3 className="npw__h">Texto</h3>
    <div className="npw__swg" role="group" aria-label="Color del texto">
      {inksFor(w).map(c => <button key={c} type="button" className="npw__sw npw__sw--a" aria-label={c} aria-pressed={!!style.color && color === c} style={{ color: c, background: behind }} onClick={() => dress({ ...style, color: c })}>A</button>)}
      {!styleLocked && <Any label="Color del texto: otro" value={color} on={!!style.color && !FREE_COLORS.includes(color)} set={c => dress({ ...style, color: c })} />}
    </div>
    {oneWord && <button type="button" className="npw__more" disabled={!w.text.trim()} onClick={oneWord}>Pintar o agrandar una palabra</button>}
    <button type="button" className="npw__more" aria-expanded={finer} onClick={() => setFiner(!finer)}>Degradé, borde y esquinas {!w.isPro && <small>Pro</small>}<Ico s={16} d={finer ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></button>
    {finer && <BoxFields box={look.frame ? undefined : look.box} set={b => { w.before.current = null; w.change({ ...unboxed(look), box: b }); }} />}
  </>;
}

function Letters({ w }: { w: PostWriter }) {
  const { style, dress } = w, font = style.font ?? "DM Sans", list = lettersFor(w.isPro, font);
  useEffect(() => { list.forEach(([k]) => { if (isGothic(k)) ensureFont(k); }); }, [w.isPro]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="npw__sizes" role="group" aria-label="Tamaño">{POST_SIZES.map((s, i) => <button key={s} type="button" aria-pressed={(style.size ?? 15) === s} onClick={() => dress({ ...style, size: s === 15 ? undefined : s })}><b aria-hidden style={{ fontSize: 13 + i * 4 }}>A</b>{SIZE_LABEL[s]}</button>)}</div>
    <div className="npw__grid npw__grid--word" role="group" aria-label="Letra">
      {list.map(([k, name]) => <button key={k} type="button" className="npw__pill" aria-pressed={k === font} onClick={() => dress({ ...style, font: k === "DM Sans" ? undefined : k })}
        style={{ fontFamily: postFontFamily(k), fontWeight: postFontFace(k).w, fontSize: 16 * Math.min(1.25, postFontFace(k).k) }}>{name}</button>)}
    </div>
  </>;
}

/** Each name does what it says. */
function Effects({ w }: { w: PostWriter }) {
  const { style } = w, names = useLang() === "en" ? FX_LABEL_EN : FX_LABEL;
  return (
    <div className="npw__grid npw__grid--word npw__grid--fx" role="group" aria-label="Efecto del texto">
      <button type="button" className="npw__pill" aria-pressed={!style.fx} onClick={() => w.setStyle({ ...style, fx: undefined })}>Quieto</button>
      {FX.map(f => <button key={f} type="button" className="npw__pill" aria-pressed={style.fx === f} aria-label={names[f]} onClick={() => w.dress({ ...style, fx: f })}><span aria-hidden data-no-i18n=""><PostText plain text={names[f]} fx={f} color="#f5f5f7" /></span></button>)}
    </div>
  );
}

function Extras({ w }: { w: PostWriter }) {
  const { look, change, pro } = w, pets = postPetsOf(look), deco = look.deco?.items ?? [], mine = pro?.prefs.blinkies ?? [];
  const [making, setMaking] = useState<{ blinkie: BlinkieT; mine: boolean } | null>(null);
  const put = (list: BlinkieT[], x: BlinkieT, max: number) => (list.some(y => y.id === x.id) ? list.map(y => (y.id === x.id ? x : y)) : [x, ...list].slice(0, max));
  // Kept with Pro; without it they are only tried on.
  const keep = (blinkies: BlinkieT[]) => { if (pro) saveMyProPrefs({ ...pro.prefs, blinkies }).then(ok => { if (!ok) w.setErr("No se pudo guardar. Prueba de nuevo."); }); };
  const setItems = (items: BlinkieT[]) => change({ ...look, deco: items.length ? { size: 1, place: "below", ...look.deco, items } : undefined });
  const setDeco = (d: Partial<PostDeco>) => change({ ...look, deco: look.deco && { ...look.deco, ...d } });
  const togglePet = (kind: string) => {
    const next = pets.some(x => x.kind === kind) ? pets.filter(x => x.kind !== kind) : pets.length < MAX_POST_PETS ? [...pets, { kind, mode: "roam" as const }] : pets;
    change({ ...look, pet: undefined, pets: next.length ? next : undefined });
  };
  const list: BlinkieT[] = [...deco.filter(b => !mine.some(x => x.id === b.id) && !/^t\d+$/.test(b.id)), ...mine, ...BLINKIE_TEMPLATES.map((t, i) => ({ ...t, id: `t${i}` }))];
  return <>
    <h3 className="npw__h">Mascotas <small>{`hasta ${MAX_POST_PETS}`}</small></h3>
    <div className="npw__grid npw__grid--pet" role="group" aria-label="Mascotas">
      {PETS.map(p => <Tile key={p.id} name={p.label} on={pets.some(x => x.kind === p.id)} go={() => togglePet(p.id)}><span aria-hidden className="npw__pic npw__pic--pet"><i style={{ backgroundImage: `url(${p.sheet})` }} /></span></Tile>)}
    </div>
    {pets.length > 0 && <div className="npw__chips" role="group" aria-label="Qué hacen">{PET_MODES.map(([m, l]) => <button key={m} type="button" className="npw__chip" aria-pressed={pets.every(x => (x.mode ?? "roam") === m)} onClick={() => change({ ...look, pet: undefined, pets: pets.map(x => ({ ...x, mode: m })) })}>{l}</button>)}</div>}
    <h3 className="npw__h">Blinkies <small>{deco.length}/{MAX_DECO}</small></h3>
    {look.deco && <div className="npw__chips" role="group" aria-label="Lugar y tamaño">
      {(["above", "below"] as const).map(p => <button key={p} type="button" className="npw__chip" aria-pressed={(look.deco!.place ?? "below") === p} onClick={() => setDeco({ place: p })}>{p === "above" ? "Arriba" : "Abajo"}</button>)}
      {deco.length === 1 && ([1, 2, 3] as const).map(s => <button key={s} type="button" className="npw__chip" aria-pressed={(look.deco!.size ?? 1) === s} onClick={() => setDeco({ size: s })}>{["Normal", "Grande", "Enorme"][s - 1]}</button>)}
    </div>}
    <div className="npw__blks" role="group" aria-label="Blinkies">
      <button type="button" className="npw__chip" onClick={() => setMaking({ blinkie: fromTemplate(BLINKIE_TEMPLATES[0]), mine: false })}><Ico s={15} d={PLUS} />Crear blinkie</button>
      {deco.filter(b => !/^t\d+$/.test(b.id)).map(b => <button key={`e${b.id}`} type="button" className="npw__chip" onClick={() => setMaking({ blinkie: b, mine: true })}><Ico s={15} d={PEN} />Editar «{b.text.slice(0, 14)}»</button>)}
      {list.map(b => <button key={b.id} type="button" className="npw__blk" aria-pressed={deco.some(x => x.id === b.id)} aria-label={b.text}
        onClick={() => setItems(deco.some(x => x.id === b.id) ? deco.filter(x => x.id !== b.id) : deco.length < MAX_DECO ? [...deco, b] : deco)}><Blinkie b={b} scale={b.kind === "banner" ? 0.55 : 1} /></button>)}
    </div>
    {making && createPortal(
      <div className="npw-root" data-mnemo-ui="" data-export-skip="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => { e.stopPropagation(); if (e.key === "Escape") setMaking(null); }}>
        <div className="npw-scrim" onClick={e => { if (e.target === e.currentTarget) setMaking(null); }}>
          <section className="npw__make" role="dialog" aria-modal="true" aria-label="Tu blinkie">
            <BlinkieMaker start={making.blinkie} onCancel={() => setMaking(null)}
              onSave={b => { setItems(deco.some(x => x.id === b.id) || deco.length < MAX_DECO ? put(deco, b, MAX_DECO) : deco); keep(put(mine, b, MAX_BLINKIES)); setMaking(null); }}
              onDelete={making.mine ? () => { setItems(deco.filter(b => b.id !== making.blinkie.id)); keep(mine.filter(b => b.id !== making.blinkie.id)); setMaking(null); } : undefined} />
          </section>
        </div>
      </div>, document.body)}
  </>;
}

export function PostPanel({ id, w, oneWord }: { id: PanelId; w: PostWriter; /** Marking a word: the writer selects it. */ oneWord?: () => void }) {
  return id === "styles" ? <Styles w={w} /> : id === "color" ? <Colors w={w} oneWord={oneWord} /> : id === "font" ? <Letters w={w} /> : id === "fx" ? <Effects w={w} /> : <Extras w={w} />;
}
