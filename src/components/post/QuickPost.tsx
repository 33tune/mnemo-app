"use client";
/**
 * Publicar rápido (2026-12-27): the bar «¿Qué cuentas?» grows right where it is and you write on the piece itself, already
 * dressed as last time. One row under it: Estilos (the last ones, one tap) · Imagen · Color · Letra · Efecto · Más diseño;
 * each opens one strip there, never over the words. The whole screen of choices (NewPost.tsx) is only «Más diseño».
 * On a phone the row sits on top of the keyboard. `sheet`: a small box of its own, for where there is no bar (the Dock)
 * or no room for it (the Muro on a phone, a small widget).
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { PieceSample } from "@/components/pro/PieceSample";
import { FX_LABEL, FX_LABEL_EN, PostText, useCss as usePostCss } from "@/components/wall/PostText";
import { AttachPicker } from "@/components/feed/Fragments";
import { usePhoneLayout } from "@/hooks/usePhoneLayout";
import { useLang } from "@/lib/i18n/useLang";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { postFontFace } from "@/lib/postFonts";
import { MARKS_ON, MAX_MARKS, cleanMarks, putMark, wordAt, wornAt, type MarkSet } from "@/lib/postMarks";
import { wornKey } from "@/lib/postWorn";
import { FREE_BGS, FREE_COLORS, POST_SIZES, contrast, postFontFamily, type PostFx } from "@/lib/wall";
import NewPost from "./NewPost";
import { fieldOf, putSel, readSel } from "./MarkField";
import { PieceWriter } from "./PieceWriter";
import { lettersFor } from "./FontPicker";
import { usePostWriter, type WriterTo } from "./usePostWriter";

type Strip = "styles" | "color" | "font" | "fx";
const FX: PostFx[] = ["glow", "shimmer", "rainbow", "bounce", "wave", "shake"];
const SIZE_LABEL = { 12: "Chica", 15: "Normal", 18: "Grande" } as const;
const Ico = ({ d, s = 21 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const D = {
  styles: "M4 5h7v6H4zM14 5h6v10h-6zM4 14h7v5H4zM14 18h6", image: "M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01",
  color: "M12 3a9 9 0 1 0 0 18c1.6 0 2-1 1.5-2.2-.6-1.4.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10ZM7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01",
  font: "M4 19 9.5 5h1L16 19M6 14.5h8M17 12.5c3-1.500 4.500 0 4.500 2V19M21.500 15.500c-5 0-5 3.500-2 3.500 1 0 2-.8 2-1.500",
  fx: "M3 14c2.500-6 4.500-6 6 0s3.500 6 6 0 3.500-5 6-1", more: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5", close: "M6 6l12 12M18 6 6 18",
};

/** What the keyboard of a phone covers, straight to the CSS: `--kb` from the bottom, `--vvh` what is left to see. */
function useKeyboard(on: boolean, ...refs: React.RefObject<HTMLElement | null>[]) {
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    if (!on || !vv) return;
    let raf = 0;
    const put = () => {
      raf = 0;
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      for (const r of refs) { r.current?.style.setProperty("--kb", `${kb}px`); r.current?.style.setProperty("--vvh", `${Math.round(vv.height)}px`); if (r.current) r.current.dataset.kb = kb > 60 ? "1" : ""; }
    };
    const later = () => { raf ||= requestAnimationFrame(put); };
    put();
    vv.addEventListener("resize", later); vv.addEventListener("scroll", later);
    return () => { cancelAnimationFrame(raf); vv.removeEventListener("resize", later); vv.removeEventListener("scroll", later); };
  }); // every render: the row under the keyboard comes and goes
}

