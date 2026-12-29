"use client";
/**
 * Lo que tiene un post mientras se escribe (2026-12-27): the words, the picture and what it wears, with the rules of each
 * account. The writer (QuickPost.tsx) shows it, its panels (PostPanels.tsx) change it.
 * What is Pro goes on for anybody, to see it; publishing or keeping it is what asks for Pro (`offer`), and the database
 * decides: it stamps each post with the design saved in the author's Pro prefs, saved right before the post goes out.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { openPaywall, paywallHere } from "@/components/pro/Paywall";
import { tidyBox } from "./BoxFields";
import type { AttachChoice } from "@/components/feed/Fragments";
import { useApplyDesignDraft } from "@/hooks/useDesignDraft";
import { useFreeDesigns, useMe, usePostStyle } from "@/hooks/useWall";
import { artBox, artLook, type ArtId } from "@/lib/artBoxes";
import { addFreeDesign, newDesigns, proPartsOf, DESIGN_DRAFT_KEY, FREE_DESIGNS_MAX, NEW_DESIGN } from "@/lib/postDesign";
import { clearPostDraft, keepPostDraft, readPostDraft } from "@/lib/postDraft";
import { postRefused } from "@/lib/postImages";
import { shellToast } from "@/components/os/ShellToast";
import { cleanMarks, tidyMarked, type PostMark } from "@/lib/postMarks";
import { keepWorn, lastWasPlain, quickStyles, readWorn, type Worn } from "@/lib/postWorn";
import { useMyPro, useMyPremium, limitsOf, saveMyProPrefs, effectsLockedForMe, postDesignLockedForMe, lookIsEmpty, newId, MAX_SAVED, type PostLook } from "@/lib/pro";
import { FREE_BGS, FREE_COLORS_ON, LONG_MAX, TITLES_ON, cleanPostStyle, freeStyleOf, postLength, resolvePostStyle, styleNeedsPremium, withBoxColor, type PostStyle } from "@/lib/wall";

export const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };
export const tidy = (l: PostLook): PostLook => Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined)) as PostLook;
const same = (a: PostLook, b: PostLook) => JSON.stringify(tidy(strip(a))) === JSON.stringify(tidy(strip(b)));
export const unboxed = (l: PostLook): PostLook => ({ ...l, frame: undefined, theme: undefined, card: undefined });

export interface WriterStart { attach?: AttachChoice; look?: PostLook; title?: string; text?: string; style?: PostStyle }
export interface WriterTo {
  /** Publishes; what comes back is the error to show (null = published). */
  onSend: (body: string, style: PostStyle, attach: AttachChoice | null, title?: string) => Promise<string | null>;
  /** Me, when it goes on my own wall: pictures from MyBoard, a title, and what I leave half written is kept. */
  attachFor?: string | null;
}

