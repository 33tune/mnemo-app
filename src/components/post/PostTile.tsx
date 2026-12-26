"use client";
/**
 * Un post como pieza (2026-12-26): the post fills its place in the grid — its letter, colors, animation, blinkies, pets and
 * Pro box are the ones it was published with (nothing is stored differently, so every old post turns into a piece by
 * itself). Same data and same actions as PostView. A picture keeps its own shape; a post that is only a picture is all
 * picture. The whole piece opens the conversation (PostOpen); people and buttons do their own thing.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PetRoam, LookFrame, DecoRow, lookInk } from "@/components/pro/Look";
import { PostBox, RingAvatar, useBoxAnim } from "@/components/pro/ProBits";
import { Avatar, PostActions, PostName, PinIcon, type PostViewProps } from "@/components/wall/WallParts";
import { PostText } from "@/components/wall/PostText";
import { AttachView, Gone, fragSrc } from "@/components/feed/Fragments";
import { cleanLook, postPetsOf, type PostLook } from "@/lib/proCore";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { hexAlpha, timeAgo } from "@/lib/comments";
import { peekClick } from "@/lib/profilePeek";
import { bubbleNeedsEdge, contrast, postFontFamily, readableOn, resolvePostStyle, type PostAttach, type WallPost } from "@/lib/wall";
import { MAX_LINES, fitFont, hotScore, mediaRatio, type GridItem } from "@/lib/postGrid";

const HEX = /^#[0-9a-fA-F]{6}$/;
export const lookOf = (post: WallPost): PostLook => cleanLook((post.style as { pro?: unknown } | null)?.pro);

// ── A picture's shape, learned once per visit ────────────────────────────────
const ratios = new Map<string, number>();
export const ratioOf = (src: string | undefined): number | undefined => (src ? ratios.get(src) : undefined);
/** Reads a picture's shape before its place is decided (the same file the piece shows: nothing is downloaded twice). */
export function learnRatio(src: string): Promise<void> {
  if (ratios.has(src) || typeof Image === "undefined") return Promise.resolve();
  return new Promise(done => {
    const im = new Image();
    im.onload = () => { if (im.naturalWidth) ratios.set(src, im.naturalHeight / im.naturalWidth); done(); };
    im.onerror = () => done();
    im.src = fragSrc(src, 400);
  });
}

/** What the grid needs to know about a post. */
export function tileItem(key: string, post: WallPost, extra = 0): GridItem {
  const look = lookOf(post), a = post.attach;
  const blk = look.deco?.items.length ?? 0;
  return {
    key, text: post.body, size: post.style?.size, score: hotScore(post),
    framed: !!(look.frame || look.theme || look.card),
    ...(a ? { media: a.kind, ratio: a.gone ? 0.6 : ratioOf(a.src) } : {}),
    extra: extra + (blk ? (blk === 1 ? 30 : Math.ceil(blk / 2) * 24) : 0) + (look.frame && look.frame.bar !== "none" ? 24 : 0),
  };
}

/** Who paints what in a piece: its frame, its own bubble inside it, and letters that read on both. */
export function pieceSkin(look: PostLook, style: WallPost["style"], st: { bg: string; color: string }, wallInk: string) {
  const framed = !!(look.frame || look.theme || look.card);
  // Inside a frame the text keeps its own bubble only if the person gave it one; otherwise it sits on the frame.
  const bubble = framed && !!(look.box || style?.bg);
  const boxBg = look.box?.bg?.kind === "color" || look.box?.bg?.kind === "gradient" ? look.box.bg.color : undefined;
  const cardBg = look.card?.bg?.kind === "color" || look.card?.bg?.kind === "gradient" ? look.card.bg.color : undefined;
  const ink = lookInk(look) ?? (framed ? (cardBg ? readableOn(st.color, cardBg) : wallInk) : boxBg ? readableOn(st.color, boxBg) : st.color);
  const under = look.frame?.bg.a ?? cardBg;
  const textColor = !framed ? ink : bubble ? st.color : style?.color && under && HEX.test(under) && contrast(style.color, under) >= 3 ? style.color : ink;
  return { framed, bubble, ink, textColor };
}

