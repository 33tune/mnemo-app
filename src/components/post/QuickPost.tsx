"use client";
/**
 * Publicar (2026-12-28): one screen, like the ones everybody knows. The post itself is the box you write in; under it, icons.
 *  - Phone: it covers the screen. Head (close, Publicar), the post, and the icons on top of the keyboard. An icon puts its
 *    panel where the keyboard was; touching the words brings the keyboard back.
 *  - Computer: the bar «¿Qué cuentas?» grows where it is and the panel opens under the icons. `sheet` = a box of its own, for
 *    where there is no bar (the Dock) or no room for it (a small widget).
 * Over the icons, one row that fits: no style, what I saved or wore last, and «Más estilos».
 */
import { PostLight, usePostLight } from "./PostLight";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { MlSegmented } from "@/ui/os";
import { PieceSample } from "@/components/pro/PieceSample";
import { useCss as usePostCss } from "@/components/wall/PostText";
import { AttachPicker } from "@/components/feed/Fragments";
import { MARKS_ON, MAX_MARKS, cleanMarks, putMark, wordAt, wornAt, type MarkSet } from "@/lib/postMarks";
import { wornKey } from "@/lib/postWorn";
import { unknownAuthor } from "@/lib/wallAuthors";
import { FREE_BGS, TITLES_ON, type PostStyle, type WallPost } from "@/lib/wall";
import { PostTile } from "./PostTile";
import { fieldOf, putSel, readSel } from "./MarkField";
import { PieceWriter } from "./PieceWriter";
import { Ico, PostPanel, behindOf, inksFor, wordOf, type PanelId } from "./PostPanels";
import { usePostWriter, type WriterStart, type WriterTo } from "./usePostWriter";

const D = {
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01", styles: "M4 5h7v6H4zM14 5h6v10h-6zM4 14h7v5H4zM14 18h6",
  color: "M12 3a9 9 0 1 0 0 18c1.6 0 2-1 1.5-2.2-.6-1.4.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10ZM7.500 12h.01M9.500 7.800h.01M14.500 7.800h.01",
  font: "M4 19 9.500 5h1L16 19M6 14.500h8M17 12.500c3-1.500 4.500 0 4.500 2V19M21.500 15.500c-5 0-5 3.500-2 3.500 1 0 2-.8 2-1.500",
  fx: "M3 14c2.500-6 4.500-6 6 0s3.500 6 6 0 3.500-5 6-1", more: "M12 20s-7.500-4.300-7.500-9.700A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.700C19.500 15.700 12 20 12 20Z", close: "M6 6l12 12M18 6 6 18",
};
const TOOLS: [PanelId, string][] = [["styles", "Estilos"], ["color", "Color"], ["font", "Letra"], ["fx", "Efecto"], ["more", "Extras"]];

/**
 * What a phone leaves to see, straight to the CSS: `--vvt` / `--vvh` = where it starts and how tall it is, `--kb` = the
 * keyboard, `--panel` = as tall as the keyboard was, so an icon changes one for the other and nothing else moves.
 */
function useKeyboard(on: boolean, root: React.RefObject<HTMLElement | null>, up: React.RefObject<() => void>) {
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    if (!on || !vv) return;
    let raf = 0, tall = vv.height, wide = vv.width;
    const put = () => {
      raf = 0;
      if (Math.abs(vv.width - wide) > 1) { wide = vv.width; tall = vv.height; }
      tall = Math.max(tall, vv.height);
      const el = root.current, kb = tall - vv.height > 120 ? Math.round(tall - vv.height) : 0;
      if (!el) return;
      const set = (k: string, v: number) => el.style.setProperty(k, `${Math.round(v)}px`);
      set("--vvt", vv.offsetTop); set("--vvh", vv.height); set("--kb", kb);
      if (kb) { set("--panel", Math.max(260, Math.min(400, kb, tall * 0.5))); up.current(); }
      el.dataset.kb = kb ? "1" : "";
    };
    const later = () => { raf ||= requestAnimationFrame(put); };
    put();
    vv.addEventListener("resize", later); vv.addEventListener("scroll", later);
    return () => { cancelAnimationFrame(raf); vv.removeEventListener("resize", later); vv.removeEventListener("scroll", later); };
  }, [on, root, up]);
}

