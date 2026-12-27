"use client";
/**
 * Publicar (2026-12-26): writing and dressing the post are ONE screen — the Feed, a wall and the Dock's «Post» all open it.
 * The piece on top is the post itself; under it one row at a time, picked with four words: Colores · Temas · Texto · Extras.
 * Two ways to post: whole (the Feed shows all of it) or as a cover (the Feed shows its title, its picture or both; the text is read inside).
 * What is Pro (temas, cajas, mascotas, blinkies) can be tried on by anybody; publishing it needs Pro, and the database decides:
 * it stamps each post with the design saved in the author's Pro prefs, so the design is saved right before the post goes out.
 */
import React, { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MlSegmented } from "@/ui/os";
import { ArtBox } from "@/components/pro/ArtBox";
import Blinkie, { BLINKIE_TEMPLATES } from "@/components/pro/Blinkie";
import BlinkieMaker, { fromTemplate } from "@/components/pro/BlinkieMaker";
import BoxMaker, { BoxSample } from "@/components/pro/BoxMaker";
import { BOX_TEMPLATES } from "@/components/pro/Look";
import { PieceSample } from "@/components/pro/PieceSample";
import { openPaywall, paywallHere } from "@/components/pro/Paywall";
import { FX_LABEL, FX_LABEL_EN, PostText, useCss as usePostCss } from "@/components/wall/PostText";
import { AttachPicker, type AttachChoice } from "@/components/feed/Fragments";
import { useMe, useFreeDesigns, usePostStyle } from "@/hooks/useWall";
import { ART_BOXES, artMoves, artBox, artGroups, artLook, type ArtId } from "@/lib/artBoxes";
import { PETS } from "@/lib/pets";
import { ensureFont } from "@/lib/gothicFonts";
import { postFontFace } from "@/lib/postFonts";
import { addFreeDesign, designChoices, proPartsOf, DESIGN_DRAFT_KEY, type DesignChoice } from "@/lib/postDesign";
import { clearPostDraft, keepPostDraft, readPostDraft } from "@/lib/postDraft";
import { useMyPro, useMyPremium, myPremiumNow, limitsOf, saveMyProPrefs, effectsLockedForMe, postDesignLockedForMe, lookIsEmpty, newId, postPetsOf,
  MAX_BLINKIES, MAX_BOXES, MAX_DECO, MAX_POST_PETS, MAX_PRESETS, type Blinkie as BlinkieT, type BoxDesign, type PostDeco, type PostLook } from "@/lib/pro";
import { FREE_BGS, FREE_COLORS, FREE_COLORS_ON, LONG_MAX, POST_SIZES, TITLES_ON, cleanPostStyle, contrast, freeStyleOf, postFontFamily, postLength, resolvePostStyle, styleNeedsPremium, withBoxColor, type PostFx, type PostStyle, type WallPost } from "@/lib/wall";
import { useLang } from "@/lib/i18n/useLang";
import { unknownAuthor } from "@/lib/wallAuthors";
import { useApplyDesignDraft } from "@/hooks/useDesignDraft";
import { usePhoneLayout } from "@/hooks/usePhoneLayout";
import { BoxFields, tidyBox } from "./BoxFields";
import { FontPicker } from "./FontPicker";
import { PostTile } from "./PostTile";
import { PieceWriter } from "./PieceWriter";

type Tab = "color" | "art" | "font" | "more";
const TABS: { id: Tab; label: string; d: string }[] = [
  { id: "color", label: "Colores", d: "M12 3a9 9 0 1 0 0 18c1.6 0 2-1 1.5-2.2-.6-1.4.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10ZM7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01" },
  { id: "art", label: "Temas", d: "M12 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2zM19 16.5v4M17 18.5h4" },
  { id: "font", label: "Texto", d: "M4 19 9.5 5h1L16 19M6 14.5h8M17 12.5c3-1.500 4.500 0 4.500 2V19M21.500 15.500c-5 0-5 3.500-2 3.500 1 0 2-.8 2-1.500" },
  { id: "more", label: "Extras", d: "M12 20s-7.500-4.300-7.500-9.700A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.700C19.500 15.700 12 20 12 20Z" },
];
const FX: PostFx[] = ["glow", "shimmer", "rainbow", "bounce", "wave", "shake"];
const PET_MODES = [["roam", "Pasea"], ["sit", "Sentada"], ["sleep", "Dormida"]] as const;
const SIZE_LABEL = { 12: "Chica", 15: "Normal", 18: "Grande" } as const;
const Ico = ({ d, s = 20 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const PLUS = "M12 5v14M5 12h14", CROSS = "M6 6l12 12M18 6 6 18", PEN = "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", EYE = "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", NONE = "M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z";

const CLASSIC = BOX_TEMPLATES.map(({ name, ...b }, i) => ({ name, box: { ...b, id: `t${i}` } as BoxDesign }));
const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };
const tidy = (l: PostLook): PostLook => Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined)) as PostLook;
const same = (a: PostLook, b: PostLook) => JSON.stringify(tidy(strip(a))) === JSON.stringify(tidy(strip(b)));