export function PostTile(p: PostViewProps & {
  /** Its place's width (px): the letters' size follows it. */
  width: number;
  big?: boolean;
  /** Opened: the whole text and the whole picture, no «Leer más». */
  whole?: boolean;
  onOpen?: () => void;
  /** «@x reposteó», «Fijado»… above the piece. */
  meta?: React.ReactNode;
}) {
  const { post, width } = p;
  const look = useMemo(() => lookOf(post), [post.style]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = resolvePostStyle(post.style, post.author);
  useEffect(() => { if (isGothic(st.font)) ensureFont(st.font); }, [st.font]);
  const root = useRef<HTMLElement>(null);
  const pets = postPetsOf(look);
  const live = useBoxAnim(root, pets.some(x => (x.mode ?? "roam") === "roam") || !!look.deco?.items.some(b => b.anim !== "none"));

  const { framed, bubble, ink, textColor } = pieceSkin(look, post.style, st, p.ink);
  const text = post.body.trim();
  const a = post.attach;
  const onlyPic = !text && !!a;
  const inner = width - (framed ? (look.frame?.corner || look.theme ? 50 : 34) : 0);
  const family = postFontFamily(st.font);
  const font = useWordFit(text, family, fitFont(text, inner - (bubble ? 4 : 0), { size: post.style?.size, big: p.big || p.whole }), inner - (bubble ? 30 : framed ? 8 : 26));

  const body = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = body.current;
    if (el && !p.whole && text.length > 60) setCut(el.scrollHeight > el.clientHeight + 6);
  }, [text, font, width, p.whole]);

  const lastTap = useRef(0);
  const words = text ? (
    <div className="pst-text">
    <div ref={body} className={p.whole ? undefined : "pst-text__cut"}
      style={{ color: textColor, fontFamily: family, fontSize: font, WebkitLineClamp: p.whole ? undefined : MAX_LINES, paddingBottom: cut ? 0 : undefined }}
      // Opened, on a phone: two taps = like.
      onPointerUp={p.whole ? e => {
        if (e.pointerType !== "touch" || !p.viewer) return;
        const now = Date.now();
        if (now - lastTap.current < 320) { if (!post.liked) p.onLike(); lastTap.current = 0; } else lastTap.current = now;
      } : undefined}>
      <PostText text={text} fx={st.fx} color={textColor} />
    </div>
    </div>
  ) : null;
  const more = cut && !p.whole && <span className="pst-more" style={{ color: bubble ? st.color : ink }}>Leer más</span>;

  const inside = (
    <>
      {a && (p.whole
        ? <div className="pst-whole"><AttachView a={a} authorId={post.author.id} ink={ink} onOpen={p.onOpenAttach ? () => p.onOpenAttach!(a) : undefined} /></div>
        : <TileMedia a={a} width={inner} big={p.big} ink={ink} framed={framed} />)}
      {look.deco?.place === "above" && <div className="pst-pad"><DecoRow deco={look.deco} live={live} /></div>}
      {words && (bubble
        ? <PostBox box={look.box} base={{ display: "flex", flexDirection: "column", flex: "1 0 auto", borderRadius: 8, background: st.bg, color: st.color }} inner={{ display: "block" }}>{words}{more}</PostBox>
        : <div className="pst-words">{words}{more}</div>)}
      {look.deco && look.deco.place !== "above" && <div className="pst-pad"><DecoRow deco={look.deco} live={live} /></div>}
      <div className="pst-foot" style={{ color: ink }}>
        <div className="pst-by">
          <a href={post.author.handle ? `/${post.author.handle}` : undefined} target={p.newTab ? "_blank" : undefined} rel="noreferrer" tabIndex={-1} aria-hidden="true" style={{ textDecoration: "none", flex: "none" }}
            onClick={e => { if (post.author.handle) peekClick(e, { handle: post.author.handle, userId: post.author.id, name: post.author.name, photo: post.author.photo }); }}>
            <RingAvatar ring={post.author.pro?.tier === "founder" ? post.author.pro.prefs.ring : undefined} size={26}><Avatar a={post.author} size={26} ink={ink} /></RingAvatar>
          </a>
          <span className="pst-who">
            <span className="pst-name"><PostName post={post} ink={ink} size={15} newTab={p.newTab} opId={p.opId} /></span>
            <span className="pst-when" style={{ color: hexAlpha(HEX.test(ink) ? ink : "#ffffff", 0.7) }}>{timeAgo(post.createdAt)}{post.pinned && <span aria-label="Fijado" title="Fijado"><PinIcon size={11} /></span>}</span>
          </span>
        </div>
        <PostActions {...p} ink={HEX.test(ink) ? ink : "#ffffff"} onThread={p.whole ? undefined : p.onOpen} menuEnd />
      </div>
    </>
  );

  const open = p.whole ? undefined : (e: React.MouseEvent) => {
    if ((e.target as Element).closest("a,button,[role=menu]") || window.getSelection()?.toString()) return;
    p.onOpen?.();
  };
  const tier = post.author.pro?.tier ?? (post.author.premium ? "premium" : undefined);
  const cls = ["pst", framed && "pst--framed", p.big && "pst--big", p.whole && "pst--whole", onlyPic && "pst--pic", inner >= 290 && "pst--wide"].filter(Boolean).join(" ");
  return (
    <article ref={root} className={cls} data-tier={tier} onClick={open} aria-label={`${post.author.handle ? `@${post.author.handle}` : "alguien"}: ${text || "imagen"}`}
      style={{ ["--pst-ink" as string]: ink }}>
      {p.meta}
      {framed
        ? <LookFrame look={look} handle={post.author.handle ?? "post"} live={live}>{inside}</LookFrame>
        : <PostBox box={look.box} defaultShape="square" inner={{ display: "flex" }}
            under={pets.length ? <>{pets.map((x, i) => <PetRoam key={x.kind + i} pet={x} live={live} i={i} />)}</> : undefined}
            base={{ display: "flex", background: st.bg, color: ink, boxShadow: !tier && bubbleNeedsEdge(st.bg, p.wallBg) ? `inset 0 0 0 1px ${hexAlpha(ink, 0.14)}` : undefined }}>
            {inside}
          </PostBox>}
    </article>
  );
}

