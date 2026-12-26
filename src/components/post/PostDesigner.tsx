"use client";
/**
 * «Diseñar post» (2026-12-09): una sola pantalla para todo el diseño de un post, con el look de MyLand OS.
 *  - Compu: ventana con el post en vivo fijo a la izquierda (+ «Tu texto», «Guardar diseño», «Usar en mi post») y, a
 *    la derecha, pestañas de carpeta (Texto · Globo · Animación · Caja · Blinkies · Mascota) que llevan a cada
 *    sección de UNA página que se desplaza.
 *  - Celular: pantalla completa: ✕ · Diseñar post · Usar; el post fijo arriba; pestañas; secciones; «Guardar diseño».
 *  - Gratis: letra, color, tamaño, color del globo y animación (Pro para las cuentas gratis nuevas). Lo Pro se puede
 *    probar; al usarlo o guardarlo sale «Tu diseño usa cosas Pro» (el borrador queda y se aplica solo si paga).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { openPaywall } from "@/components/pro/Paywall";
import { useMyPro, useMyPremium, myPremiumNow, postDesignLockedForMe, saveMyProPrefs, effectsLockedForMe, lookIsEmpty, newId, MAX_PRESETS, MAX_DECO, MAX_BOXES, MAX_BLINKIES,
  type PostLook, type PostDeco, type PostBox as Box, type Blinkie as BlinkieT, type BoxDesign } from "@/lib/pro";
import { postPetsOf, MAX_POST_PETS } from "@/lib/proCore";
import { FREE_BGS, FREE_COLORS, FREE_COLORS_ON, freeStyleOf, styleNeedsPremium, withBoxColor, POST_COLORS, POST_BGS, POST_SIZES, POST_FX, cleanPostStyle, resolvePostStyle, postFontFamily, sameStyle, type PostStyle, type PostFx, type WallPost } from "@/lib/wall";
import { unknownAuthor } from "@/lib/wallAuthors";
import { PostTile } from "./PostTile";
import { useMe, usePostStyle, useFreeDesigns } from "@/hooks/useWall";
import { CANVAS_FONTS } from "@/lib/fontList";
import { ensureFont, GOTHIC_FONTS } from "@/lib/gothicFonts";
import { PETS } from "@/lib/pets";
import { proPartsOf, PRO_PART_LABEL, fxIsPro, addFreeDesign, DESIGN_DRAFT_KEY, readDraft, type ProPart } from "@/lib/postDesign";
import { LookFrame, DecoRow, lookInk, BOX_TEMPLATES } from "@/components/pro/Look";
import { PostBox } from "@/components/pro/ProBits";
import Blinkie, { BLINKIE_TEMPLATES } from "@/components/pro/Blinkie";
import BlinkieMaker, { fromTemplate } from "@/components/pro/BlinkieMaker";
import BoxMaker, { BoxSample, boxFromTemplate } from "@/components/pro/BoxMaker";
import { PostText, FX_LABEL, useCss as usePostCss } from "@/components/wall/PostText";
import { priceLabel } from "@/lib/paddle";
import { Icon } from "@/ui/icons";
import { useEscLayer } from "@/ui/os/osLayers";
import { originalSrc } from "@/lib/thumbImages";

/** Con qué arranca la pantalla. `presetId` = el diseño Pro guardado que se está mirando (si no se cambia, sigue puesto). */
export type DesignerSeed = { look: PostLook; style: PostStyle; presetId?: string };

export type DesignerSection = "texto" | "globo" | "anim" | "caja" | "blinkies" | "mascota";
type Sec = DesignerSection;
const SECS: { id: Sec; label: string; pro: boolean | "fx" }[] = [
  { id: "globo", label: "Colores", pro: false }, { id: "caja", label: "Caja", pro: true }, { id: "texto", label: "Letra", pro: false },
  { id: "anim", label: "Animación", pro: "fx" }, { id: "blinkies", label: "Blinkies", pro: true }, { id: "mascota", label: "Mascota", pro: true },
];

const BG_SWATCHES = ["#16141c", "#000000", "#ffffff", "#2a0a3a", "#3a0a1a", "#0a2a3a", "#13300f", "#ffe1ee"];
const GRADIENTS: [string, string][] = [["#1b0b18", "#5a1550"], ["#0b1830", "#3a2a7a"], ["#1a1a1a", "#4a4a4a"], ["#ff5fd2", "#8a7bff"], ["#0f2a12", "#2f6b3a"], ["#3a1500", "#a8461a"]];
const FRAME_COLORS = ["#ff5fd2", "#c6f432", "#5fe1ff", "#ffffff", "#ffd24a", "#ff453a", "#8a7bff", "#000000"];
const FRAMES: { id: NonNullable<Box["frame"]>; label: string }[] = [
  { id: "none", label: "Ninguno" }, { id: "thin", label: "Fino" }, { id: "neon", label: "Neón" },
  { id: "glow", label: "Brillo" }, { id: "spin", label: "Degradé que gira" }, { id: "dashed", label: "Punteado" },
];
const BOX_FX: { id: "breathe" | "holo" | "shine"; label: string }[] = [{ id: "breathe", label: "Respirar" }, { id: "holo", label: "Holo suave" }, { id: "shine", label: "Destello" }];