/** What is being written, as the post it will be. */
const asPost = (w: ReturnType<typeof usePostWriter>, style: PostStyle, look: unknown): WallPost => ({
  id: "new", wallOwner: "me", wallHandle: w.me?.handle ?? null, parentId: null, body: w.text, ...(w.named ? { title: w.title.trim() || "Tu título" } : {}), createdAt: new Date().toISOString(), // Trying something Pro on: as it would be with Pro.
  author: { ...(w.me ?? { ...unknownAuthor("me"), handle: "tu" }), ...((w.locked || w.isPro) && !w.me?.pro ? { pro: { tier: "pro" as const, serial: null, prefs: {} } } : {}) },
  likes: 0, replies: 0, liked: false, reposts: 0, style: { ...style, pro: look } as PostStyle, ...(w.attach ? { attach: { ...w.attach, kind: "kind" in w.attach && w.attach.kind === "sticker" ? "sticker" : "image" } } : {}),
} as WallPost);

export default function QuickPost({ onSend, attachFor, wallOf, onClose, onSent, sheet, words: canMark = MARKS_ON, titles = TITLES_ON, start, open = null }: WriterTo & {
  /** /dev/feed: marked words and titles before the database keeps them. */
  words?: boolean; titles?: boolean;
  onClose: () => void;
  /** Said for a moment once it is out, for the places that do not show the new post. */
  onSent?: string;
  /** Whose wall, when it is somebody else's. */
  wallOf?: string;
  sheet?: boolean;
  start?: WriterStart;
  /** A panel already open («Diseñar post»). */
  open?: PanelId | null;
}) {
  usePostCss();
  // Known from the first drawing: changing screens after it would take the keyboard away.
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => { const mq = window.matchMedia("(max-width: 760px)"), on = () => setPhone(mq.matches); mq.addEventListener("change", on); return () => mq.removeEventListener("change", on); }, []);
  const w = usePostWriter({ onSend, attachFor, start, titles });
  // Its tools are dark: in the light Feed it is a dark box of its own.
  const light = usePostLight();
  const { style, look, text } = w;
  const [panel, setPanel] = useState<PanelId | null>(open);
  const [picking, setPicking] = useState(false);
  /** Phone: how it will look in the Feed, instead of the writing. */
  const [seeing, setSeeing] = useState(false);
  const input = useRef<HTMLElement>(null), root = useRef<HTMLDivElement>(null);
  const field = () => fieldOf(root.current), typing = () => !!field() && document.activeElement === field();
  // The tap that opened it also opens the keyboard: that only works inside the same tap (see openWriter in the callers).
  useLayoutEffect(() => {
    if (phone && open) return;
    if (w.titled && !w.title) root.current?.querySelector<HTMLElement>(".pstw__title")?.focus({ preventScroll: true }); else putSel(input.current, w.text.length);
    const box = root.current?.querySelector(".qp__piece"); if (box) box.scrollTop = 0;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The keyboard is up: the panel it covers goes.
  const up = useRef(() => {});
  up.current = () => { if (typing()) setPanel(null); };
  useKeyboard(phone, root, up);

  const held = useRef<{ s: number; e: number } | null>(null);
  const close = () => { w.leave(); onClose(); };
  const send = async () => { if (await w.send()) { if (onSent) window.setTimeout(onClose, 1100); else onClose(); } };
  const tool = (id: PanelId) => {
    const next = panel === id && !part ? null : id;
    if (part) { putSel(field(), part.e); setSel(null); }
    // The caret is let go on purpose: this panel goes where the keyboard is.
    if (phone) { if (next) { held.current = null; field()?.blur(); } else input.current?.focus({ preventScroll: true }); }
    setPanel(next);
  };

  // ── A part of the text: select it (or Color › «una palabra») and the row is about it ──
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
  const part = canMark && !w.titled && sel && sel.e <= text.length && text.slice(sel.s, sel.e).trim() ? sel : null;
  const has = part ? wornAt(w.marks, part.s, part.e) : {};
  const mark = (set: MarkSet) => {
    if (!part) return;
    const next = putMark(w.marks, part.s, part.e, set);
    if (cleanMarks(next, text.length).length < next.length) { w.setErr(`Hasta ${MAX_MARKS} partes marcadas por post.`); return; }
    // The box may be another one now (a textarea cannot have two sizes): the selection goes with it, in the same tap.
    flushSync(() => w.setText(text, next));
    putSel(field(), part.s, part.e);
  };
  const oneWord = () => {
    const at = wordAt(text, readSel(field())?.e ?? text.length);
    if (at) { putSel(field(), ...at); setSel({ s: at[0], e: at[1] }); } else input.current?.focus({ preventScroll: true });
  };

  // ── The row over the icons ──
  const word = wordOf(w.titled ? w.title.split(/\s+/).filter(x => x.length > 3).join(" ") : text), on = wornKey({ look, style }), handle = w.me?.handle ?? "tu";
  const quick = useMemo(() => (
    <div className="qp__quick" role="group" aria-label="Estilos a mano">
      {w.quick.map(q => (
        <button key={q.id} type="button" className="qp__style" aria-label={q.name} title={q.name} aria-pressed={wornKey(q) === on} onClick={() => w.wearAll(q, q.saved)}>
          <span aria-hidden className="qp__pic"><span className="npw__mini"><PieceSample look={q.look} style={q.style} text={word} handle={handle} bare /></span></span>
        </button>
      ))}
      <button type="button" className="qp__style qp__style--more" onClick={() => tool("styles")}>Más estilos</button>
    </div>
  ), [w.quick, on, word, handle, panel, phone]); // eslint-disable-line react-hooks/exhaustive-deps
  const behind = behindOf(w);
  const paint = (list: string[], k: "c" | "h") => list.map(c => (
    <button key={c} type="button" className={`npw__sw${k === "c" ? " npw__sw--a" : ""}`} aria-label={c} aria-pressed={has[k] === c} style={k === "c" ? { color: c, background: behind } : { background: c }} onClick={() => mark({ [k]: has[k] === c ? undefined : c })}>{k === "c" ? "A" : null}</button>
  ));
  const above = w.locked ? (
    <div className="qp__try" role="status">
      <span>{look.frame ? "Así queda tu post. Este estilo es de Pro." : "Así queda tu post. Lo que le pusiste es de Pro."}</span>
      <button type="button" className="ml-btn ml-btn--secondary" onClick={w.quit}>Quitar</button>
      <button type="button" className="ml-btn ml-btn--primary" onClick={() => w.offer()}>Usar</button>
    </div>
  ) : part ? (
    <div className="qp__part" role="group" aria-label="Lo que seleccionaste">
      <button type="button" className="qp__chip" aria-pressed={!!has.b} onClick={() => mark({ b: has.b ? undefined : 1 })}><b className="qp__big" aria-hidden>A<sup>+</sup></b>Más grande</button>
      <span className="qp__seg" role="radiogroup" aria-label="Qué se pinta">
        {([["c", "Color"], ["h", "Resaltado"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={ink === k} onClick={() => setInk(k)}>{l}</button>)}
      </span>
      {(has.b || has.c || has.h) && <button type="button" className="qp__chip" onClick={() => mark({ b: undefined, c: undefined, h: undefined })}>Quitar</button>}
      <span className="qp__inks">{ink === "c" ? paint(inksFor(w), "c") : paint(FREE_BGS, "h")}</span>
    </div>
  ) : !panel && quick;

  // A theme draws the box anew: the caret goes to the new one, where it was.
  useLayoutEffect(() => { if (held.current && !picking && document.activeElement === document.body) putSel(field(), held.current.s, held.current.e); });
  // The words keep the caret (and a phone its keyboard) while something is chosen here.
  const hold = (e: React.MouseEvent) => {
    e.stopPropagation();
    held.current = typing() ? readSel(field()) : null;
    if (!(e.target as Element).closest("input,label")) e.preventDefault();
  };
  const letGo = () => window.setTimeout(() => { held.current = null; }, 60);
  // No keyboard on the screen (one on the table, a mouse): the panel goes anyway.
  const onFocus = (e: React.FocusEvent) => { if (phone && panel && e.target === field()) window.setTimeout(() => up.current(), 500); };

  const publish = <button type="button" className="ml-btn ml-btn--primary qp__pub" title="Ctrl + Enter" disabled={w.cannot} onClick={() => void send()}>{w.busy ? "Publicando…" : "Publicar"}</button>;
  const act = (icon: keyof typeof D, label: string, go: () => void, isOpen?: boolean) => (
    <button key={icon} type="button" className="qp__tool" aria-expanded={isOpen} onClick={go}><Ico s={phone ? 24 : 21} d={D[icon]} /><span>{label}</span></button>
  );
  const own = phone || sheet;
  const box = (
    <PostLight.Provider value={false}>
    <div className={`qp npw${phone ? " qp--phone ml pstf-black" : sheet ? " qp--sheet ml pstf-black" : ""}${light && !own ? " pstf-black" : ""}`} role={own ? "dialog" : "group"} aria-modal={own || undefined} aria-label={wallOf ? "Escribir en su muro" : "Publicar"}
      onFocus={onFocus} onKeyDown={e => {
        e.stopPropagation();
        if (picking) return;
        if (e.key === "Escape") { e.preventDefault(); if (panel && !phone) setPanel(null); else close(); }
        else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); }
      }}>
      <div className="qp__head">
        <button type="button" className="npw__x" onClick={close} aria-label="Cerrar"><Ico s={20} d={D.close} /></button>
        {w.titled && phone && <MlSegmented<"a" | "b"> aria-label="Ver" value={seeing ? "b" : "a"} onChange={v => { setSeeing(v === "b"); if (v === "b") { field()?.blur(); setPanel(null); } }} options={[{ value: "a", label: "Escribir" }, { value: "b", label: "En el Feed" }]} className="npw__seg" />}
        {publish}
      </div>
      <div className={w.titled ? "qp__piece qp__piece--t" : "qp__piece"}>{!(phone && seeing) && <div className="qp__in">
        <PieceWriter look={look} style={style} me={w.me} ink="#f5f5f7" text={text} marks={w.titled ? undefined : w.marks} attach={w.attach} left={w.left} inputRef={input} onText={w.setText} onDropAttach={() => w.setAttach(null)}
          title={w.titled ? { value: w.title, onChange: w.setTitle, hint: w.attach ? "Título, si quieres" : undefined } : undefined}
          placeholder={w.named ? "Cuenta más, si quieres. Se lee al entrar" : w.attach ? "Escribe algo, si quieres" : wallOf ? `Escribe en el muro de @${wallOf}…` : "¿Qué cuentas?"} />
      </div>}
        {w.titled && (!phone || seeing) && <div className="qp__see" inert><span>Así se ve en el Feed</span><PostTile post={asPost(w, style, look)} width={phone ? 280 : 232} ink="#f5f5f7" accent="#fff" wallBg="#000000" viewer={null} onLike={() => {}} />{w.attach && !w.named && !text.trim() && !w.isPro && !w.locked && <small>Con Pro la foto ocupa toda la caja, con marco o sin marco.</small>}</div>}
      </div>
      {w.err && <p className="npw__err" role="alert">{w.err}</p>}
      <div className="qp__bar" onMouseDown={hold} onClick={letGo}>
        {above}
        <div className="qp__row">
          {attachFor && act("image", "Imagen", () => setPicking(true))}
          {TOOLS.map(([id, label]) => act(id, label, () => tool(id), !part && panel === id))}
          <span className="qp__end"><button type="button" className="ml-btn ml-btn--secondary" onClick={close}>Cancelar</button>{publish}</span>
        </div>
        {panel && <div key={panel} className="qp__panel" role="group" aria-label={TOOLS.find(t => t[0] === panel)![1]}><PostPanel id={panel} w={w} oneWord={canMark && !w.titled ? oneWord : undefined} /></div>}
      </div>
    </div>
    </PostLight.Provider>
  );
  const over = picking && attachFor && <AttachPicker viewer={attachFor} forPost foot="Toca una imagen para ponerla en tu post" onClose={() => setPicking(false)} onLocked={() => { setPicking(false); w.offer("myboard"); }} onPick={a => { w.setAttach(a); setPicking(false); input.current?.focus({ preventScroll: true }); }} />;
  if (!own) return <div ref={root} style={{ flex: 1, minWidth: 0 }}>{box}{over}</div>;
  const quiet = { "data-mnemo-ui": "", "data-export-skip": "", onMouseDown: (e: React.MouseEvent) => e.stopPropagation(), onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation() };
  const done = w.out && onSent;
  return createPortal(
    <div ref={root} className={`npw-root qp-root${phone && !done ? " qp-root--phone" : ""}`} {...quiet}>
      {phone && !done ? box : <div className="qp-scrim" onClick={e => { if (e.target === e.currentTarget) close(); }}>{done ? <p className="npw__out ml" role="status">{onSent}</p> : box}</div>}
      {over}
    </div>, document.body);
}