/** The longest word fits on its line in ITS letter (some are twice as wide as others): measured, once per word and letter. */
const wordW = new Map<string, number>();
function measure(word: string, family: string): number {
  const el = document.createElement("span");
  el.textContent = word;
  el.style.cssText = `position:absolute;visibility:hidden;white-space:pre;left:-9999px;font-size:100px;font-family:${family}`;
  document.body.appendChild(el);
  const w = el.getBoundingClientRect().width / 100;
  el.remove();
  return w;
}
function useWordFit(text: string, family: string, font: number, room: number): number {
  const word = useMemo(() => text.split(/\s+/).filter(w => !/^https?:/.test(w)).reduce((a, b) => (b.length > a.length ? b : a), ""), [text]);
  const key = `${family}|${word}`;
  const [w, setW] = useState(() => wordW.get(key) ?? 0);
  useLayoutEffect(() => {
    if (word.length < 5 || word.length > 18) { setW(0); return; }
    const kept = wordW.get(key);
    if (kept) { setW(kept); return; }
    setW(measure(word, family));
    // Its letter may still be on its way.
    let on = true;
    document.fonts?.ready.then(() => { if (!on) return; const v = measure(word, family); wordW.set(key, v); setW(v); });
    return () => { on = false; };
  }, [key, word, family]);
  return w ? Math.max(11, Math.min(font, Math.floor(room / w))) : font;
}

/** The picture of a post in the grid, whole and in its own shape. */
function TileMedia({ a, width, big, ink, framed }: { a: PostAttach; width: number; big?: boolean; ink: string; framed: boolean }) {
  const [broken, setBroken] = useState(false);
  if (a.gone || broken) return <div className="pst-pad"><Gone ink={ink} height={90} /></div>;
  const r = ratioOf(a.src), sticker = a.kind === "sticker";
  return (
    <div className={`pst-media${sticker ? " pst-media--sticker" : ""}${framed ? " pst-media--in" : ""}`} style={{ aspectRatio: `1 / ${mediaRatio(r, a.kind)}` }}>
      <img src={fragSrc(a.src, big && width > 420 ? 720 : 400)} alt="" loading="lazy" decoding="async" draggable={false}
        // The light copy failing asks for the original (ThumbFallback); the original failing = there is no picture.
        onError={e => { if (e.currentTarget.getAttribute("src") === a.src) setBroken(true); }}
        onLoad={e => { const i = e.currentTarget; if (i.naturalWidth && !ratios.has(a.src)) ratios.set(a.src, i.naturalHeight / i.naturalWidth); }} />
    </div>
  );
}