const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };
function dropEmpty(l: PostLook): PostLook {
  const out = { ...l } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as PostLook;
}

export function usePhoneLayout(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

/** Quien probó cosas Pro y después pagó: su borrador se pone solo (una vez). */
export function useApplyDesignDraft() {
  const pro = useMyPro();
  const ps = usePostStyle();
  const isPro = !!pro;
  const premium = !!useMyPremium();
  useEffect(() => {
    if (!pro && !premium) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(DESIGN_DRAFT_KEY); } catch { return; }
    const d = readDraft(raw);
    if (!raw) return;
    if (!pro) {
      // Premium without Pro: the style is theirs now; the Pro parts (caja, blinkies, mascota) keep waiting in the draft.
      if (d && postDesignLockedForMe() === false) ps.setStyle(d.style);
      try {
        if (!d || lookIsEmpty(d.look)) localStorage.removeItem(DESIGN_DRAFT_KEY);
        else localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ ...d, style: {} }));
      } catch { /* sin almacenamiento */ }
      return;
    }
    try { localStorage.removeItem(DESIGN_DRAFT_KEY); } catch { /* sin almacenamiento */ }
    if (!d) return;
    ps.setStyle(d.style);
    saveMyProPrefs({ ...pro.prefs, plain: undefined, active: undefined, look: strip(d.look) }).then(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro, premium]);
}

