"use client";
/**
 * Lo que tiene un post mientras se escribe (2026-12-27): the words, the picture and what it wears, with the rules of each
 * account. One of these serves the quick writer (QuickPost.tsx) and «Más diseño» (NewPost.tsx): going from one to the
 * other changes the screen, never the post.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { openPaywall, paywallHere } from "@/components/pro/Paywall";
import { tidyBox } from "./BoxFields";
import type { AttachChoice } from "@/components/feed/Fragments";
import { useApplyDesignDraft } from "@/hooks/useDesignDraft";
import { useFreeDesigns, useMe, usePostStyle } from "@/hooks/useWall";
import { artBox, artLook, type ArtId } from "@/lib/artBoxes";
import { designChoices, proPartsOf, DESIGN_DRAFT_KEY, type DesignChoice } from "@/lib/postDesign";
import { clearPostDraft, keepPostDraft, readPostDraft } from "@/lib/postDraft";
import { cleanMarks, tidyMarked, type PostMark } from "@/lib/postMarks";
import { keepWorn, lastWasPlain, quickStyles, readWorn, type Worn } from "@/lib/postWorn";
import { useMyPro, useMyPremium, limitsOf, saveMyProPrefs, effectsLockedForMe, postDesignLockedForMe, lookIsEmpty, type PostLook } from "@/lib/pro";
import { FREE_BGS, FREE_COLORS_ON, LONG_MAX, TITLES_ON, cleanPostStyle, freeStyleOf, postLength, resolvePostStyle, styleNeedsPremium, withBoxColor, type PostStyle } from "@/lib/wall";

export const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };
export const tidy = (l: PostLook): PostLook => Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined)) as PostLook;
const same = (a: PostLook, b: PostLook) => JSON.stringify(tidy(strip(a))) === JSON.stringify(tidy(strip(b)));
export const unboxed = (l: PostLook): PostLook => ({ ...l, frame: undefined, theme: undefined, card: undefined });

export interface WriterStart { look?: PostLook; titled?: boolean; title?: string; text?: string; style?: PostStyle }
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
  const [titled, setTitled] = useState(titles && !!(start?.titled ?? kept.current?.title));
  const [title, setTitle] = useState(start?.title ?? kept.current?.title ?? "");
  const [text, setWords] = useState(start?.text ?? kept.current?.text ?? "");
  const [attach, setAttach] = useState<AttachChoice | null>(null);
  const [look, setLook] = useState<PostLook>(start?.look ?? {});
  /** The saved design it came from, while nothing changes. */
  const [preset, setPreset] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [out, setOut] = useState(false);
  /** The same, for who asks right after `send` (before drawing again). */
  const sent = useRef(false);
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
    if (touched.current || !pro || pro.prefs.plain) return;
    setLook(strip(pro.prefs.look));
    setPreset(pro.prefs.active);
    const own = pro.prefs.presets?.find(x => x.id === pro.prefs.active)?.look.style;
    if (own) ps.setStyle(cleanPostStyle(own as PostStyle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro]);

  // ── What it wears ──
  const art = look.frame?.art, av = look.frame?.av ?? 0, def = art ? artBox(art) : null;
  const locked = pro === null && proPartsOf(look).length > 0;
  /** The letters it had before trying a theme on: they come back with «Sin caja». */
  const before = useRef<PostStyle | null>(null);
  const change = (l: PostLook) => { touched.current = true; setLook(tidy(l)); setPreset(undefined); setErr(null); };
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
  /** Letter, colors, size and animation, with what each account can use. */
  const dress = (s: PostStyle) => {
    const n = cleanPostStyle(s);
    if (styleLocked && styleNeedsPremium(n)) { openPaywall("postDesign"); return; }
    if (n.fx && fxLocked) { openPaywall("effects"); return; }
    setStyle(n);
  };
  const boxColor = (c: string) => {
    if (styleLocked && !(FREE_COLORS_ON && FREE_BGS.includes(c))) { openPaywall("postDesign"); return; }
    change({ ...unboxed(look), box: tidyBox({ ...look.box, bg: undefined }) }); before.current = null; setStyle(withBoxColor(style, c));
  };

  // ── What I wore before and what I saved: one tap and it is on ──
  const [worn, setWorn] = useState<Worn[]>(readWorn);
  const { mine } = designChoices({ isPro, prefs: pro?.prefs, free: fd.designs, templates: [] });
  const quick = useMemo(() => quickStyles({ worn, recent: ps.recent, saved: mine.filter(c => c.kind !== "plain"), isPro, styleLocked, fxLocked }),
    [worn, ps.recent, fd.designs, pro, styleLocked, fxLocked]); // eslint-disable-line react-hooks/exhaustive-deps
  const putOn = (c: DesignChoice) => {
    if (Object.keys(c.style).length) { if (styleLocked && styleNeedsPremium(c.style)) { openPaywall("postDesign"); return; } setStyle(c.style); }
    change(c.look);
    if (c.kind === "pro") setPreset(c.id.slice(2));
  };
  /** All of it, letter and colors included: what it had goes. */
  const wearAll = (w: Worn, saved?: string) => { before.current = null; setStyle(w.style); change(w.look); if (saved) setPreset(saved); };

  // ── Out it goes ──
  const max = titled ? LONG_MAX : limitsOf(pro?.tier).postChars;
  const left = max - postLength(text);
  const cannot = busy || left < 0 || pro === undefined || (!text.trim() && !attach) || (titled && !title.trim() && !attach);
  /** True = published. */
  const send = async (l = look, s = style): Promise<boolean> => {
    if (cannot || out) return false;
    setBusy(true); setErr(null);
    // The database dresses the post with what my prefs say at that moment.
    if (pro) {
      const plain = lookIsEmpty(l);
      if (plain ? !pro.prefs.plain && !lookIsEmpty(strip(pro.prefs.look)) : !!pro.prefs.plain || !same(l, pro.prefs.look ?? {}) || pro.prefs.active !== preset) {
        const ok = await saveMyProPrefs(plain ? { ...pro.prefs, plain: true } : { ...pro.prefs, plain: undefined, active: preset, look: l });
        if (!ok) { setBusy(false); setErr("No se pudo guardar el diseño. Prueba de nuevo."); return false; }
      }
    }
    // What this account cannot use stays out (the database would leave it out anyway).
    const st = styleLocked ? (FREE_COLORS_ON ? freeStyleOf(s) : {}) : s;
    const said = tidyMarked(text, titled ? [] : marks);
    const e = await onSend(said.text, said.marks.length ? { ...st, m: said.marks } : st, attachFor ? attach : null, titled ? title.trim().replace(/\s+/g, " ") : undefined);
    setBusy(false);
    if (e) { setErr(e); return false; }
    ps.remember(st);
    setWorn(keepWorn({ look: isPro ? tidy(l) : {}, style: st }));
    if (attachFor) clearPostDraft();
    sent.current = true; setOut(true);
    return true;
  };
  /** Closing: a letter that was only being tried goes back, and the words wait. */
  const leave = () => { if (before.current) ps.setStyle(before.current); if (attachFor && !out && !start) keepPostDraft({ title: titled ? title : "", text, marks }); };

  return { me, pro, isPro, fd, styleLocked, fxLocked, titled, setTitled, title, setTitle, text, setText, marks, attach, setAttach, look, preset, setPreset, busy, setBusy, err, setErr, out, sent,
    style, setStyle, art, av, def, locked, before, change, bare, wear, allowed, pick, dress, boxColor, quick, mine, putOn, wearAll, left, cannot, send, leave,
    now: resolvePostStyle(style, me ?? undefined) };
}