export type PostWriter = ReturnType<typeof usePostWriter>;
export function usePostWriter({ onSend, attachFor, start, titles = TITLES_ON }: WriterTo & { start?: WriterStart; titles?: boolean }) {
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
  // A post on my own wall has its title, unless it is a picture.
  const titled = titles && !!attachFor;
  const [title, setTitle] = useState(start?.title ?? kept.current?.title ?? "");
  const [text, setWords] = useState(start?.text ?? kept.current?.text ?? "");
  const [attach, setAttach] = useState<AttachChoice | null>(start?.attach ?? null);
  // A picture still going up when it was chosen: ready while the person writes, or out with its reason (also if its check says no before publishing).
  useEffect(() => {
    if (!attach?.coming && !attach?.checked) return;
    let on = true;
    const { coming, checked, ...a } = attach;
    const drop = (e: Error) => { if (on) { setAttach(null); setErr(e.message); } };
    if (coming) coming.then(got => { if (on) setAttach({ ...a, key: got.key, checked: got.checked }); }, drop); else checked!.catch(drop);
    return () => { on = false; };
  }, [attach]);
  const [look, setLook] = useState<PostLook>(start?.look ?? {});
  /** The saved design it came from, while nothing changes. */
  const [preset, setPreset] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [out, setOut] = useState(false);
  /** Something was chosen by hand: what arrives late (my plan, a design kept from before paying) no longer changes it. */
  const touched = useRef(!!start);
  const style = ps.style, setStyle = (s: PostStyle) => { touched.current = true; ps.setStyle(cleanPostStyle(s)); };
  /** Words made bigger, painted or highlighted. */
  const [marks, setMarks] = useState<PostMark[]>(() => cleanMarks(kept.current?.marks, kept.current?.text.length ?? 0));
  const setText = (v: string, m: PostMark[] = marks) => {
    // Lines left empty go when it is published if there are marks (they count letters), now if not.
    setWords(m.length ? v : v.replace(/\n{3,}/g, "\n\n")); setMarks(m); setErr(null);
  };

  const begun = useRef(false);
  // It opens with the design I publish with (Pro), its letter and colors included.
  useEffect(() => {
    if (!begun.current) { if (start?.style) ps.setStyle(start.style); else if (!start && lastWasPlain()) ps.setStyle({}); }
    begun.current = true;
    if (touched.current || !pro) return;
    // Everybody with Pro starts again with the new styles (2026-12-28): the design from before stays in their prefs, off.
    if (!pro.prefs.saved) { ps.setStyle({}); return; }
    if (pro.prefs.plain) return;
    setLook(strip(pro.prefs.look));
    setPreset(pro.prefs.active);
    const own = pro.prefs.saved.find(x => x.id === pro.prefs.active)?.look.style;
    if (own) ps.setStyle(cleanPostStyle(own as PostStyle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro]);

  // ── What it wears ──
  const art = look.frame?.art, av = look.frame?.av ?? 0, def = art ? artBox(art) : null;
  /** Being tried on: it has something Pro and I do not. */
  const locked = pro === null && proPartsOf(look).length > 0;
  /** The letters it had before trying a theme on: they come back when it goes. */
  const before = useRef<PostStyle | null>(null);
  const change = (l: PostLook) => { touched.current = true; setLook(tidy(l)); setPreset(undefined); setErr(null); };
  const back = () => { if (before.current) { setStyle(before.current); before.current = null; } };
  const bare = () => { change(unboxed(look)); back(); };
  /** Trying is over: only what this account can publish stays. */
  const quit = () => { change({}); back(); };
  const wear = (frame: PostLook["frame"], font?: string) => {
    if (!look.frame) before.current = style;
    change({ ...unboxed(look), box: undefined, frame });
    // A theme brings its letter; its own ink reads on it, so the text's color starts from there.
    setStyle({ fx: style.fx, size: style.size, font: font ?? style.font });
  };
  /** Using what is being tried on: the paywall. It puts itself on if they come back with Pro; the words wait too. */
  const offer = (why: "themes" | "myboard" = "themes") => {
    if (why === "themes") try { localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ look, style, at: Date.now() })); } catch { /* sin almacenamiento */ }
    if (attachFor) keepPostDraft({ title: titled ? title : "", text, marks });
    if (paywallHere()) openPaywall(why); else window.location.href = `/store?from=${why}&plan=pro`;
  };
  const pick = (id: ArtId, v = 0) => wear(artLook(id, v).frame, artBox(id)!.font);
  /** Letter, colors, size and animation, with what each account can use. */
  const dress = (s: PostStyle) => {
    const n = cleanPostStyle(s);
    // With a theme being tried on, its letter is part of the trial: colors can be tried too.
    const trial = locked && !!look.frame && n.font === style.font;
    if (styleLocked && !trial && styleNeedsPremium(n)) { openPaywall("postDesign"); return; }
    if (n.fx && n.fx !== style.fx && fxLocked) { openPaywall("effects"); return; }
    setStyle(n);
  };
  const boxColor = (c: string) => {
    if (styleLocked && !(FREE_COLORS_ON && FREE_BGS.includes(c))) { openPaywall("postDesign"); return; }
    change({ ...unboxed(look), box: tidyBox({ ...look.box, bg: undefined }) }); before.current = null; setStyle(withBoxColor(style, c));
  };

  // ── What I wore before and what I saved: one tap and it is on ──
  const [worn, setWorn] = useState<Worn[]>(readWorn);
  /** Up to three of mine: with Pro the whole design, without it letter and colors. */
  const saved = useMemo((): (Worn & { id: string })[] => (isPro ? (pro?.prefs.saved ?? []).map(({ id, look: { style: st, ...l } }) => ({ id, look: l, style: cleanPostStyle(st as PostStyle) }))
    : newDesigns(fd.designs).map(d => ({ id: d.id, look: {}, style: d.style }))), [isPro, pro, fd.designs]);
  const savedMax = isPro ? MAX_SAVED : FREE_DESIGNS_MAX;
  const quick = useMemo(() => quickStyles({ worn, saved, isPro, styleLocked, fxLocked }), [worn, saved, isPro, styleLocked, fxLocked]);
  const save = async () => {
    setErr(null);
    if (locked) { offer(); return; }
    if (styleLocked) { openPaywall("postDesign"); return; }
    if (lookIsEmpty(look) && !Object.keys(style).length) { setErr("Ponle un estilo al post y guárdalo aquí."); return; }
    const id = isPro ? newId() : NEW_DESIGN + newId();
    setBusy(true);
    let ok = false;
    if (pro) ok = await saveMyProPrefs({ ...pro.prefs, saved: [...(pro.prefs.saved ?? []), { id, name: "Guardado", look: { ...look, style } }] });
    else { const next = addFreeDesign(newDesigns(fd.designs), { id, name: "Guardado", style }); ok = !!next && await fd.save(next); }
    setBusy(false);
    if (ok) setPreset(id); else setErr("No se pudo guardar. Prueba de nuevo.");
  };
  const forget = (id: string) => {
    if (preset === id) setPreset(undefined);
    (pro ? saveMyProPrefs({ ...pro.prefs, saved: (pro.prefs.saved ?? []).filter(p => p.id !== id), active: pro.prefs.active === id ? undefined : pro.prefs.active }) : fd.save(newDesigns(fd.designs).filter(d => d.id !== id)))
      .then(ok => { if (!ok) setErr("No se pudo borrar. Prueba de nuevo."); });
  };
  /** All of it, letter and colors included: what it had goes. */
  const wearAll = (w: Worn, from?: string) => { before.current = w.look.frame ? before.current ?? style : null; setStyle(w.style); change(w.look); if (from) setPreset(from); };

  // ── Out it goes ──
  /** With a picture the title is up to them: without one it goes as a picture (and its words, if any). */
  const named = titled && !(attach && !title.trim());
  const max = named ? LONG_MAX : limitsOf(pro?.tier).postChars;
  const left = max - postLength(text);
  const cannot = busy || left < 0 || pro === undefined || (named ? !title.trim() : !text.trim() && !attach);
  /** True = published. */
  const send = async (): Promise<boolean> => {
    if (cannot || out) return false;
    if (locked) { offer(); return false; }
    const l = look, s = style;
    setBusy(true); setErr(null);
    let pic = attach;
    if (pic?.coming) {
      try { const { coming, ...a } = pic, got = await coming; pic = { ...a, key: got.key, checked: got.checked }; } catch { setBusy(false); return false; }
    }
    // The database dresses the post with what my prefs say at that moment.
    if (pro) {
      const plain = lookIsEmpty(l);
      if (plain ? !pro.prefs.plain && !lookIsEmpty(strip(pro.prefs.look)) : !!pro.prefs.plain || !same(l, pro.prefs.look ?? {}) || pro.prefs.active !== preset) {
        const ok = await saveMyProPrefs(plain ? { ...pro.prefs, saved: pro.prefs.saved ?? [], plain: true } : { ...pro.prefs, saved: pro.prefs.saved ?? [], plain: undefined, active: preset, look: l });
        if (!ok) { setBusy(false); setErr("No se pudo guardar el diseño. Prueba de nuevo."); return false; }
      }
    }
    // What this account cannot use stays out (the database would leave it out anyway).
    const st = styleLocked ? (FREE_COLORS_ON ? freeStyleOf(s) : {}) : s;
    const said = tidyMarked(text, named ? [] : marks);
    const e = await onSend(said.text, said.marks.length ? { ...st, m: said.marks } : st, attachFor ? pic : null, named ? title.trim().replace(/\s+/g, " ") : undefined);
    setBusy(false);
    if (e) { setErr(e); return false; }
    ps.remember(st);
    setWorn(keepWorn({ look: isPro ? tidy(l) : {}, style: st }));
    if (attachFor) clearPostDraft();
    // It is out, only for them until its picture passes. If it does not, the server deletes it: the words come back to try with another one.
    if (pic?.checked) {
      const key = pic.key, draft = { title: titled ? title : "", text, marks };
      pic.checked.catch(() => { if (!readPostDraft()) keepPostDraft(draft); postRefused(key); shellToast("Tu post no salió: la imagen no pasó la revisión. Guardamos lo que escribiste.", { label: "Entendido", run: () => {} }); });
    }
    setOut(true);
    return true;
  };
  /** Closing: a letter that was only being tried goes back, and the words wait. */
  const leave = () => { if (before.current) ps.setStyle(before.current); if (attachFor && !out && !start) keepPostDraft({ title: titled ? title : "", text, marks }); };

  return { me, pro, isPro, styleLocked, titled, named, title, setTitle, text, setText, marks, attach, setAttach, look, busy, err, setErr, out,
    style, setStyle, art, av, def, locked, before, change, bare, quit, offer, wear, pick, dress, boxColor, quick, saved, savedMax, save, forget, wearAll, left, cannot, send, leave,
    now: resolvePostStyle(style) };
}