export default function PostDesigner({ seed, text, onText, onClose, onUse, start }: {
  seed: DesignerSeed;
  /** El texto del post (se ve en la vista previa y se edita en «Tu texto», en la compu). */
  text: string;
  onText?: (t: string) => void;
  onClose: () => void;
  /** Opened from Publicar: the design goes back there (what is Pro can be tried; the writer says it when publishing). */
  onUse?: (look: PostLook, presetId?: string) => void;
  /** The part it opens on. */
  start?: DesignerSection;
}) {
  usePostCss();
  const phone = usePhoneLayout();
  const pro = useMyPro();
  const isPro = !!pro;
  const prefs = pro?.prefs;
  const me = useMe();
  const handle = me?.handle ?? "tu";
  const ps = usePostStyle();
  const fd = useFreeDesigns();
  const fxLocked = effectsLockedForMe();
  // myLand Premium (2026-12-10): in a free account of the Premium era the whole style (letra, colores, globo, tamaño,
  // animación) is Premium: it can be tried here; using or saving it opens the Premium paywall.
  useMyPremium();
  const styleLocked = !isPro && postDesignLockedForMe();
  const [look, setLookState] = useState<PostLook>(() => dropEmpty(strip(seed.look)));
  const [style, setStyleState] = useState<PostStyle>(() => cleanPostStyle(seed.style));
  const [sec, setSec] = useState<Sec>("globo");
  const [naming, setNaming] = useState<string | null>(null);
  const [pay, setPay] = useState<null | { action: "use" | "save"; name?: string }>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [boxing, setBoxing] = useState<{ b: BoxDesign; existing: boolean } | null>(null);
  const [making, setMaking] = useState<{ b: BlinkieT; existing: boolean } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const refs = useRef<Partial<Record<Sec, HTMLElement | null>>>({});
  const jumping = useRef(0);

  const setLook = (patch: Partial<PostLook>) => setLookState(l => dropEmpty({ ...l, ...patch }));
  const set = (patch: PostStyle) => {
    if (styleLocked && styleNeedsPremium(patch)) { openPaywall("postDesign"); return; }
    setStyleState(s => cleanPostStyle({ ...s, ...patch }));
  };
  const st = resolvePostStyle(style);
  const box: Box = look.box ?? {};
  const deco: PostDeco = look.deco ?? { items: [], size: 1, place: "below" };
  const setDeco = (d: Partial<PostDeco>) => { const next = { ...deco, ...d }; setLook({ deco: next.items.length ? next : undefined }); };
  const parts: string[] = [...proPartsOf(look).map((p: ProPart) => PRO_PART_LABEL[p]), ...(fxIsPro(style, fxLocked) ? ["Animación"] : [])];
  const needsPro = !isPro && parts.length > 0;
  const needsPremium = styleLocked && styleNeedsPremium(style);
  const keepDraft = () => { try { localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ look, style, at: Date.now() })); } catch { /* sin almacenamiento */ } };

  const esc = () => {
    if (pay) setPay(null);
    else if (boxing) setBoxing(null);
    else if (making) setMaking(null);
    else if (naming !== null) setNaming(null);
    else onClose();
    return true;
  };
  useEscLayer(true, esc);
  useEffect(() => { if (msg) { const t = window.setTimeout(() => setMsg(null), 3200); return () => window.clearTimeout(t); } }, [msg]);

  // ── Aplicar / guardar ──
  const unchanged = JSON.stringify(look) === JSON.stringify(dropEmpty(strip(seed.look))) && sameStyle(style, cleanPostStyle(seed.style));
  const commit = async (lk: PostLook, sty: PostStyle) => {
    ps.setStyle(sty);
    const kept = unchanged && seed.presetId ? seed.presetId : undefined;
    if (onUse) { onUse(lk, kept); return; }
    if (pro) {
      await saveMyProPrefs({ ...pro.prefs, plain: lookIsEmpty(lk) ? true : undefined, active: kept, look: lk });
    }
  };
  const use = async () => {
    if (needsPro && !onUse) { setPay({ action: "use" }); return; }
    if (needsPremium) { keepDraft(); openPaywall("postDesign"); return; }
    setBusy(true);
    await commit(look, style);
    setBusy(false);
    onClose();
  };
  const freeOnlyStyle = () => (styleLocked ? (FREE_COLORS_ON ? freeStyleOf(style) : {}) : fxLocked && !isPro ? cleanPostStyle({ ...style, fx: undefined }) : style);
  const saveFree = async (name: string, sty: PostStyle) => {
    const next = addFreeDesign(fd.designs, { id: newId(), name, style: sty });
    if (!next) { setMsg("Ya tienes 2 diseños guardados. Borra uno en «Ver todos» para guardar otro."); return false; }
    if (!Object.keys(cleanPostStyle(sty)).length) { setMsg("Cambia la letra o los colores para guardar un diseño."); return false; }
    setBusy(true);
    const ok = await fd.save(next);
    setBusy(false);
    if (!ok) { setMsg("No se pudo guardar. Prueba de nuevo."); return false; }
    ps.setStyle(sty);
    return true;
  };
  const save = async (rawName: string) => {
    const count = isPro ? prefs?.presets?.length ?? 0 : fd.designs.length;
    const name = rawName.replace(/[<>]/g, "").trim().slice(0, 24) || `Diseño ${count + 1}`;
    if (needsPro) { setPay({ action: "save", name }); return; }
    if (needsPremium) { keepDraft(); openPaywall("postDesign"); return; }
    if (pro) {
      const presets = pro.prefs.presets ?? [];
      if (presets.length >= MAX_PRESETS) { setMsg(`Ya tienes ${MAX_PRESETS} diseños. Borra uno en «Ver todos» para guardar otro.`); return; }
      const id = newId();
      setBusy(true);
      const ok = await saveMyProPrefs({ ...pro.prefs, plain: lookIsEmpty(look) ? true : undefined, active: id, look,
        presets: [{ id, name, look: { ...look, style: cleanPostStyle(style) } }, ...presets] });
      setBusy(false);
      if (!ok) { setMsg("No se pudo guardar. Prueba de nuevo."); return; }
      ps.setStyle(style);
      onUse?.(look, id);
      onClose();
      return;
    }
    if (await saveFree(name, style)) { onUse?.({}); onClose(); }
  };
  const goPro = () => {
    try { localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ look, style, at: Date.now() })); } catch { /* sin almacenamiento */ }
    window.location.href = myPremiumNow() ? "/pro?from=postDesignPro&plan=pro" : "/pro?from=postDesignPro";
  };
  const useFree = async () => {
    const sty = freeOnlyStyle();
    try { localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ look, style, at: Date.now() })); } catch { /* sin almacenamiento */ }
    if (pay?.action === "save") {
      if (await saveFree(pay.name ?? `Diseño ${fd.designs.length + 1}`, sty)) onClose();
      setPay(null);
      return;
    }
    ps.setStyle(sty);
    onUse?.({});
    onClose();
  };

  // ── Bibliotecas Pro (cajas y blinkies guardados) ──
  const boxes = prefs?.boxes ?? [];
  const library = prefs?.blinkies ?? [];
  const saveBox = (b: BoxDesign) => {
    setLook({ frame: b, theme: undefined, card: undefined });
    if (pro) {
      const lib = boxes.some(x => x.id === b.id) ? boxes.map(x => (x.id === b.id ? b : x)) : [b, ...boxes].slice(0, MAX_BOXES);
      saveMyProPrefs({ ...pro.prefs, boxes: lib }).then(() => undefined);
    }
    setBoxing(null);
  };
  const deleteBox = (id: string) => {
    if (pro) saveMyProPrefs({ ...pro.prefs, boxes: boxes.filter(x => x.id !== id) }).then(() => undefined);
    if (look.frame?.id === id) setLook({ frame: undefined });
    setBoxing(null);
  };
  const inPost = (b: BlinkieT) => deco.items.some(x => x.id === b.id);
  const saveBlinkie = (b: BlinkieT) => {
    const items = inPost(b) ? deco.items.map(x => (x.id === b.id ? b : x)) : deco.items.length < MAX_DECO ? [...deco.items, b] : deco.items;
    setDeco({ items });
    if (pro) {
      const lib = library.some(x => x.id === b.id) ? library.map(x => (x.id === b.id ? b : x)) : [b, ...library].slice(0, MAX_BLINKIES);
      saveMyProPrefs({ ...pro.prefs, blinkies: lib }).then(() => undefined);
    }
    setMaking(null);
  };
  const deleteBlinkie = (id: string) => {
    if (pro) saveMyProPrefs({ ...pro.prefs, blinkies: library.filter(x => x.id !== id) }).then(() => undefined);
    setDeco({ items: deco.items.filter(x => x.id !== id) });
    setMaking(null);
  };

  // ── Pestañas que llevan a cada sección + cuál se ve ──
  const jump = (s: Sec) => {
    setSec(s);
    const el = refs.current[s];
    const sc = body.current;
    if (!el || !sc) return;
    jumping.current = Date.now();
    sc.scrollTo({ top: el.offsetTop - 6, behavior: "smooth" });
  };
  useEffect(() => { if (start && start !== SECS[0].id) { const el = refs.current[start], sc = body.current; if (el && sc) { jumping.current = Date.now(); sc.scrollTop = el.offsetTop - 6; setSec(start); } } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = () => {
    if (Date.now() - jumping.current < 700) return;
    const sc = body.current;
    if (!sc) return;
    let cur: Sec = SECS[0].id;
    for (const s of SECS) { const el = refs.current[s.id]; if (el && el.offsetTop - sc.scrollTop < 80) cur = s.id; }
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) cur = SECS[SECS.length - 1].id;
    setSec(cur);
  };
  const locked = (p: boolean | "fx") => !isPro && (p === true || (p === "fx" && fxLocked));

  // ── Partes ──
  const sample: WallPost = {
    id: "muestra", wallOwner: "", parentId: null, body: text.trim() || "Así se ve tu próximo post", createdAt: "", likes: 0, liked: false, replies: 0,
    style: { ...style, ...(lookIsEmpty(look) ? null : { pro: look }) } as PostStyle,
    author: me ?? { ...unknownAuthor(""), handle },
  };
  const preview = (
    <div className="ml-pd__stage" aria-label="Así va a salir tu post">
      {/* The piece itself, as the Feed and the wall will draw it. */}
      <PostTile post={sample} ink="#f5f5f7" accent="#f5f5f7" wallBg="#000000" viewer={undefined} width={phone ? 330 : 270} onLike={() => {}} />
    </div>
  );

  const tabs = (
    <div className="ml-swin__tabs ml-pd__tabs" role="tablist" aria-label="Partes del diseño">
      {SECS.map(s => (
        <button key={s.id} type="button" role="tab" className="ml-swin__tab" aria-selected={sec === s.id} onClick={() => jump(s.id)}>
          {s.label}{locked(s.pro) && <span className="ml-pd__lock" aria-label=" (Pro)"><Icon name="lock" size={11} /></span>}
        </button>
      ))}
    </div>
  );

  const section = (id: Sec, title: string, pro: boolean, children: React.ReactNode, hint?: string) => (
    <section ref={el => { refs.current[id] = el; }} className="ml-pd__sec" aria-labelledby={`pd-${id}`}>
      <div className="ml-pd__sechead">
        <h3 id={`pd-${id}`}>{title}</h3>
        <span className={pro || styleLocked ? "ml-pd__tag ml-pd__tag--pro" : "ml-pd__tag"}>{pro ? "PRO" : styleLocked ? "PREMIUM" : "GRATIS"}</span>
      </div>
      {pro && !isPro && <p className="ml-pd__note">Pruébalo: lo ves en tu post. Para publicarlo necesitas Pro.</p>}
      {!pro && styleLocked && <p className="ml-pd__note">Es Premium (pago único): tócalo para desbloquearlo.</p>}
      {hint && <p className="ml-pd__note">{hint}</p>}
      {children}
    </section>
  );

  const sections = boxing ? (
    <div className="ml-pd__maker">
      <BoxMaker key={boxing.b.id} start={boxing.b} handle={handle} onSave={saveBox} onCancel={() => setBoxing(null)}
        onDelete={boxing.existing ? () => deleteBox(boxing.b.id) : undefined} />
    </div>
  ) : making ? (
    <div className="ml-pd__maker">
      <BlinkieMaker key={making.b.id} start={making.b} onSave={saveBlinkie} onCancel={() => setMaking(null)}
        onDelete={making.existing ? () => deleteBlinkie(making.b.id) : undefined} />
    </div>
  ) : <>
    {section("globo", "Colores", false, <>
      <Lbl>Caja</Lbl>
      <Swatches label="Color de la caja" colors={styleLocked && FREE_COLORS_ON ? FREE_BGS : [...new Set([...FREE_BGS, ...POST_BGS])]} value={st.bg} onPick={c => set(withBoxColor(style, c))} />
      <Lbl>Texto</Lbl>
      <Swatches label="Color del texto" colors={styleLocked && FREE_COLORS_ON ? FREE_COLORS : POST_COLORS} value={st.color} onPick={c => set({ color: c })} />
      <div className="ml-pd__sub">
        <Lbl>Degradé, marco y efectos <span className="ml-pd__tag ml-pd__tag--pro">PRO</span></Lbl>
        <GloboFields b={box} set={b2 => {
          // «Ninguno» y «Como mi globo» = lo normal: no cuentan como algo Pro.
          const nb = dropEmpty({ ...box, ...b2, ...(b2.frame === "none" ? { frame: undefined } : null) } as unknown as PostLook) as unknown as Box;
          setLook({ box: Object.keys(nb).length ? nb : undefined });
        }} />
        {look.box && <button type="button" className="ml-pd__chip" style={{ marginTop: 12 }} onClick={() => setLook({ box: undefined })}>Caja lisa</button>}
      </div>
    </>)}
    {section("caja", "Caja", true, <>
      <button type="button" className="ml-pd__new" onClick={() => setBoxing({ b: look.frame ? { ...look.frame, id: newId() } : boxFromTemplate(0), existing: false })}>
        <Icon name="plus" size={16} /> Crear una caja
      </button>
      {boxes.length > 0 && <>
        <Lbl>Tus cajas · lápiz para editar</Lbl>
        <div className="ml-pd__grid">
          {boxes.map(bx => (
            <Tile key={bx.id} on={look.frame?.id === bx.id} label="" onClick={() => setLook({ frame: bx, theme: undefined, card: undefined })} onEdit={() => setBoxing({ b: bx, existing: true })}>
              <BoxSample box={bx} handle={handle} text={text} />
            </Tile>
          ))}
        </div>
      </>}
      <Lbl>Toca una · lápiz para hacerla tuya</Lbl>
      <div className="ml-pd__grid">
        <Tile on={!look.frame && !look.theme && !look.card} label="Sin caja" onClick={() => setLook({ frame: undefined, theme: undefined, card: undefined })}>
          <span className="ml-pd__none">—</span>
        </Tile>
        {BOX_TEMPLATES.map((t, i) => {
          const { name, ...rest } = t;
          const tb = { ...rest, id: `t${i}` };
          return (
            <Tile key={name} on={look.frame?.id === `t${i}`} label={name} onClick={() => setLook({ frame: tb, theme: undefined, card: undefined })}
              onEdit={() => setBoxing({ b: boxFromTemplate(i), existing: false })}>
              <BoxSample box={tb} handle={handle} text={text} />
            </Tile>
          );
        })}
      </div>
    </>)}
    {section("texto", "Letra", false, <>
      <Lbl>Letra</Lbl>
      <Fonts value={st.font} sample={text.trim().slice(0, 22)} onPick={f => set({ font: f })} isPro={isPro} />
      <Lbl>Tamaño</Lbl>
      <div role="radiogroup" aria-label="Tamaño" className="ml-pd__row">
        {POST_SIZES.map(sz => (
          <button key={sz} type="button" role="radio" aria-checked={st.size === sz} className="ml-pd__tile ml-pd__tile--grow" onClick={() => set({ size: sz })}>
            <span style={{ fontSize: sz + 2, fontWeight: 700 }}>Aa</span>
            <span className="ml-pd__tilelbl">{sz === 12 ? "Chico" : sz === 15 ? "Normal" : "Grande"}</span>
          </button>
        ))}
      </div>
    </>)}
    {section("anim", "Animación", fxLocked, (
      <div role="radiogroup" aria-label="Animación del texto" className="ml-pd__grid ml-pd__grid--fx">
        <button type="button" role="radio" aria-checked={!st.fx} className="ml-pd__tile" onClick={() => set({ fx: undefined })}>
          <span style={{ fontSize: 18, fontWeight: 700, color: st.color }}>Aa</span><span className="ml-pd__tilelbl">Quieto</span>
        </button>
        {POST_FX.map((f: PostFx) => (
          <button key={f} type="button" role="radio" aria-checked={st.fx === f} className="ml-pd__tile" onClick={() => set({ fx: f })}>
            <span style={{ fontSize: 18, fontWeight: 700 }}><PostText text="Aa" fx={f} color={st.color} /></span><span className="ml-pd__tilelbl">{FX_LABEL[f]}</span>
          </button>
        ))}
      </div>
    ))}
    {section("blinkies", "Blinkies", true, <>
      <button type="button" className="ml-pd__new" onClick={() => setMaking({ b: fromTemplate(BLINKIE_TEMPLATES[0]), existing: false })}>
        <Icon name="plus" size={16} /> Crear un blinkie
      </button>
      {deco.items.length > 0 && <>
        <Lbl>En tu post ({deco.items.length}/{MAX_DECO}) · toca para sacar</Lbl>
        <div className="ml-pd__row ml-pd__row--wrap">
          {deco.items.map((b, i) => (
            <button key={b.id + i} type="button" className="ml-pd__blk" aria-label={`Sacar ${b.text}`} onClick={() => setDeco({ items: deco.items.filter((_, j) => j !== i) })}>
              <Blinkie b={b} live /><span aria-hidden className="ml-pd__x">×</span>
            </button>
          ))}
        </div>
        {deco.items.length === 1 ? <>
          <Lbl>Tamaño</Lbl>
          <Chips items={[{ id: "1", label: "Normal" }, { id: "2", label: "Grande" }, { id: "3", label: "Enorme" }]} value={String(deco.size)} onPick={id => setDeco({ size: Number(id) as PostDeco["size"] })} />
        </> : <p className="ml-pd__note">Con más de uno se acomodan solos en filas y se achican a medida que agregas más.</p>}
        <Lbl>Dónde</Lbl>
        <Chips items={[{ id: "above", label: "Arriba del texto" }, { id: "below", label: "Abajo del texto" }]} value={deco.place} onPick={id => setDeco({ place: id as PostDeco["place"] })} />
      </>}
      {library.length > 0 && <>
        <Lbl>Mis blinkies · toca para poner o sacar · lápiz para editar</Lbl>
        <div className="ml-pd__row ml-pd__row--wrap">
          {library.map(b => (
            <span key={b.id} className="ml-pd__blkwrap" data-on={inPost(b) || undefined}>
              <button type="button" className="ml-pd__blk" aria-pressed={inPost(b)} aria-label={`${inPost(b) ? "Sacar" : "Poner"} ${b.text}`}
                onClick={() => setDeco({ items: inPost(b) ? deco.items.filter(x => x.id !== b.id) : deco.items.length < MAX_DECO ? [...deco.items, b] : deco.items })}><Blinkie b={b} /></button>
              <button type="button" className="ml-pd__pen" aria-label={`Editar ${b.text}`} onClick={() => setMaking({ b, existing: true })}><Icon name="pencil" size={13} /></button>
            </span>
          ))}
        </div>
      </>}
      <Lbl>Clásicos · toca para ponerlo</Lbl>
      <div className="ml-pd__row ml-pd__row--wrap">
        {BLINKIE_TEMPLATES.map((t, i) => (
          <button key={i} type="button" className="ml-pd__blk" aria-label={`Poner ${t.text}`}
            onClick={() => { if (deco.items.length < MAX_DECO) setDeco({ items: [...deco.items, fromTemplate(t)] }); else setMsg(`Hasta ${MAX_DECO} blinkies por post.`); }}>
            <Blinkie b={{ ...t, id: "t" + i }} scale={t.kind === "banner" ? 0.7 : 1} />
          </button>
        ))}
      </div>
    </>)}
    {section("mascota", "Mascota", true, <>
      <Lbl>Hasta {MAX_POST_PETS} en tu post</Lbl>
      <div className="ml-pd__row ml-pd__row--wrap">
        <Tile on={!postPetsOf(look).length} label="Ninguna" small onClick={() => setLook({ pet: undefined, pets: undefined })}><span className="ml-pd__none">—</span></Tile>
        {PETS.map(pet => (["roam", "sit", "sleep"] as const).map(mode => {
          const a = mode === "roam" ? pet.anims.walk : mode === "sit" ? pet.anims.sit : pet.anims.sleep;
          const mine = postPetsOf(look);
          const on = mine.some(x => x.kind === pet.id && (x.mode ?? "roam") === mode);
          const has = mine.some(x => x.kind === pet.id);
          const full = !has && mine.length >= MAX_POST_PETS;
          const pick = () => {
            if (full) return;
            const next = on ? mine.filter(x => x.kind !== pet.id) : has ? mine.map(x => (x.kind === pet.id ? { kind: pet.id, mode } : x)) : [...mine, { kind: pet.id, mode }];
            setLook({ pet: undefined, pets: next.length ? next : undefined });
          };
          return (
            <Tile key={pet.id + mode} on={on} small label={`${pet.label} · ${mode === "roam" ? "pasea" : mode === "sit" ? "sentada" : "dormida"}`} onClick={pick}>
              <span aria-hidden style={{ width: 32, height: 32, display: "block", opacity: full ? 0.35 : 1, imageRendering: "pixelated", background: `url(${pet.sheet}) 0 ${-a.row * 32}px / ${pet.cols * 32}px auto no-repeat` }} />
            </Tile>
          );
        }))}
      </div>
      <p className="ml-pd__note">Pasea por toda la caja del post, también por encima del texto.</p>
    </>)}
    <div style={{ height: phone ? 40 : 24 }} />
  </>;

  const proChips = needsPro && (
    <div className="ml-pd__prochips" aria-live="polite">
      <Icon name="lock" size={12} /> Usa cosas Pro: {parts.join(" · ")}
    </div>
  );

  const saveBar = naming !== null ? (
    <form className="ml-pd__name" onSubmit={e => { e.preventDefault(); save(naming); }}>
      <input autoFocus value={naming} maxLength={24} aria-label="Nombre del diseño" placeholder={`Diseño ${(isPro ? prefs?.presets?.length ?? 0 : fd.designs.length) + 1}`}
        onChange={e => setNaming(e.target.value.replace(/[<>]/g, ""))} />
      <button type="submit" className="ml-pd__btn ml-pd__btn--glass" disabled={busy}>Guardar</button>
      <button type="button" className="ml-pd__btn ml-pd__btn--ghost" onClick={() => setNaming(null)} aria-label="No guardar"><Icon name="close" size={12} /></button>
    </form>
  ) : (
    <button type="button" className="ml-pd__btn ml-pd__btn--glass ml-pd__btn--block" onClick={() => setNaming("")}>
      Guardar diseño{!isPro && <span className="ml-pd__count">{fd.designs.length}/2</span>}
    </button>
  );

  const paySheet = pay && (
    <div className="ml-pd__payscrim" onClick={() => setPay(null)}>
      <div className="ml-pd__pay" role="dialog" aria-modal="true" aria-labelledby="pd-pay" onClick={e => e.stopPropagation()}>
        <h3 id="pd-pay">Tu diseño usa cosas Pro</h3>
        <div className="ml-pd__row ml-pd__row--wrap" style={{ justifyContent: "center" }}>
          {parts.map(x => <span key={x} className="ml-pd__chip" data-on=""><Icon name="lock" size={11} /> {x}</span>)}
        </div>
        <button type="button" className="ml-pd__btn ml-pd__btn--lima ml-pd__btn--block" onClick={goPro}>{myPremiumNow() ? `Suscribirme a Pro · ${priceLabel("pro", "es")} USD/mes` : "Ver Premium y Pro"}</button>
        <button type="button" className="ml-pd__btn ml-pd__btn--glass ml-pd__btn--block" onClick={useFree} disabled={busy}>
          {pay.action === "save" ? "Guardar solo lo gratis" : "Usar solo lo gratis"}
        </button>
        <p className="ml-pd__note" style={{ textAlign: "center" }}>Tu diseño queda guardado: si pagas, se aplica solo.</p>
      </div>
    </div>
  );

  const toast = msg && <div className="ml-pd__toast" role="status">{msg}</div>;

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="ml ml-pd-root" data-mnemo-ui="" data-export-skip="" data-phone={phone || undefined}
      onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); esc(); } }}>
      {phone ? (
        <div className="ml-pd ml-pd--phone" role="dialog" aria-modal="true" aria-labelledby="pd-title">
          <div className="ml-pd__phead">
            <button type="button" className="ml-swin__icon" aria-label="Cerrar" onClick={onClose}><Icon name="close" size={14} /></button>
            <h2 id="pd-title" className="ml-swin__title" style={{ textAlign: "center" }}>Diseñar post</h2>
            <button type="button" className="ml-pd__btn ml-pd__btn--lima" onClick={use} disabled={busy}>Usar</button>
          </div>
          <div className="ml-pd__pstage">{preview}{proChips}</div>
          {tabs}
          <div ref={body} className="ml-pd__body" onScroll={onScroll}>{sections}</div>
          {!boxing && !making && <div className="ml-pd__pfoot">{saveBar}</div>}
        </div>
      ) : (
        <div className="ml-pd-scrim" onClick={onClose}>
          <div className="ml-pd ml-pd--desk" role="dialog" aria-modal="true" aria-labelledby="pd-title" onClick={e => e.stopPropagation()}>
            <div className="ml-win__bar">
              <h2 id="pd-title" className="ml-win__title">Diseñar post</h2>
              <button type="button" className="ml-win__close" aria-label="Cerrar" onClick={onClose}><Icon name="close" size={12} /></button>
            </div>
            <div className="ml-pd__cols">
              <aside className="ml-pd__left">
                <div className="ml-pd__lbl">VISTA PREVIA</div>
                {preview}
                {proChips}
                {onText && <>
                  <label className="ml-pd__lbl" htmlFor="pd-text">TU TEXTO</label>
                  <textarea id="pd-text" className="ml-pd__ta" value={text} rows={3} placeholder="Escribe tu post (o hazlo después)" onChange={e => onText(e.target.value.replace(/\n{3,}/g, "\n\n"))} />
                </>}
                <div style={{ flex: 1 }} />
                {saveBar}
                <button type="button" className="ml-pd__btn ml-pd__btn--lima ml-pd__btn--block" onClick={use} disabled={busy}>Usar en mi post</button>
              </aside>
              <div className="ml-pd__right">
                {tabs}
                <div ref={body} className="ml-pd__body" onScroll={onScroll}>{sections}</div>
              </div>
            </div>
          </div>
        </div>
      )}
      {paySheet}
      {toast}
    </div>, document.body);
}

