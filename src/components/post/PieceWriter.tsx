"use client";
/**
 * Escribir en la pieza (2026-12-26): the box you type in IS the post — its letter, colors, frame, pets and blinkies, with
 * your @ and badge at the foot. The text effect moves while you type: the words are drawn behind the (see-through) field. Only draws; the text, the design and publishing are the Composer's (WallParts.tsx).
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LookFrame, DecoRow, PetRoam } from "@/components/pro/Look";
import { PostBox, ProBadge } from "@/components/pro/ProBits";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { Avatar } from "@/components/wall/WallParts";
import { fragSrc, type AttachChoice } from "@/components/feed/Fragments";
import { PostText } from "@/components/wall/PostText";
import { cleanLook, postPetsOf, type PostLook } from "@/lib/proCore";
import { hexAlpha } from "@/lib/comments";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { postFontFace } from "@/lib/postFonts";
import { TITLE_MAX, postFontFamily, resolvePostStyle, type PostAuthor, type PostStyle } from "@/lib/wall";
import { fitFont } from "@/lib/postGrid";
import type { PostMark } from "@/lib/postMarks";
import { MarkField } from "./MarkField";
import { pieceSkin } from "./pieceSkin";

export function PieceWriter({ look: raw, style, me, ink: wallInk, text, marks = [], attach, left, placeholder, inputRef, onText, onEnter, onDropAttach, title }: {
  /** «Con título»: the title is what the piece shows big; the text goes under it, to read. */
  title?: { value: string; onChange: (v: string) => void; hint?: string };
  look: PostLook; style: PostStyle; me: PostAuthor | null; ink: string;
  text: string; attach: AttachChoice | null;
  marks?: PostMark[];
  /** Characters left. */
  left: number;
  placeholder: string;
  inputRef: React.RefObject<HTMLElement | null>;
  onText: (v: string, marks?: PostMark[]) => void;
  /** Ctrl / ⌘ + Enter. */
  onEnter?: () => void; onDropAttach: () => void;
}) {
  const look = cleanLook(raw);
  const st = resolvePostStyle(style);
  const { framed, bubble, ink, textColor } = pieceSkin(look, style, st, wallInk);
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The keyboard of an iPhone zooms the page under 16 px.
  const size = title ? 16 : Math.max(16, fitFont(text || placeholder, Math.min(width, 420), { size: style.size }));
  // The box follows the text down, never sideways (`field-sizing` made it as wide as the line on an iPhone).
  const grow = () => root.current?.querySelectorAll("textarea").forEach(el => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; });
  // A letter that arrives late measures different.
  useEffect(() => { document.fonts?.addEventListener("loadingdone", grow); return () => document.fonts?.removeEventListener("loadingdone", grow); }, []);
  useLayoutEffect(() => { grow(); }, [text, title?.value, size, width, st.font, look.frame?.id, look.frame?.art, bubble]);
  useEffect(() => { if (isGothic(st.font)) ensureFont(st.font); }, [st.font]);
  const hex = /^#[0-9a-fA-F]{6}$/.test(textColor) ? textColor : "#ffffff";
  const face = postFontFace(st.font), letter = { fontFamily: postFontFamily(st.font), fontWeight: face.w, lineHeight: face.lh };
  /** The effect on what is written (or on the hint, so it can be seen before writing): same letter, same lines, under the caret. */
  const field = (value: string, hint: string, el: React.ReactElement<{ className: string; style: React.CSSProperties }>) => {
    // One tree with and without an effect: changing it never takes the caret (or the keyboard) away.
    const apart = st.fx === "bounce" || st.fx === "wave" || st.fx === "shake" ? { fontKerning: "none", fontVariantLigatures: "none" } as const : null;
    const { style: css, className } = el.props;
    return (
      <div className={`pstw__live${className.includes("pstw__title") ? " pstw__live--t" : ""}`}>
        {st.fx && <div aria-hidden className={className.replace("mnw-ta ", "")} style={{ ...css, ...apart, opacity: value ? undefined : 0.6 }}><PostText key={st.fx} plain text={value || hint} fx={st.fx} color={hex} marks={value === text ? marks : undefined} />{"\u200b"}</div>}
        {React.cloneElement(el, { style: !st.fx ? css : { ...css, ["--c" as string]: "transparent", ...apart, color: "transparent", WebkitTextFillColor: "transparent", caretColor: textColor, ["--ph" as string]: "transparent" } })}
      </div>
    );
  };
  const enter = (e: React.KeyboardEvent) => { if (onEnter && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onEnter(); } };
  const dressed = { color: textColor, ["--c" as string]: textColor, ...(title ? { fontFamily: "var(--ml-font)", fontWeight: 450, lineHeight: 1.5 } : letter), ["--fs" as string]: `${size}px`, ["--ph" as string]: hexAlpha(hex, 0.55),
    ...(framed && !bubble ? { padding: "2px 0 4px" } : null) };
  // Once a word was marked it stays in that box: changing it for the other mid-word would close the keyboard.
  const rich = useRef(false);
  rich.current ||= marks.length > 0;
  const words = rich.current ? (
    <MarkField fieldRef={inputRef} text={text} marks={marks} unseen={!!st.fx && !title} onWords={onText} placeholder={placeholder} className="mnw-ta pstw__ta" style={dressed} onKeyDown={enter} />
  ) : (
    <textarea ref={inputRef as React.RefObject<HTMLTextAreaElement | null>} value={text} rows={3} placeholder={placeholder} aria-label={placeholder} className="mnw-ta pstw__ta"
      onChange={e => onText(e.target.value)}
      onKeyDown={enter} style={dressed} />
  );
  // With a title, the title is what the Feed shows: the effect is its.
  const area = title ? words : field(text, placeholder, words);
  const head = title && field(title.value, title.hint ?? "Título", (
    <textarea value={title.value} rows={1} maxLength={TITLE_MAX} placeholder={title.hint ?? "Ponle un título"} aria-label="Título" className="mnw-ta pstw__ta pstw__title" onChange={e => title.onChange(e.target.value.replace(/\n/g, ""))}
      style={{ color: textColor, ...letter, ["--fs" as string]: `${Math.round(Math.min(34, fitFont(title.value || "Título", Math.min(width, 420), {}) * 1.15) * Math.min(1.25, face.k))}px`, ["--ph" as string]: hexAlpha(hex, 0.5), ...(framed && !bubble ? { padding: "2px 0 0" } : null) }} />
  ));
  const deco = look.deco && <div className="pst-pad"><DecoRow deco={look.deco} live /></div>;
  const pic = attach && (
        <div className="pstw__pic">
          <img key={attach.src} src={fragSrc(attach.src, 720)} alt="" draggable={false} />
          <button type="button" className="pstw__x" onClick={onDropAttach} aria-label="Quitar la imagen">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
  );
  // With a title it is written the way it opens: title, picture, text.
  const inside = (
    <div className="pstw__in">
      {title ? <>{head}<div className="pstw__n" style={{ color: hexAlpha(hex, 0.62) }} aria-live="polite">{title.value.length} / {TITLE_MAX}</div>{pic}</> : pic}
      {look.deco?.place === "above" && deco}
      {bubble ? <PostBox box={look.box} base={{ display: "flex", flexDirection: "column", flex: "1 0 auto", borderRadius: 8, background: st.bg, color: st.color }} inner={{ display: "flex", flex: 1 }}>{area}</PostBox> : area}
      {look.deco && look.deco.place !== "above" && deco}
      <div className="pstw__foot" style={{ color: ink, ...(framed ? { padding: "6px 0 0" } : null) }}>
        {me && <Avatar a={me} size={26} ink={ink} />}
        <span data-no-i18n="" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{me?.handle ?? "tu"}</span>
        {me && !me.pro && me.premium && <PremiumBadge size={15} />}
        <ProBadge pro={me?.pro} size={18} />
        <span style={{ flex: 1 }} />
        {left < 60 && <span aria-live="polite" style={{ color: left < 0 ? "#ff453a" : ink, fontVariantNumeric: "tabular-nums" }}>{left}</span>}
      </div>
    </div>
  );
  const pets = postPetsOf(look);
  return (
    <div ref={root} className={`pst pst--whole pstw${framed ? " pst--framed" : ""}`} data-tier={me?.pro?.tier ?? (me?.premium ? "premium" : undefined)} style={{ cursor: "text", ["--pst-ink" as string]: ink }}
      onClick={e => { if (!(e.target as Element).closest("button,a,textarea,[contenteditable]")) inputRef.current?.focus({ preventScroll: true }); }}>
      {framed
        ? <LookFrame look={look} handle={me?.handle ?? "tu"} live>{inside}</LookFrame>
        : <PostBox box={look.box} defaultShape="square" inner={{ display: "flex" }}
            under={pets.length ? <>{pets.map((x, i) => <PetRoam key={x.kind + i} pet={x} live i={i} />)}</> : undefined}
            base={{ display: "flex", background: st.bg, color: ink, boxShadow: `inset 0 0 0 1px ${hexAlpha(/^#[0-9a-fA-F]{6}$/.test(ink) ? ink : "#ffffff", 0.18)}` }}>
            {inside}
          </PostBox>}
    </div>
  );
}
