"use client";
/**
 * Publicar (propuesta, 2026-12-26; only /dev/feed uses it): writing and dressing the post are ONE screen. The piece on top
 * is the post itself; under it one row at a time, picked with four words: Colores · Temas · Letra · Extras.
 * Two ways to post: «Post» or «Con título» (the Feed shows the title, the text is read when it opens).
 */
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { ensureFont } from "@/lib/gothicFonts";
import { MlSegmented } from "@/ui/os";
import { ArtBox } from "@/components/pro/ArtBox";
import { FX_LABEL } from "@/components/wall/PostText";
import { PieceWriter } from "./PieceWriter";
import { ART_BOXES, artBox, artGroups, type ArtId } from "@/lib/artBoxes";
import { postFontFace } from "@/lib/postFonts";
import type { PostLook } from "@/lib/proCore";
import { FREE_BGS, FREE_COLORS, contrast, postFontFamily, withBoxColor, type PostAuthor, type PostFx, type PostStyle } from "@/lib/wall";

export const artLook = (id: ArtId, av = 0): PostLook => {
  const b = artBox(id)!, v = b.variants[av];
  return { frame: { id, bg: { kind: "solid", a: v.a ?? b.a }, border: { style: "none", color: "#ffffff", w: 1 }, radius: 0, bar: "none", ink: v.ink ?? b.ink, art: id, ...(av ? { av } : {}) } };
};
type Tab = "color" | "art" | "font" | "more";
const TABS: { id: Tab; label: string; d: string }[] = [
  { id: "color", label: "Colores", d: "M12 3a9 9 0 1 0 0 18c1.6 0 2-1 1.5-2.2-.6-1.4.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10ZM7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01" },
  { id: "art", label: "Temas", d: "M12 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2zM19 16.5v4M17 18.5h4" },
  { id: "font", label: "Letra", d: "M4 19 9.5 5h1L16 19M6 14.5h8M17 12.5c3-1.500 4.500 0 4.500 2V19M21.500 15.500c-5 0-5 3.500-2 3.500 1 0 2-.8 2-1.500" },
  { id: "more", label: "Extras", d: "M12 20s-7.500-4.300-7.500-9.700A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.700C19.500 15.700 12 20 12 20Z" },
];
const FONTS = ["DM Sans", "Playfair Display", "Dancing Script", "Pacifico", "Bebas Neue", "Space Mono", "Quicksand", "Impact", "Courier New", "Great Vibes", "Comic Sans MS", "UnifrakturCook"];
const FONT_LABEL: Record<string, string> = { "DM Sans": "Simple", "Playfair Display": "Elegante", "Dancing Script": "A mano", "Pacifico": "Dulce", "Bebas Neue": "Cartel", "Space Mono": "Código", "Quicksand": "Suave", "Impact": "Fuerte", "Courier New": "Máquina", "Great Vibes": "Carta", "Comic Sans MS": "Cómic", "UnifrakturCook": "Gótica" };
const Ico = ({ d, s = 20 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

/** The gallery holds every theme: one that never comes into view neither draws nor downloads its pictures. */
function Near({ className, children }: { className: string; children: ReactNode }) {
  const [on, setOn] = useState(false), ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "160px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} className={className}>{on && children}</span>;
}

export default function NewPost({ me, phone, premium, onClose, start }: {
  me: PostAuthor; phone: boolean; premium: boolean; onClose: () => void;
  start?: { tab?: Tab; art?: ArtId; av?: number; titled?: boolean; title?: string; text?: string; style?: PostStyle; group?: string };
}) {
  const [titled, setTitled] = useState(!!start?.titled);
  const [title, setTitle] = useState(start?.title ?? "");
  const [text, setText] = useState(start?.text ?? "");
  const [style, setStyle] = useState<PostStyle>(start?.style ?? (start?.art ? { font: artBox(start.art)!.font } : {}));
  const [art, setArt] = useState<{ id: ArtId; av: number } | null>(start?.art ? { id: start.art, av: start.av ?? 0 } : null);
  const [tab, setTab] = useState<Tab>(start?.tab ?? "color");
  const [group, setGroup] = useState(start?.group ?? "all");
  const input = useRef<HTMLTextAreaElement>(null);
  // The gothic letters are not declared by the layout: they arrive when somebody looks at them.
  useEffect(() => { ensureFont("UnifrakturCook"); }, []);
  const def = art ? artBox(art.id)! : null;
  const locked = !!art && !premium;
  const pick = (id: ArtId, av = 0) => { setArt({ id, av }); setStyle(s => ({ fx: s.fx, font: artBox(id)!.font })); };
  const luck = () => { const l = ART_BOXES.filter(b => b.id !== art?.id), b = l[Math.floor(Math.random() * l.length)]; pick(b.id, Math.floor(Math.random() * b.variants.length)); };
  const bg = style.bg ?? "#1c1c1e", color = style.color ?? "#ffffff";

  const stage = (
    <div className="npw__stage">
      <PieceWriter look={art ? artLook(art.id, art.av) : {}} style={style} me={me} ink="#f5f5f7" text={text} attach={null} left={titled ? 3000 - text.length : 280 - text.length}
        placeholder={titled ? "Escribe tranquilo, esto se lee al abrirlo" : "¿Qué estás pensando?"} inputRef={input} onText={setText} onEnter={() => {}} onDropAttach={() => {}}
        title={titled ? { value: title, onChange: setTitle } : undefined} />
    </div>
  );
  const colors = (
    <div className="npw__rows">
      <div className="npw__row"><span className="npw__l">Caja</span><div className="npw__sws">{FREE_BGS.map(c => <button key={c} type="button" className="npw__sw" aria-label={c} aria-pressed={!art && bg === c} style={{ background: c }} onClick={() => { setArt(null); setStyle(s => withBoxColor(s, c)); }} />)}</div></div>
      <div className="npw__row"><span className="npw__l">Texto</span><div className="npw__sws">{FREE_COLORS.filter(c => contrast(c, bg) >= 3).map(c => <button key={c} type="button" className="npw__sw npw__sw--a" aria-label={c} aria-pressed={!art && color === c} style={{ color: c, background: bg }} onClick={() => setStyle(s => ({ ...s, color: c }))}>A</button>)}</div></div>
    </div>
  );
  const vars = def && (
        <div className="npw__vars" role="radiogroup" aria-label="Tono">
          {def.variants.map((v, i) => <button key={v.name} type="button" role="radio" aria-checked={art!.av === i} className="npw__var" onClick={() => setArt({ id: def.id, av: i })}><i style={{ background: v.dot }} />{v.name}</button>)}
        </div>
      );
  const boxes = (
    <div className="npw__rows">
      <div className="npw__chips">
        <button type="button" className="npw__chip npw__chip--dice" onClick={luck}><Ico s={16} d="M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" />Sorpréndeme</button>
        {[{ id: "all", label: "Todos" }, ...artGroups, { id: "mine", label: "Guardados" }].map(g => <button key={g.id} type="button" className="npw__chip" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>{g.label}</button>)}
      </div>
      <div className="npw__strip">
        <button type="button" className="npw__card" aria-pressed={!art} onClick={() => setArt(null)}><span className="npw__pic npw__pic--none"><Ico d="M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" /></span><b>Sin caja</b></button>
        {ART_BOXES.filter(b => group === "all" || b.group === group).map(b => {
          const on = art?.id === b.id;
          return (
            <button key={b.id} type="button" className="npw__card" aria-pressed={on} onClick={() => pick(b.id)}>
              <Near className="npw__pic"><span className="npw__mini"><ArtBox id={b.id} variant={on ? art!.av : 0}><span style={{ display: "block", minHeight: 62, fontFamily: postFontFamily(b.font), fontWeight: postFontFace(b.font).w, fontSize: 25 * postFontFace(b.font).k, lineHeight: 1.1 }}>{(titled ? title : text).trim().split(/\s+/)[0]?.slice(0, 7) || "Hola"}</span></ArtBox></span></Near>
              <b>{b.name}</b>
            </button>
          );
        })}
      </div>
      {phone && vars}
    </div>
  );
  const letters = (
    <div className="npw__rows">
      <div className="npw__strip npw__strip--font">{FONTS.map(f => <button key={f} type="button" className="npw__card" aria-pressed={(style.font ?? "DM Sans") === f} onClick={() => setStyle(s => ({ ...s, font: f }))}><span className="npw__pic npw__pic--font" style={{ fontFamily: postFontFamily(f), fontWeight: postFontFace(f).w, fontSize: 25 * Math.min(1.25, postFontFace(f).k) }}>Hola</span><b>{FONT_LABEL[f]}</b></button>)}</div>
      <div className="npw__chips"><button type="button" className="npw__chip" aria-pressed={!style.fx} onClick={() => setStyle(({ fx: _, ...s }) => s)}>Quieta</button>{(Object.keys(FX_LABEL) as PostFx[]).map(f => <button key={f} type="button" className="npw__chip" aria-pressed={style.fx === f} onClick={() => setStyle(s => ({ ...s, fx: f }))}>{FX_LABEL[f]}</button>)}</div>
    </div>
  );
  const extras = (
    <div className="npw__strip npw__strip--more">
      {["fox", "fairy", "bat", "crow", "mochi"].map((p, i) => <button key={p} type="button" className="npw__card"><span className="npw__pic npw__pic--pet"><i style={{ backgroundImage: `url(/pets/${p}.png)` }} /></span><b>{["Zorrito", "Hada", "Murciélago", "Cuervo", "Mochi"][i]}</b></button>)}
      <button type="button" className="npw__card"><span className="npw__pic npw__pic--none"><Ico d="M12 5v14M5 12h14" /></span><b>Blinkies</b></button>
    </div>
  );
  const body = { color: colors, art: boxes, font: letters, more: extras }[tab];
  const tabs = (
    <div className="npw__tabs" role="tablist" aria-label="Diseño">
      {TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="npw__tab" onClick={() => setTab(t.id)}><Ico d={t.d} /><span>{t.label}</span></button>)}
    </div>
  );
  const seg = <MlSegmented<"a" | "b"> aria-label="Tipo de post" value={titled ? "b" : "a"} onChange={v => setTitled(v === "b")} options={[{ value: "a", label: "Post" }, { value: "b", label: "Con título" }]} className="npw__seg" />;
  const image = <button type="button" className="ml-btn ml-btn--secondary npw__img"><Ico s={18} d="M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01" />Imagen</button>;
  const publish = <button type="button" className="ml-btn ml-btn--primary npw__pub">Publicar</button>;
  const offer = locked && (
    <div className="npw__offer"><span><b>{def!.name}</b> es de Pro.</span><div><button type="button" className="ml-btn ml-btn--secondary" onClick={() => { setArt(null); setStyle({}); }}>Publicar sin caja</button><button type="button" className="ml-btn ml-btn--primary">Hazte Pro</button></div></div>
  );
  if (phone) return (
    <div className="npw npw--phone pstf-black ml">
      <header className="npw__top" data-locked={locked || undefined}><button type="button" className="npw__x" onClick={onClose} aria-label="Cerrar"><Ico d="M6 6l12 12M18 6 6 18" /></button>{seg}{locked ? <span style={{ width: 40 }} /> : publish}</header>
      <div className="npw__scroll">{stage}<div className="npw__under">{image}</div></div>
      <div className="npw__panel">{offer}{body}{tabs}</div>
    </div>
  );
  return (
    <section className="npw npw--desk ml ml-dsocial" style={{ position: "fixed", width: 1040, height: 640, left: "50%", top: "50%", transform: "translate(-50%, -50%)", animation: "none" }}>
      <div className="ml-dsocial__head"><h2 className="ml-dsocial__title">Publicar</h2><span style={{ flex: 1 }} /><button type="button" className="ml-win__close" onClick={onClose} aria-label="Cerrar"><Ico s={12} d="M6 6l12 12M18 6 6 18" /></button></div>
      <div className="ml-dsocial__body pstf-black npw__two">
        <div className="npw__left">{seg}<div className="npw__scroll">{stage}</div><div className="npw__under">{image}<span style={{ flex: 1 }} />{!locked && publish}</div></div>
        <div className="npw__right">{tabs}<div className="npw__scroll">{body}</div>{tab === "art" && vars}{offer}</div>
      </div>
    </section>
  );
}