// ── Piezas ──
function Lbl({ children }: { children: React.ReactNode }) { return <div className="ml-pd__lbl">{children}</div>; }

function Tile({ label, on, onClick, onEdit, small, children }: { label: string; on: boolean; onClick: () => void; onEdit?: () => void; small?: boolean; children: React.ReactNode }) {
  return (
    <div className="ml-pd__tilewrap" data-small={small || undefined}>
      <button type="button" className="ml-pd__tile" aria-pressed={on} aria-label={label || "Usar esta caja"} title={small ? label : undefined} onClick={onClick}>
        <span className="ml-pd__tilepic">{children}</span>
        {label && !small && <span className="ml-pd__tilelbl">{label}</span>}
      </button>
      {onEdit && <button type="button" className="ml-pd__pen ml-pd__pen--abs" aria-label={`Editar ${label || "caja"}`} onClick={onEdit}><Icon name="pencil" size={13} /></button>}
    </div>
  );
}

function Swatches({ colors, value, onPick, label }: { colors: readonly string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="ml-pd__sws">
      {colors.map(c => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} className="ml-pd__sw" style={{ background: c }} onClick={() => onPick(c)} />)}
      <label aria-label={`${label}: otro`} title="Otro" className="ml-pd__sw ml-pd__sw--any">
        <input type="color" value={value} onChange={e => onPick(e.target.value)} />
      </label>
    </div>
  );
}