export default function QuickPost({ onSend, attachFor, wallOf, onClose, onSent, sheet, asleep, words: canMark = MARKS_ON }: WriterTo & {
  /** /dev/feed: marked words before the database keeps them. */
  words?: boolean;
  onClose: () => void;
  /** Said for a moment once it is out, for the places that do not show the new post. */
  onSent?: string;
  /** Whose wall, when it is somebody else's. */
  wallOf?: string;
  sheet?: boolean;
  /** Something is open over it: the row of a phone, which floats, waits. */
  asleep?: boolean;
}) {
  usePostCss();
  const phone = usePhoneLayout(), en = useLang() === "en";
  const w = usePostWriter({ onSend, attachFor });
  const { style, look, text, now, def, av, dress } = w;
  const [strip, setStrip] = useState<Strip | null>("styles");
  const [paint, setPaint] = useState<"box" | "text">("box");
  const [picking, setPicking] = useState(false);
  const [big, setBig] = useState(false);
  const input = useRef<HTMLElement>(null), root = useRef<HTMLDivElement>(null), float = useRef<HTMLDivElement>(null);
  const floats = phone && !sheet;
  const [seen, setSeen] = useState(true);
  // The tap that opened it also opens the keyboard: that only works inside the same tap (see openWriter in the callers).
  useLayoutEffect(() => { putSel(input.current, w.text.length); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!floats || !root.current) return;
    const io = new IntersectionObserver(e => setSeen(e[e.length - 1].isIntersecting));
    io.observe(root.current);
    return () => io.disconnect();
  }, [floats]);
  useKeyboard(phone, root, float);

  const close = () => { w.leave(); onClose(); };
  const send = async () => {
    // Something Pro came back from «Más diseño» without Pro: the offer, and publishing without it, are there.
    if (w.locked) { setBig(true); return; }
    if (!await w.send()) return;
    if (onSent) window.setTimeout(onClose, 1100); else onClose();
  };
  const tool = (s: Strip) => {
    // With a part selected, a choice of the row is about the whole post again.
    if (part) { putSel(fieldOf(root.current), part.e); setSel(null); setStrip(s); } else setStrip(x => (x === s ? null : s));
  };

  // ── A part of the text: select it (or tap «Palabra») and the strip is about it ──
  const [sel, setSel] = useState<{ s: number; e: number } | null>(null);
  const [ink, setInk] = useState<"c" | "h">("c");
  useEffect(() => {
    if (!canMark) return;
    const on = () => {
      const f = fieldOf(root.current);
      if (!f || document.activeElement !== f) return;
      const r = readSel(f);
      setSel(old => (!r || r.e <= r.s ? null : old && old.s === r.s && old.e === r.e ? old : r));
    };
    document.addEventListener("selectionchange", on);
    const el = root.current;
    el?.addEventListener("select", on, true); el?.addEventListener("keyup", on); el?.addEventListener("pointerup", on);
    return () => { document.removeEventListener("selectionchange", on); el?.removeEventListener("select", on, true); el?.removeEventListener("keyup", on); el?.removeEventListener("pointerup", on); };
  }, [canMark]);
  const part = canMark && sel && sel.e <= text.length && text.slice(sel.s, sel.e).trim() ? sel : null;
  const has = part ? wornAt(w.marks, part.s, part.e) : {};
  const mark = (set: MarkSet) => {
    if (!part) return;
    const next = putMark(w.marks, part.s, part.e, set);
    if (cleanMarks(next, text.length).length < next.length) { w.setErr(`Hasta ${MAX_MARKS} partes marcadas por post.`); return; }
    // The box may be another one now (a textarea cannot have two sizes): the selection goes with it, in the same tap.
    flushSync(() => w.setText(text, next));
    putSel(fieldOf(root.current), part.s, part.e);
  };
  const oneWord = () => {
    const at = wordAt(text, readSel(fieldOf(root.current))?.e ?? text.length);
    if (at) { putSel(fieldOf(root.current), ...at); setSel({ s: at[0], e: at[1] }); } else input.current?.focus({ preventScroll: true });
  };

  // ── The strips ──
  const word = (text.trim().split(/\s+/)[0] ?? "").slice(0, 7) || "Hola", on = wornKey({ look, style }), handle = w.me?.handle ?? "tu";
  const styles = useMemo(() => strip === "styles" && w.quick.map(q => (
    <button key={q.id} type="button" className="qp__style" aria-label={q.name} title={q.name} aria-pressed={wornKey(q) === on} onClick={() => w.wearAll(q, q.saved)}>
      <span aria-hidden className="qp__pic"><span className="npw__mini"><PieceSample look={q.look} style={q.style} text={word} handle={handle} bare /></span></span>
    </button>
  )), [strip, w.quick, on, word, handle]); // eslint-disable-line react-hooks/exhaustive-deps
  const bg = now.bg.toLowerCase(), color = now.color.toLowerCase(), behind = def ? def.variants[av]?.a ?? def.a : look.frame ? look.frame.bg.a : bg;
  const any = (label: string, value: string, picked: boolean, set: (c: string) => void) => !w.styleLocked && (
    <label className="npw__sw npw__sw--any" title="Otro color" data-on={picked || undefined}><input type="color" value={value} aria-label={label} onChange={e => set(e.target.value)} /></label>
  );
  const font = style.font ?? "DM Sans";
  const letters = lettersFor(w.isPro, font);
  useEffect(() => { if (strip === "font") letters.forEach(([k]) => { if (isGothic(k)) ensureFont(k); }); }, [strip]); // eslint-disable-line react-hooks/exhaustive-deps
  const free = (list: string[], k: "c" | "h") => list.map(c => (
    <button key={c} type="button" className={`npw__sw${k === "c" ? " npw__sw--a" : ""}`} aria-label={c} aria-pressed={has[k] === c} style={k === "c" ? { color: c, background: behind } : { background: c }} onClick={() => mark({ [k]: has[k] === c ? undefined : c })}>{k === "c" ? "A" : null}</button>
  ));
  const partStrip = part && <>
    <button type="button" className="qp__chip" aria-pressed={!!has.b} onClick={() => mark({ b: has.b ? undefined : 1 })}><b className="qp__big" aria-hidden>A<sup>+</sup></b>Más grande</button>
    <span className="qp__seg" role="radiogroup" aria-label="Qué se pinta">
      {([["c", "Color"], ["h", "Resaltado"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={ink === k} onClick={() => setInk(k)}>{l}</button>)}
    </span>
    {(has.b || has.c || has.h) && <button type="button" className="qp__chip" onClick={() => mark({ b: undefined, c: undefined, h: undefined })}>Quitar</button>}
    {ink === "c" ? free(FREE_COLORS.filter(c => def || contrast(c, behind) >= 3), "c") : free(FREE_BGS, "h")}
  </>;
  const strips: Record<Strip, React.ReactNode> = {
    styles,
    color: strip === "color" && <>
      <span className="qp__seg" role="radiogroup" aria-label="Qué se pinta">
        {([["box", "Caja"], ["text", "Texto"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={paint === k} onClick={() => setPaint(k)}>{l}</button>)}
        {canMark && <button type="button" role="radio" aria-checked={false} disabled={!text.trim()} onClick={oneWord}>Palabra</button>}
      </span>
      {paint === "box" ? <>
        {FREE_BGS.map(c => <button key={c} type="button" className="npw__sw" aria-label={c} aria-pressed={!look.frame && !look.box?.bg && bg === c} style={{ background: c }} onClick={() => w.boxColor(c)} />)}
        {any("Color de la caja: otro", bg, !look.frame && !look.box?.bg && !!style.bg && !FREE_BGS.includes(bg), w.boxColor)}
      </> : <>
        {FREE_COLORS.filter(c => def || contrast(c, behind) >= 3).map(c => <button key={c} type="button" className="npw__sw npw__sw--a" aria-label={c} aria-pressed={!!style.color && color === c} style={{ color: c, background: behind }} onClick={() => dress({ ...style, color: c })}>A</button>)}
        {any("Color del texto: otro", color, !!style.color && !FREE_COLORS.includes(color), c => dress({ ...style, color: c }))}
      </>}
    </>,
    font: strip === "font" && <>
      <span className="qp__seg" role="group" aria-label="Tamaño">
        {POST_SIZES.map((s, i) => <button key={s} type="button" aria-pressed={(style.size ?? 15) === s} aria-label={SIZE_LABEL[s]} title={SIZE_LABEL[s]} style={{ fontSize: 12 + i * 4 }} onClick={() => dress({ ...style, size: s === 15 ? undefined : s })}>A</button>)}
      </span>
      {letters.map(([k, name]) => (
        <button key={k} type="button" className="qp__chip" aria-pressed={k === font} onClick={() => dress({ ...style, font: k === "DM Sans" ? undefined : k })}
          style={{ fontFamily: postFontFamily(k), fontWeight: postFontFace(k).w, fontSize: 16 * Math.min(1.25, postFontFace(k).k) }}>{name}</button>
      ))}
    </>,
    fx: strip === "fx" && <>
      <button type="button" className="qp__chip" aria-pressed={!style.fx} onClick={() => w.setStyle({ ...style, fx: undefined })}>Quieto</button>
      {FX.map(f => (
        <button key={f} type="button" className="qp__chip" aria-pressed={style.fx === f} aria-label={en ? FX_LABEL_EN[f] : FX_LABEL[f]} onClick={() => dress({ ...style, fx: f })}>
          <span aria-hidden data-no-i18n=""><PostText plain text={(en ? FX_LABEL_EN : FX_LABEL)[f]} fx={f} color="#f5f5f7" /></span>
        </button>
      ))}
    </>,
  };

  // A theme draws the box anew: the caret goes to the new one, where it was.
  const held = useRef<{ s: number; e: number } | null>(null);
  useLayoutEffect(() => { if (held.current && !big && !picking && document.activeElement === document.body) putSel(fieldOf(root.current), held.current.s, held.current.e); });

  // ── The row ──
  const act = (icon: keyof typeof D, label: string, go: () => void, open?: boolean) => (
    <button type="button" className="qp__tool" aria-expanded={open} onClick={go}><Ico d={D[icon]} /><span>{label}</span></button>
  );
  const publish = <button type="button" className="ml-btn ml-btn--primary qp__pub" title="Ctrl + Enter" disabled={w.cannot} onClick={() => void send()}>{w.busy ? "Publicando…" : "Publicar"}</button>;
  // The words keep the caret (and a phone its keyboard) while something is chosen here.
  const hold = (e: React.MouseEvent) => {
    e.stopPropagation();
    const f = fieldOf(root.current);
    held.current = f && document.activeElement === f ? readSel(f) : null;
    if (!(e.target as Element).closest("input,label")) e.preventDefault();
  };
  const row = (
    <div ref={float} className={`qp__bar${floats ? " qp__bar--float npw pstf-black ml" : ""}`} data-mnemo-ui="" data-export-skip="" onMouseDown={hold} onClick={() => window.setTimeout(() => { held.current = null; }, 60)} onPointerDown={e => e.stopPropagation()}>
      {partStrip ? <div key="part" className="qp__strip" role="group" aria-label="Lo que seleccionaste">{partStrip}</div>
        : strip && <div key={strip === "color" ? strip + paint : strip} className="qp__strip" role="group" aria-label={{ styles: "Estilos", color: "Color", font: "Letra", fx: "Efecto" }[strip]}>{strips[strip]}</div>}
      <div className="qp__row">
        {act("styles", "Estilos", () => tool("styles"), !part && strip === "styles")}
        {attachFor && act("image", "Imagen", () => setPicking(true))}
        {act("color", "Color", () => tool("color"), !part && strip === "color")}
        {act("font", "Letra", () => tool("font"), !part && strip === "font")}
        {act("fx", "Efecto", () => tool("fx"), !part && strip === "fx")}
        {act("more", "Más diseño", () => setBig(true))}
        <span className="qp__end"><button type="button" className="ml-btn ml-btn--secondary" onClick={close}>Cancelar</button>{publish}</span>
      </div>
    </div>
  );
  const box = (
    <div ref={root} className={`qp npw${sheet ? " qp--sheet ml pstf-black" : ""}`} role={sheet ? "dialog" : "group"} aria-modal={sheet || undefined} aria-label={wallOf ? "Escribir en su muro" : "Publicar"}
      onKeyDown={e => {
        e.stopPropagation();
        if (big || picking) return;
        if (e.key === "Escape") { e.preventDefault(); close(); }
        else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); }
      }}>
      <div className="qp__head"><button type="button" className="npw__x" onClick={close} aria-label="Cerrar"><Ico s={18} d={D.close} /></button>{publish}</div>
      <div className="qp__piece">
        <PieceWriter look={look} style={style} me={w.me} ink="#f5f5f7" text={text} marks={w.marks} attach={w.attach} left={w.left} inputRef={input} onText={w.setText} onDropAttach={() => w.setAttach(null)}
          placeholder={w.attach ? "Escribe algo, si quieres" : wallOf ? `Escribe en el muro de @${wallOf}…` : "¿Qué cuentas?"} />
      </div>
      {w.err && <p className="npw__err" role="alert">{w.err}</p>}
      {floats ? seen && !asleep && !big && !picking && createPortal(row, document.body) : row}
    </div>
  );
  const over = <>
    {big && <NewPost w={w} attachFor={attachFor} wallOf={wallOf} onSent={onSent} onClose={() => { setBig(false); if (w.sent.current) onClose(); else input.current?.focus({ preventScroll: true }); }} />}
    {picking && attachFor && <AttachPicker viewer={attachFor} onClose={() => setPicking(false)} onPick={a => { w.setAttach(a); setPicking(false); input.current?.focus({ preventScroll: true }); }} />}
  </>;
  if (!sheet) return <>{box}{over}</>;
  return createPortal(
    <div className="npw-root qp-root" data-mnemo-ui="" data-export-skip="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <div className="qp-scrim" onClick={e => { if (e.target === e.currentTarget) close(); }}>
        {w.out && onSent ? <p className="npw__out ml" role="status">{onSent}</p> : box}
      </div>
      {over}
    </div>, document.body);
}