/** The gallery holds every theme: one that never comes into view neither draws nor downloads its pictures. */
function Near({ className, children }: { className: string; children: ReactNode }) {
  const [on, setOn] = useState(false), ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "160px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} aria-hidden className={className}>{on && children}</span>;
}

export interface NewPostStart { tab?: Tab; look?: PostLook; titled?: boolean; title?: string; text?: string; style?: PostStyle; group?: string }

export default function NewPost({ onSend, onClose, onSent, attachFor, wallOf, start, titles = TITLES_ON }: {
  /** Publishes; what comes back is the error to show (null = published). */
  onSend: (body: string, style: PostStyle, attach: AttachChoice | null, title?: string) => Promise<string | null>;
  onClose: () => void;
  /** Said for a moment once it is out, for the places that do not show the new post. */
  onSent?: string;
  /** Me, when it goes on my own wall: pictures from MyBoard, a title, and what I leave half written is kept. */
  attachFor?: string | null;
  /** Whose wall, when it is somebody else's. */
  wallOf?: string;
  start?: NewPostStart;
  /** /dev/feed: titles before the database has them. */
  titles?: boolean;
}) {
  usePostCss();
  const phone = usePhoneLayout(), en = useLang() === "en";
  const me = useMe() ?? null;
  const pro = useMyPro();
  useMyPremium();
  useApplyDesignDraft();
  const ps = usePostStyle();
  const fd = useFreeDesigns();
  const isPro = !!pro;
  // Accounts of the Premium era without it: the text style is Premium (some colors are everybody's once the database lets them).
  const styleLocked = !isPro && postDesignLockedForMe();
  const fxLocked = !isPro && effectsLockedForMe();

  const kept = useRef(start || !attachFor ? null : readPostDraft());
  const [titled, setTitled] = useState(titles && !!(start?.titled ?? kept.current?.title));
  const [title, setTitle] = useState(start?.title ?? kept.current?.title ?? "");
  const [text, setText] = useState(start?.text ?? kept.current?.text ?? "");
  const [attach, setAttach] = useState<AttachChoice | null>(null);
  const [look, setLook] = useState<PostLook>(start?.look ?? {});
  /** The saved design it came from, while nothing changes. */
  const [preset, setPreset] = useState<string | undefined>();
  const [tab, setTab] = useState<Tab>(start?.tab ?? "color");
  const [group, setGroup] = useState(start?.group ?? "all");
  const [picking, setPicking] = useState(false);
  /** Making or changing a box or a blinkie of mine. */
  const [making, setMaking] = useState<{ box: BoxDesign; mine: boolean } | { blinkie: BlinkieT; mine: boolean } | null>(null);
  const [fonts, setFonts] = useState(false);
  const [finer, setFiner] = useState(!!start?.look?.box);
  /** «Ver en el Feed»: the piece as the others will find it. */
  const [peek, setPeek] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [out, setOut] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  /** Something was chosen by hand: what arrives late (my plan, a design kept from before paying) no longer changes it. */
  const touched = useRef(!!start);
  const style = ps.style, setStyle = (s: PostStyle) => { touched.current = true; ps.setStyle(cleanPostStyle(s)); };

  const begun = useRef(false);
  // It opens with the design I publish with (Pro), its letter and colors included.
  useEffect(() => {
    if (start?.style && !begun.current) ps.setStyle(start.style);
    begun.current = true;
    if (touched.current || !pro || pro.prefs.plain) return;
    setLook(strip(pro.prefs.look));
    setPreset(pro.prefs.active);
    const own = pro.prefs.presets?.find(x => x.id === pro.prefs.active)?.look.style;
    if (own) ps.setStyle(cleanPostStyle(own as PostStyle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro]);
  // The gallery draws each theme in its own letter: the gothic one is a separate small sheet.
  useEffect(() => { if (tab === "art") ART_BOXES.forEach(b => ensureFont(b.font)); }, [tab]);
  useEffect(() => { if (!phone && window.matchMedia("(min-width: 761px)").matches) input.current?.focus({ preventScroll: true }); }, [phone]);

  // ── What it wears ──
  const art = look.frame?.art, av = look.frame?.av ?? 0, def = art ? artBox(art) : null;
  const locked = pro === null && proPartsOf(look).length > 0;
  /** The letters it had before trying a theme on: they come back with «Sin caja». */
  const before = useRef<PostStyle | null>(null);
  const change = (l: PostLook) => { touched.current = true; setLook(tidy(l)); setPreset(undefined); setErr(null); };
  const unboxed = (l: PostLook): PostLook => ({ ...l, frame: undefined, theme: undefined, card: undefined });
  const bare = () => { change(unboxed(look)); if (before.current) { setStyle(before.current); before.current = null; } };
  const wear = (frame: PostLook["frame"], font?: string) => {
    if (!look.frame) before.current = style;
    change({ ...unboxed(look), box: undefined, frame });
    // A theme brings its letter; its own ink reads on it, so the text's color starts from there.
    setStyle({ fx: style.fx, size: style.size, font: font ?? style.font });
  };
  /** Temas (Pro): everybody looks at them; putting one on without Pro opens the paywall, and it waits for them in case they pay. */
  const allowed = (l: PostLook, s: PostStyle = style) => {
    if (isPro) return true;
    if (pro === undefined) return false;
    try { localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ look: l, style: s, at: Date.now() })); } catch { /* sin almacenamiento */ }
    if (paywallHere()) openPaywall("themes"); else { if (attachFor) keepPostDraft({ title: "", text }); window.location.href = "/pro?from=themes&plan=pro"; }
    return false;
  };
  const pick = (id: ArtId, v = 0) => { const f = artLook(id, v).frame, font = artBox(id)!.font; if (allowed({ ...unboxed(look), box: undefined, frame: f }, { fx: style.fx, size: style.size, font })) wear(f, font); };
  const luck = () => { const l = ART_BOXES.filter(b => b.id !== art), b = l[Math.floor(Math.random() * l.length)]; pick(b.id, Math.floor(Math.random() * b.variants.length)); };
  /** Letter, colors, size and animation, with what each account can use. */
  const dress = (s: PostStyle) => {
    const n = cleanPostStyle(s);
    if (styleLocked && styleNeedsPremium(n)) { openPaywall("postDesign"); return; }
    if (n.fx && fxLocked) { openPaywall("effects"); return; }
    setStyle(n);
  };
  const pets = postPetsOf(look), deco = look.deco?.items ?? [];
  const togglePet = (kind: string) => {
    const next = pets.some(x => x.kind === kind) ? pets.filter(x => x.kind !== kind) : pets.length < MAX_POST_PETS ? [...pets, { kind, mode: "roam" as const }] : pets;
    change({ ...look, pet: undefined, pets: next.length ? next : undefined });
  };
  const toggleBlinkie = (b: BlinkieT) => {
    const items = deco.some(x => x.id === b.id) ? deco.filter(x => x.id !== b.id) : deco.length < MAX_DECO ? [...deco, b] : deco;
    change({ ...look, deco: items.length ? { size: 1, place: "below", ...look.deco, items } : undefined });
  };
  const setDeco = (d: Partial<PostDeco>) => change({ ...look, deco: look.deco && { ...look.deco, ...d } });
  // ── My boxes and blinkies (kept with Pro; without it they are only tried on) ──
  const myBoxes = pro?.prefs.boxes ?? [], myBlinkies = pro?.prefs.blinkies ?? [];
  const put = <T extends { id: string }>(list: T[], x: T, max: number) => (list.some(y => y.id === x.id) ? list.map(y => (y.id === x.id ? x : y)) : [x, ...list].slice(0, max));
  const keep = (patch: Partial<NonNullable<typeof pro>["prefs"]>) => { if (pro) saveMyProPrefs({ ...pro.prefs, ...patch }).then(ok => { if (!ok) setErr("No se pudo guardar. Prueba de nuevo."); }); };
  const saveBox = (b: BoxDesign) => { wear(b); keep({ boxes: put(myBoxes, b, MAX_BOXES) }); setMaking(null); };
  const dropBox = (id: string) => { if (look.frame?.id === id) bare(); keep({ boxes: myBoxes.filter(b => b.id !== id) }); setMaking(null); };
  const saveBlinkie = (b: BlinkieT) => {
    const items = deco.some(x => x.id === b.id) || deco.length < MAX_DECO ? put(deco, b, MAX_DECO) : deco;
    change({ ...look, deco: { size: 1, place: "below", ...look.deco, items } }); keep({ blinkies: put(myBlinkies, b, MAX_BLINKIES) }); setMaking(null);
  };
  const dropBlinkie = (id: string) => { const items = deco.filter(b => b.id !== id); change({ ...look, deco: items.length ? { ...look.deco!, items } : undefined }); keep({ blinkies: myBlinkies.filter(b => b.id !== id) }); setMaking(null); };

  // ── Out it goes ──
  const max = titled ? LONG_MAX : limitsOf(pro?.tier).postChars;
  const left = max - postLength(text);
  const cannot = busy || left < 0 || pro === undefined || (!text.trim() && !attach) || (titled && !title.trim() && !attach);
  const send = async (l = look, s = style) => {
    if (cannot || out) return;
    setBusy(true); setErr(null);
    // The database dresses the post with what my prefs say at that moment.
    if (pro) {
      const plain = lookIsEmpty(l);
      if (plain ? !pro.prefs.plain && !lookIsEmpty(strip(pro.prefs.look)) : !!pro.prefs.plain || !same(l, pro.prefs.look ?? {}) || pro.prefs.active !== preset) {
        const ok = await saveMyProPrefs(plain ? { ...pro.prefs, plain: true } : { ...pro.prefs, plain: undefined, active: preset, look: l });
        if (!ok) { setBusy(false); setErr("No se pudo guardar el diseño. Prueba de nuevo."); return; }
      }
    }
    // What this account cannot use stays out (the database would leave it out anyway).
    const st = styleLocked ? (FREE_COLORS_ON ? freeStyleOf(s) : {}) : s;
    const e = await onSend(text.trim(), st, attachFor ? attach : null, titled ? title.trim().replace(/\s+/g, " ") : undefined);
    setBusy(false);
    if (e) { setErr(e); return; }
    ps.remember(st);
    if (attachFor) clearPostDraft();
    if (!onSent) { onClose(); return; }
    setOut(true);
    window.setTimeout(onClose, 1100);
  };
  const close = () => { if (before.current) ps.setStyle(before.current); if (attachFor && !out && !start) keepPostDraft({ title: titled ? title : "", text }); onClose(); };
  const withoutPro = () => {
    const s = before.current ?? style;
    before.current = null;
    setStyle(s); change({});
    if (!cannot) void send({}, s);
  };
  const goPro = () => {
    // The design puts itself on when they come back with Pro; the words wait too.
    try { localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ look, style, at: Date.now() })); } catch { /* sin almacenamiento */ }
    if (attachFor) keepPostDraft({ title: titled ? title : "", text });
    window.location.href = myPremiumNow() ? "/pro?from=postDesignPro&plan=pro" : "/pro?from=postDesignPro";
  };

  // ── Saved designs ──
  const { mine } = designChoices({ isPro, prefs: pro?.prefs, free: fd.designs, templates: [] });
  const putOn = (c: DesignChoice) => {
    if (Object.keys(c.style).length) { if (styleLocked && styleNeedsPremium(c.style)) { openPaywall("postDesign"); return; } setStyle(c.style); }
    change(c.look);
    if (c.kind === "pro") setPreset(c.id.slice(2));
  };
  const saveThis = async () => {
    setErr(null);
        if (pro) {
      const list = pro.prefs.presets ?? [];
      if (list.length >= MAX_PRESETS) { setErr(`Ya tienes ${MAX_PRESETS} diseños guardados. Borra uno para guardar otro.`); return; }
      const id = newId();
      setBusy(true);
      const ok = await saveMyProPrefs({ ...pro.prefs, presets: [{ id, name: `Diseño ${list.length + 1}`, look: { ...look, style } }, ...list] });
      setBusy(false);
      if (ok) setPreset(id); else setErr("No se pudo guardar. Prueba de nuevo.");
      return;
    }
    if (locked) { goPro(); return; }
    if (!Object.keys(style).length) { setErr("Cambia la letra o los colores para guardar un diseño."); return; }
    const next = addFreeDesign(fd.designs, { id: newId(), name: `Diseño ${fd.designs.length + 1}`, style });
    if (!next) { setErr("Ya tienes 2 diseños guardados. Borra uno para guardar otro."); return; }
    if (!(await fd.save(next))) setErr("No se pudo guardar. Prueba de nuevo.");
  };
  const forget = (c: DesignChoice) => {
    const id = c.id.slice(2);
    if (c.kind === "free") fd.save(fd.designs.filter(d => d.id !== id)).then(() => undefined);
    else if (pro) saveMyProPrefs({ ...pro.prefs, presets: (pro.prefs.presets ?? []).filter(p => p.id !== id), active: pro.prefs.active === id ? undefined : pro.prefs.active }).then(() => undefined);
    if (preset === id) setPreset(undefined);
  };

  // ── The parts ──
  const now = resolvePostStyle(style, me ?? undefined), bg = now.bg.toLowerCase(), color = now.color.toLowerCase();
  /** What is on, as a post: the Feed draws it. */
  const asPost: WallPost = { id: "muestra", wallOwner: "", parentId: null, body: text.trim(), createdAt: "", likes: 0, liked: false, replies: 0, author: me ?? { ...unknownAuthor(""), handle: "tu" }, ...(attach ? { attach } : {}),
    ...(titled ? { title: title.trim() } : {}), style: { ...style, ...(lookIsEmpty(look) ? null : { pro: look }) } as PostStyle };
  const word = ((titled ? title : text).trim().split(/\s+/)[0] ?? "").slice(0, 7) || "Hola";
  const stage = peek ? (
    <div className="npw__stage npw__stage--peek">
      <div style={{ width: phone ? 230 : 280 }}><PostTile post={asPost.body || asPost.title || attach ? asPost : { ...asPost, body: "¿Qué cuentas?" }} ink="#f5f5f7" accent="#f5f5f7" wallBg="#000000" viewer={undefined} width={phone ? 230 : 280} onLike={() => {}} onOpen={() => setPeek(false)} /></div>
    </div>
  ) : (
    <div className="npw__stage">
      <PieceWriter look={look} style={style} me={me} ink="#f5f5f7" text={text} attach={attach} left={left}
        placeholder={titled ? "Aquí va todo lo que quieras contar. Se lee al entrar" : attach ? "Escribe algo, si quieres" : wallOf ? `Escribe en el muro de @${wallOf}…` : "¿Qué cuentas?"}
        inputRef={input} onText={v => { setText(v.replace(/\n{3,}/g, "\n\n")); setErr(null); }} onEnter={titled || locked ? undefined : () => void send()} onDropAttach={() => setAttach(null)}
        title={titled ? { value: title, onChange: setTitle } : undefined} />
    </div>
  );
  const any = (label: string, value: string, on: boolean, set: (c: string) => void) => !styleLocked && (
    <label className="npw__sw npw__sw--any" title="Otro color" data-on={on || undefined}><input type="color" value={value} aria-label={label} onChange={e => set(e.target.value)} /></label>
  );
  const boxColor = (c: string) => { if (styleLocked && !(FREE_COLORS_ON && FREE_BGS.includes(c))) { openPaywall("postDesign"); return; } change({ ...unboxed(look), box: tidyBox({ ...look.box, bg: undefined }) }); before.current = null; setStyle(withBoxColor(style, c)); };
  /** The letters' color as they come out on what is behind them. */
  const inkNow = style.color && !def ? now.color : def ? def.variants[av]?.ink ?? def.ink : look.frame ? look.frame.ink : now.color;
  const inks = FREE_COLORS.filter(c => def || contrast(c, bg) >= 3);
  const colors = (
    <div className="npw__rows">
      <div className="npw__row"><span className="npw__l">Caja</span><div className="npw__sws" role="group" aria-label="Color de la caja">
        {FREE_BGS.map(c => <button key={c} type="button" className="npw__sw" aria-label={c} aria-pressed={!look.frame && !look.box?.bg && bg === c} style={{ background: c }} onClick={() => boxColor(c)} />)}
        {any("Color de la caja: otro", bg, !look.frame && !look.box?.bg && !!style.bg && !FREE_BGS.includes(bg), boxColor)}
      </div></div>
      <div className="npw__row"><span className="npw__l">Texto</span><div className="npw__sws" role="group" aria-label="Color del texto">
        {inks.map(c => <button key={c} type="button" className="npw__sw npw__sw--a" aria-label={c} aria-pressed={!!style.color && color === c} style={{ color: c, background: def ? def.variants[av]?.a ?? def.a : bg }} onClick={() => dress({ ...style, color: c })}>A</button>)}
        {any("Color del texto: otro", color, !!style.color && !FREE_COLORS.includes(color), c => dress({ ...style, color: c }))}
      </div></div>
      <button type="button" className="npw__more" aria-expanded={finer} onClick={() => setFiner(!finer)}>Degradé, borde y esquinas <small>Pro</small><Ico s={16} d={finer ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></button>
      {finer && <BoxFields box={look.frame ? undefined : look.box} set={b => { before.current = null; change({ ...unboxed(look), box: b }); }} />}
    </div>
  );
  const vars = def && def.variants.length > 1 && (
    <div className="npw__vars" role="radiogroup" aria-label="Tono">
      {def.variants.map((v, i) => <button key={v.name} type="button" role="radio" aria-label={v.name} aria-checked={av === i} className="npw__var" onClick={() => change({ ...look, frame: artLook(def.id, i).frame })}><i style={{ background: v.dot }} /></button>)}
    </div>
  );
  const card = (key: string, name: string, on: boolean, go: () => void, inner: ReactNode, x?: { del?: () => void; edit?: () => void }) => (
    <div key={key} className="npw__cell">
      <button type="button" className="npw__card" aria-label={name} aria-pressed={on} onClick={go}>{inner}</button>
      {x?.del && <button type="button" className="npw__del" aria-label={`Borrar ${name}`} title="Borrar" onClick={x.del}><Ico s={13} d={CROSS} /></button>}
      {x?.edit && <button type="button" className="npw__del" aria-label={`Editar ${name}`} title="Editar" onClick={x.edit}><Ico s={14} d={PEN} /></button>}
    </div>
  );
  const sample = (node: ReactNode) => <Near className="npw__pic"><span className="npw__mini">{node}</span></Near>;
  const groups = [{ id: "all", label: "Todo" }, { id: "mine", label: "Tuyos" }, { id: "classic", label: "Clásicos" }, { id: "move", label: "Se mueven" }, ...artGroups];
  const boxPic = (b: BoxDesign) => sample(<BoxSample box={b} handle={me?.handle ?? "tu"} text={word} />);
  const classic = (b: (typeof CLASSIC)[number]) => card(b.box.id, b.name, look.frame?.id === b.box.id, () => { if (allowed({ ...unboxed(look), box: undefined, frame: b.box })) wear(b.box); }, boxPic(b.box));
  const boxes = (
    <div className="npw__rows">
      <div className="npw__chips">
        {isPro && <button type="button" className="npw__chip npw__chip--dice" onClick={luck}><Ico s={16} d="M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" />Sorpréndeme</button>}
        {groups.map(g => <button key={g.id} type="button" className="npw__chip" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>{g.label}</button>)}
      </div>
      {pro === null && <p className="npw__pro">Míralos todos. Para usarlos en tus posts, hazte Pro.</p>}
      <div className="npw__strip" key={group}>
        {group === "mine" ? card("save", "Guardar este", false, () => void saveThis(), <span aria-hidden className="npw__pic npw__pic--none"><Ico d={PLUS} />Guardar este</span>) : card("none", "Sin caja", !look.frame && !look.theme && !look.card, bare, <span aria-hidden className="npw__pic npw__pic--none"><Ico d={NONE} />Sin caja</span>)}
        {(group === "mine" || group === "all") && <>
          {myBoxes.map(b => card(b.id, "Tuya", look.frame?.id === b.id, () => wear(b), boxPic(b), { edit: () => setMaking({ box: b, mine: true }) }))}
        </>}
        {group === "mine" && mine.filter(c => c.kind !== "plain").map(c => card(c.id, c.name, c.kind === "pro" ? preset === c.id.slice(2) : JSON.stringify(c.style) === JSON.stringify(style), () => putOn(c),
          sample(<PieceSample look={c.look} text={word} style={Object.keys(c.style).length ? c.style : style} handle={me?.handle ?? "tu"} />), c.kind === "free" || isPro ? { del: () => forget(c) } : undefined))}
        {group === "classic" ? CLASSIC.map(classic) : ART_BOXES.filter(b => group === "all" || (group === "move" ? artMoves(b.id) : b.group === group)).map((b, i) => <Fragment key={b.id}>
          {card(b.id, b.name, art === b.id, () => pick(b.id), sample(
            <ArtBox id={b.id} variant={art === b.id ? av : 0} live={art === b.id}><span style={{ display: "block", minHeight: 62, fontFamily: postFontFamily(b.font), fontWeight: postFontFace(b.font).w, fontSize: 25 * postFontFace(b.font).k, lineHeight: 1.1 }}>{word}</span></ArtBox>))}
          {/* The boxes from before, among the new ones: whoever wears one finds it without looking for it. */}
          {group === "all" && i % 2 === 1 && CLASSIC[(i - 1) / 2] && classic(CLASSIC[(i - 1) / 2])}
        </Fragment>)}
      </div>
      {phone && vars}
    </div>
  );
  const font = style.font ?? "DM Sans", still = !style.fx;
  const letters = (
    <div className="npw__rows">
      <div className="npw__type">
        <FontPicker value={font} pro={isPro} open={fonts} onOpen={setFonts} onPick={f => dress({ ...style, font: f === "DM Sans" ? undefined : f })} />
        <div className="npw__sizes" role="group" aria-label="Tamaño">{POST_SIZES.map((s, i) => <button key={s} type="button" aria-pressed={(style.size ?? 15) === s} aria-label={SIZE_LABEL[s]} title={SIZE_LABEL[s]} onClick={() => dress({ ...style, size: s === 15 ? undefined : s })} style={{ fontSize: 13 + i * 4 }}>A</button>)}</div>
      </div>
      {!(fonts && phone) && <div>
        <h3 className="npw__h">Efecto</h3>
        {/* Each name does what it says, in the letter and the colors of the post. */}
        <div className="npw__fxs" role="group" aria-label="Efecto del texto" style={{ ["--fx-bg" as string]: def ? def.variants[av]?.a ?? def.a : look.frame ? look.frame.bg.a : bg, color: inkNow }}>
          <button type="button" className="npw__fx" aria-pressed={still} onClick={() => setStyle({ ...style, fx: undefined })}><span>Quieto</span></button>
          {FX.map(f => <button key={f} type="button" className="npw__fx" aria-pressed={style.fx === f} aria-label={en ? FX_LABEL_EN[f] : FX_LABEL[f]} onClick={() => dress({ ...style, fx: f })}>
            <span aria-hidden data-no-i18n="" style={{ fontFamily: postFontFamily(font), fontWeight: postFontFace(font).w, fontSize: 16 * Math.min(1.25, postFontFace(font).k) }}><PostText plain text={(en ? FX_LABEL_EN : FX_LABEL)[f]} fx={f} color={inkNow} /></span></button>)}
        </div>
      </div>}
    </div>
  );
  const blinkies: BlinkieT[] = [...deco.filter(b => !myBlinkies.some(x => x.id === b.id) && !/^t\d+$/.test(b.id)), ...myBlinkies, ...BLINKIE_TEMPLATES.map((t, i) => ({ ...t, id: `t${i}` }))];
  const extras = (
    <div className="npw__rows">
      <h3 className="npw__h">Mascotas <small>hasta {MAX_POST_PETS}</small></h3>
      <div className="npw__strip npw__strip--more" role="group" aria-label="Mascotas">
        {PETS.map(p => card(p.id, p.label, pets.some(x => x.kind === p.id), () => togglePet(p.id), <span aria-hidden className="npw__pic npw__pic--pet"><i style={{ backgroundImage: `url(${p.sheet})` }} /></span>))}
      </div>
      {pets.length > 0 && <div className="npw__chips" role="group" aria-label="Qué hacen">{PET_MODES.map(([m, l]) => <button key={m} type="button" className="npw__chip" aria-pressed={pets.every(x => (x.mode ?? "roam") === m)} onClick={() => change({ ...look, pet: undefined, pets: pets.map(x => ({ ...x, mode: m })) })}>{l}</button>)}</div>}
      <h3 className="npw__h">Blinkies <small>{deco.length}/{MAX_DECO}</small></h3>
      {look.deco && <div className="npw__chips" role="group" aria-label="Lugar y tamaño">
        {(["above", "below"] as const).map(p => <button key={p} type="button" className="npw__chip" aria-pressed={(look.deco!.place ?? "below") === p} onClick={() => setDeco({ place: p })}>{p === "above" ? "Arriba" : "Abajo"}</button>)}
        {deco.length === 1 && ([1, 2, 3] as const).map(s => <button key={s} type="button" className="npw__chip" aria-pressed={(look.deco!.size ?? 1) === s} onClick={() => setDeco({ size: s })}>{["Normal", "Grande", "Enorme"][s - 1]}</button>)}
      </div>}
      <div className="npw__blks" role="group" aria-label="Blinkies">
        <button type="button" className="npw__chip" onClick={() => setMaking({ blinkie: fromTemplate(BLINKIE_TEMPLATES[0]), mine: false })}><Ico s={15} d={PLUS} />Crear blinkie</button>
        {blinkies.map(b => <button key={b.id} type="button" className="npw__blk" aria-pressed={deco.some(x => x.id === b.id)} aria-label={b.text} onClick={() => toggleBlinkie(b)}><Blinkie b={b} scale={b.kind === "banner" ? 0.55 : 1} /></button>)}
        {deco.filter(b => !/^t\d+$/.test(b.id)).map(b => <button key={`e${b.id}`} type="button" className="npw__chip" onClick={() => setMaking({ blinkie: b, mine: true })}><Ico s={15} d={PEN} />Editar «{b.text.slice(0, 14)}»</button>)}
      </div>
    </div>
  );
  const row = { color: colors, art: boxes, font: letters, more: extras }[tab];
  const tabs = (
    <div className="npw__tabs" role="tablist" aria-label="Diseño">
      {TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="npw__tab" onClick={() => { setTab(t.id); setFonts(false); }}><Ico d={t.d} /><span>{t.label}</span></button>)}
    </div>
  );
  const seg = titles && attachFor
    ? <MlSegmented<"a" | "b"> aria-label="Tipo de post" value={titled ? "b" : "a"} onChange={v => setTitled(v === "b")} options={[{ value: "a", label: "Entero" }, { value: "b", label: "Portada" }]} className="npw__seg" />
    : null;
  const hint = seg && <p className="npw__hint">{titled ? "En el Feed se ve solo el título, la imagen o los dos. El texto se lee al entrar." : "En el Feed se ve todo lo que escribes."}</p>;
  const seen = <button type="button" className="ml-btn ml-btn--secondary npw__img" aria-pressed={peek} onClick={() => setPeek(!peek)}><Ico s={18} d={peek ? PEN : EYE} />{peek ? "Seguir escribiendo" : "Ver en el Feed"}</button>;
  const image = attachFor && !peek && <button type="button" className="ml-btn ml-btn--secondary npw__img" onClick={() => setPicking(true)}><Ico s={18} d="M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01" />Imagen</button>;
  const publish = <button type="button" className="ml-btn ml-btn--primary npw__pub" disabled={cannot} onClick={() => void send()}>{busy ? "Publicando…" : "Publicar"}</button>;
  const offer = locked && (
    <div className="npw__offer">
      <span>{def ? "Este tema es de Pro." : "Lo que elegiste es de Pro."}</span>
      <div><button type="button" className="ml-btn ml-btn--secondary" onClick={withoutPro}>{cannot ? "Quitarlo" : def ? "Publicar sin caja" : "Publicar sin eso"}</button><button type="button" className="ml-btn ml-btn--primary" onClick={goPro}>Hazte Pro</button></div>
    </div>
  );
  const said = err && <p className="npw__err" role="alert">{err}</p>;
  const label = wallOf ? "Escribir en su muro" : "Publicar";

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="npw-root" data-mnemo-ui="" data-export-skip="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
      onKeyDown={e => { e.stopPropagation(); if (e.key === "Escape" && !picking) { e.preventDefault(); if (making) setMaking(null); else close(); } }}>
      {out ? (
        <div className="npw-scrim"><p className="npw__out ml" role="status">{onSent}</p></div>
      ) : phone ? (
        <div className="npw npw--phone pstf-black ml" role="dialog" aria-modal="true" aria-label={label}>
          <header className="npw__top"><button type="button" className="npw__x" onClick={close} aria-label="Cerrar"><Ico d={CROSS} /></button>{seg ?? <b className="npw__name">{label}</b>}{locked ? <span style={{ width: 40 }} /> : publish}</header>
          <div className="npw__scroll">{hint}{stage}{said}<div className="npw__under">{image}{seen}</div></div>
          <div className="npw__panel">{offer}<div className="npw__rowbox">{row}</div>{tabs}</div>
        </div>
      ) : (
        <div className="npw-scrim" onClick={e => { if (e.target === e.currentTarget) close(); }}>
          <section className="npw npw--desk ml ml-dsocial" role="dialog" aria-modal="true" aria-label={label}>
            <div className="ml-dsocial__head" style={{ cursor: "default" }}><h2 className="ml-dsocial__title">{label}</h2><span style={{ flex: 1 }} /><button type="button" className="ml-win__close" onClick={close} aria-label="Cerrar"><Ico s={12} d={CROSS} /></button></div>
            <div className="ml-dsocial__body pstf-black npw__two">
              <div className="npw__left">{seg}{hint}<div className="npw__scroll">{stage}</div>{said}<div className="npw__under">{image}{seen}<span style={{ flex: 1 }} />{!locked && publish}</div></div>
              <div className="npw__right">{tabs}<div className="npw__scroll">{row}</div>{tab === "art" && vars}{offer}</div>
            </div>
          </section>
        </div>
      )}
      {making && (
        <div className="npw-scrim npw-scrim--make" onClick={e => { if (e.target === e.currentTarget) setMaking(null); }}>
          <section className="npw__make" role="dialog" aria-modal="true" aria-label={"box" in making ? "Tu caja" : "Tu blinkie"}>
            {"box" in making
              ? <BoxMaker start={making.box} handle={me?.handle ?? "tu"} onSave={saveBox} onCancel={() => setMaking(null)} onDelete={making.mine ? () => dropBox(making.box.id) : undefined} />
              : <BlinkieMaker start={making.blinkie} onSave={saveBlinkie} onCancel={() => setMaking(null)} onDelete={making.mine ? () => dropBlinkie(making.blinkie.id) : undefined} />}
          </section>
        </div>
      )}
      {picking && attachFor && <AttachPicker viewer={attachFor} onClose={() => setPicking(false)} onPick={a => { setAttach(a); setPicking(false); }} />}
    </div>, document.body);
}