function Chips({ items, value, onPick }: { items: readonly { id: string; label: string }[]; value: string; onPick: (id: string) => void }) {
  return <div className="ml-pd__row ml-pd__row--wrap">{items.map(i => <button key={i.id} type="button" className="ml-pd__chip" aria-pressed={value === i.id} onClick={() => onPick(i.id)}>{i.label}</button>)}</div>;
}

function Dot({ bg, on, onClick, label }: { bg: string; on: boolean; onClick: () => void; label: string }) {
  return <button type="button" aria-pressed={on} aria-label={label} className="ml-pd__sw" style={{ background: bg }} onClick={onClick} />;
}

function GloboFields({ b, set }: { b: Box; set: (b: Partial<Box>) => void }) {
  return <>
    <Lbl>Fondo</Lbl>
    <div className="ml-pd__row ml-pd__row--wrap">
      {BG_SWATCHES.map(c => <Dot key={c} label={c} bg={c} on={b.bg?.kind === "color" && b.bg.color === c} onClick={() => set({ bg: { kind: "color", color: c } })} />)}
      {GRADIENTS.map(([a, z]) => <Dot key={a + z} label={`${a} a ${z}`} bg={`linear-gradient(135deg, ${a}, ${z})`} on={b.bg?.kind === "gradient" && b.bg.color === a && b.bg.to === z} onClick={() => set({ bg: { kind: "gradient", color: a, to: z, angle: 135 } })} />)}
      <button type="button" className="ml-pd__chip" aria-pressed={b.bg?.kind === "glass"} onClick={() => set({ bg: { kind: "glass", color: "#ffffff" } })}>Vidrio</button>
      <button type="button" className="ml-pd__chip" aria-pressed={!b.bg} onClick={() => set({ bg: undefined })}>Lisa</button>
    </div>
    <Lbl>Marco</Lbl>
    <Chips items={FRAMES} value={b.frame ?? "none"} onPick={id => set({ frame: id as Box["frame"] })} />
    {b.frame && b.frame !== "none" && (
      <div className="ml-pd__row ml-pd__row--wrap" style={{ marginTop: 8 }}>
        {FRAME_COLORS.map(c => <Dot key={c} label={c} bg={c} on={(b.frameColor ?? "#ff5fd2") === c} onClick={() => set({ frameColor: c })} />)}
        {b.frame === "spin" && FRAME_COLORS.map(c => <Dot key={"2" + c} label={`Segundo color ${c}`} bg={c} on={(b.frameColor2 ?? "#8a7bff") === c} onClick={() => set({ frameColor2: c })} />)}
      </div>
    )}
    <Lbl>Esquinas</Lbl>
    <Chips items={[{ id: "bubble", label: "Globito" }, { id: "round", label: "Redondas" }, { id: "square", label: "Rectas" }]} value={b.shape ?? "bubble"} onPick={id => set({ shape: id as Box["shape"] })} />
    {(b.shape ?? "bubble") !== "square" && (
      <input type="range" min={4} max={28} value={b.radius ?? 16} onChange={e => set({ radius: +e.target.value })} aria-label="Redondez" className="ml-pd__range" />
    )}
    <Lbl>Efectos</Lbl>
    <div className="ml-pd__row ml-pd__row--wrap">
      {BOX_FX.map(f => {
        const on = !!b.fx?.includes(f.id);
        return <button key={f.id} type="button" className="ml-pd__chip" aria-pressed={on} onClick={() => set({ fx: on ? b.fx?.filter(x => x !== f.id) : [...(b.fx ?? []), f.id] })}>{f.label}</button>;
      })}
      <button type="button" className="ml-pd__chip" aria-pressed={!!b.shadow} onClick={() => set({ shadow: !b.shadow })}>Sombra</button>
    </div>
  </>;
}

function Fonts({ value, onPick, sample, isPro }: { value: string; onPick: (f: string) => void; sample: string; isPro: boolean }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const gothic = isPro ? GOTHIC_FONTS.map(f => ({ key: f.key, label: `${f.label} · Pro`, style: f.css })) : [];
    return [...gothic, ...CANVAS_FONTS].filter(f => /^[A-Za-z0-9 ]{1,40}$/.test(f.key) && (!n || f.label.toLowerCase().includes(n)));
  }, [q, isPro]);
  useEffect(() => { if (isPro) GOTHIC_FONTS.forEach(f => ensureFont(f.key)); }, [isPro]);
  return (
    <div className="ml-pd__fonts">
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar letra" aria-label="Buscar letra" className="ml-pd__search" />
      <div role="listbox" aria-label="Letra" className="ml-pd__fontlist">
        {list.map(f => (
          <button key={f.key} type="button" role="option" aria-selected={f.key === value} className="ml-pd__font" onClick={() => onPick(f.key)} style={{ fontFamily: f.style }}>
            <span>{sample || f.label}</span>
            {sample && <small>{f.label}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}
