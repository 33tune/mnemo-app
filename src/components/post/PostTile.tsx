"use client";
/**
 * Un post como pieza (2026-12-26): the post fills its place in the grid — its letter, colors, animation, blinkies, pets and
 * Pro box are the ones it was published with (nothing is stored differently, so every old post turns into a piece by
 * itself). Same data and same actions as PostView. A picture keeps its own shape; a post that is only a picture is all
 * picture. The whole piece opens the conversation (PostOpen); people and buttons do their own thing.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PetRoam, LookFrame, DecoRow } from "@/components/pro/Look";
import { artMoves } from "@/lib/artBoxes";
import { PostBox, RingAvatar, useBoxAnim } from "@/components/pro/ProBits";
import { Avatar, PostActions, PostName, PinIcon, type PostViewProps } from "@/components/wall/WallParts";
import { PxIcon } from "./PxIcon";
import { PostText } from "@/components/wall/PostText";
import { AttachView, BoardImageViewer, Gone, fragSrc } from "@/components/feed/Fragments";
import { cleanLook, postPetsOf, type PostLook } from "@/lib/proCore";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { formatViewCount } from "@/lib/profileCardLayout";
import { hexAlpha } from "@/lib/comments";
import { PicActs } from "./PicActs";
import { PostWhen, agoW } from "./PostWhen";
import { peekClick } from "@/lib/profilePeek";
import { artBox, artTakes, photoRoom } from "@/lib/artBoxes";
import { pieceSkin } from "./pieceSkin";
import { fullText } from "@/lib/postText";
import { postImageWhole } from "@/lib/postImages";
import { storyOf, DEFAULT_POST_STYLE, bubbleNeedsEdge, postFontFamily, resolvePostStyle, type PostAttach, type WallPost } from "@/lib/wall";
import { postFontFace } from "@/lib/postFonts";
import { BIG, cleanMarks } from "@/lib/postMarks";
import { isOfficial } from "@/lib/official";
import { MAX_LINES, PHOTO_EDGE, PRO_ROOM, fillFont, fillLines, firstLines, fitFont, isThin, mediaRatio, postRank, type GridItem } from "@/lib/postGrid";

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

/** A post with a title and a picture: the picture is the whole piece and the title goes over it (a box of its own keeps them apart). */
const coverOver = (post: WallPost, look: PostLook): boolean =>
  !!post.title && post.attach?.kind === "image" && !post.attach.gone && !look.frame && !look.theme && !look.card && !look.box?.bg;

/** A post that is only a picture (2026-12-28): with Pro it is the whole piece, with its frame or without one; everybody else's goes inside the
 * box, with its edge around it. The boxes from before (a theme or a card look) keep it inside too. */
export function photoOf(post: WallPost, look: PostLook): "full" | "in" | undefined {
  if (post.attach?.kind !== "image" || post.attach.gone || post.title || post.body.trim()) return undefined;
  return post.author.pro && !look.theme && !look.card ? "full" : "in";
}

const TURNS = 5;
/** What the grid needs to know about a post. */
export function tileItem(key: string, post: WallPost, extra = 0): GridItem {
  const look = lookOf(post), a = post.attach, art = artBox(look.frame?.art);
  const blk = look.deco?.items.length ?? 0, photo = photoOf(post, look), full = photo === "full";
  return {
    key, text: post.title ?? post.body, size: post.style?.size, k: postFontFace(post.style?.font ?? DEFAULT_POST_STYLE.font).k, ...postRank(post, !post.parentId && isOfficial(post.author.handle)),
    framed: !!(look.frame || look.theme || look.card),
    ...(isThin(post.title ?? post.body, !!a, post.replies) ? { thin: true } : {}), ...(post.replies ? { talk: true } : {}),
    ...(a ? { media: a.kind, ratio: a.gone ? 0.6 : ratioOf(a.src) } : {}),
    extra: full ? extra : extra + (blk ? (blk === 1 ? 30 : Math.ceil(blk / 2) * 24) : 0) + (look.frame && look.frame.bar !== "none" ? 24 : 0) + (art ? artTakes(art, 300).y - 24 : 0) + (post.title !== undefined ? 22 : 0),
    ...(photo ? { photo } : {}), ...(post.author.pro ? { room: PRO_ROOM } : {}),
    ...(coverOver(post, look) ? { over: true } : {}),
  };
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
  const st = resolvePostStyle(post.style);
  useEffect(() => { if (isGothic(st.font)) ensureFont(st.font); }, [st.font]);
  const root = useRef<HTMLElement>(null);
  const pets = postPetsOf(look);
  const live = useBoxAnim(root, pets.some(x => (x.mode ?? "roam") === "roam") || !!look.deco?.items.some(b => b.anim !== "none") || artMoves(look.frame?.art));

  const over = !p.whole && coverOver(post, look);
  const skin = pieceSkin(look, post.style, st, p.ink), { framed, bubble } = skin;
  const photo = photoOf(post, look), alone = photo === "full", edged = photo === "in" && !framed;
  const ink = over || (alone && !p.whole) ? "#ffffff" : skin.ink, textColor = over ? "#ffffff" : skin.textColor;
  const title = post.title?.trim();
  // A cover: in a list, its title and its picture; what it says is read inside.
  const cover = title !== undefined;
  const text = cover ? title : post.body.trim();
  const raw = post.style?.m;
  const marks = useMemo(() => (cover || !raw ? undefined : cleanMarks(raw, 3000).map(m => ({ ...m, e: Math.min(m.e, text.length) })).filter(m => m.e > m.s)), [raw, cover, text]);
  const a = post.attach;
  const onlyPic = !text && !!a && !(cover && post.body);
  const art = artBox(look.frame?.art);
  const inner = width - (framed ? art ? artTakes(art, width).x : (look.frame?.corner || look.theme ? 50 : 34) : 0);
  const family = postFontFamily(st.font), face = postFontFace(st.font);
  const base = fitFont(text, inner - (bubble ? 4 : 0), { size: post.style?.size, big: p.big || p.whole, k: face.k });
  const most = useWordFit(text, family, face.w, inner - (bubble ? 30 : framed ? 8 : 28)) / (marks?.some(m => m.b) ? BIG : 1);
  const start = Math.max(12, Math.min(base, most));
  // The letters fill the place the grid gave the piece (once per place: what is on screen never moves later).
  const [fit, setFit] = useState<number | null>(null);
  const font = Math.max(start, fit ?? 0);

  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el || p.whole || bubble || text.length > 140) { setFit(null); return; }
    if (over) { setFit(null); return; }
    const box = el.closest<HTMLElement>(".pst-words"), foot = root.current?.querySelector<HTMLElement>(".pst-foot");
    if (!box || !foot) return;
    el.style.fontSize = `${start}px`;
    const room = () => foot.getBoundingClientRect().top - box.getBoundingClientRect().top - (el.parentElement!.offsetHeight);
    let free = room() - (title ? el.closest(".pst-words")!.scrollHeight - el.parentElement!.offsetHeight : 0), size = start;
    const top = Math.min(fillFont(width, p.big) * face.k, most);
    // Bigger while it still fits: it only uses what its own piece has left, so nothing else changes.
    const h0 = el.offsetHeight, total = h0 + free - 6;
    while (free > 14 && size < top) {
      const next = Math.min(top, Math.ceil(size * 1.08));
      if (next === size) break;
      el.style.fontSize = `${next}px`;
      if (el.scrollHeight > total) { el.style.fontSize = `${size}px`; break; }
      size = next; free = total - el.scrollHeight;
    }
    setFit(size > start ? size : null);
  }, [text, start, most, width, p.whole, p.big, bubble, family]);
  // How much of a long text shows, settled before it is painted: first every piece of the band takes its lines, then the text
  // goes on into whatever place the band left it (a few turns: two in a column share it). «Leer más» is only there when something really does not fit.
  const at = `${font}|${width}|${text}`;
  const [shown, setShown] = useState({ at: "", turn: 0, lines: MAX_LINES, cut: false });
  const now = shown.at === at ? shown : { at, turn: 0, lines: MAX_LINES, cut: false };
  const cut = now.cut && !p.whole;
  useLayoutEffect(() => {
    const el = body.current;
    if (!el || p.whole || text.length <= 60 || now.turn >= TURNS) return;
    const line = font * face.lh, total = Math.round(el.scrollHeight / line);
    let lines = firstLines(total);
    if (now.turn) {
      const said = el.closest(".pst-text")!, box = said.parentElement!, more = box.querySelector<HTMLElement>(".pst-more");
      const left = box.getBoundingClientRect().bottom - (more ?? said).getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).paddingBottom);
      if (now.cut) lines = fillLines(total, now.lines, left, line, more?.offsetHeight ?? 0);
      else {
        lines = now.lines;
        // All of it shows and there is still a hole under it: bigger letters (a short text already did this, above).
        const h = el.scrollHeight;
        if (text.length > 140 && !bubble && left > line * 2) {
          let size = Math.floor(Math.min(font * Math.sqrt((h + left) / h), font * 1.6, fillFont(width, p.big) * face.k, most));
          for (let i = 0; i < 4 && size > font; i++, size--) {
            el.style.fontSize = `${size}px`;
            if (el.scrollHeight <= h + left - 4) { setFit(size); setShown({ at: `${size}|${width}|${text}`, turn: TURNS, lines, cut: false }); return; }
          }
          el.style.fontSize = `${font}px`;
        }
      }
    }
    setShown({ at, turn: now.turn && !now.cut ? TURNS : now.turn + 1, lines, cut: lines < total });
  }, [at, now.turn, p.whole]); // eslint-disable-line react-hooks/exhaustive-deps
  // A neighbour settled after this one and left it more place: one last look, only for a text that is cut.
  const looked = useRef("");
  useEffect(() => {
    if (!cut || now.turn < TURNS || looked.current === at) return;
    const id = requestAnimationFrame(() => {
      const box = body.current?.closest(".pst-text")?.parentElement, more = box?.querySelector(".pst-more");
      looked.current = at;
      if (box && more && box.getBoundingClientRect().bottom - more.getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).paddingBottom) >= font * face.lh) setShown(s => ({ ...s, turn: 1 }));
    });
    return () => cancelAnimationFrame(id);
  }, [at, cut, now.turn]); // eslint-disable-line react-hooks/exhaustive-deps
  // Its letter arrived later: the lines are others.
  useEffect(() => {
    if (p.whole || text.length <= 60 || !document.fonts || document.fonts.status === "loaded") return;
    let on = true;
    document.fonts.ready.then(() => { if (on) setShown(s => (s.turn >= TURNS ? { ...s, turn: 1 } : s)); });
    return () => { on = false; };
  }, [at, p.whole]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastTap = useRef(0);
  const words = text ? (
    <div className="pst-text">
    <div ref={body} className={p.whole ? undefined : "pst-text__cut"}
      style={{ color: textColor, fontFamily: family, fontWeight: face.w, lineHeight: face.lh, fontSize: font, WebkitLineClamp: p.whole || (now.turn && !now.cut) ? undefined : now.lines, paddingBottom: cut ? 0 : undefined }}
      // Opened, on a phone: two taps = like.
      onPointerUp={p.whole ? e => {
        if (e.pointerType !== "touch" || !p.viewer) return;
        const now = Date.now();
        if (now - lastTap.current < 320) { if (!post.liked) p.onLike(); lastTap.current = 0; } else lastTap.current = now;
      } : undefined}>
      <PostText text={text} fx={st.fx} color={textColor} marks={marks} />
    </div>
    </div>
  ) : null;
  // In a list a cover brings only how its text starts; opened, the rest.
  const [full, setFull] = useState<string | null>(null);
  const cutBody = cover && post.body.length >= 240;
  useEffect(() => {
    if (!p.whole || !cutBody) return;
    let on = true;
    fullText(post.id).then(t => { if (on) setFull(t); });
    return () => { on = false; };
  }, [p.whole, cutBody, post.id]);
  const story = cover && storyOf(title, p.whole && full || post.body);
  // In the grid a title is all there is: what it says is inside.
  const read = p.whole && story && <div className="pst-read" style={{ color: ink }}>{story}</div>;
  const more = cut && <span className="pst-more" style={{ color: bubble ? st.color : ink }}>Leer más</span>;

  // A big one says how big its conversation is: a label over the picture, or in its corner.
  const chip = p.big && post.replies > 0 && (
    <button type="button" className="pst-chip" onClick={p.onOpen} aria-label={`Respuestas (${post.replies})`}><PxIcon n="msg" s={2.6} /><span>{formatViewCount(post.replies)}</span></button>
  );
  const opener = read && (bubble || !words) && <div style={{ display: "flex", flexDirection: "column" }}>{read}</div>;
  const foot = <Foot {...p} ink={HEX.test(ink) ? ink : "#ffffff"} room={inner - (framed ? 0 : 18)} />;
  // Somebody else's picture, used again: whose it is.
  const from = a?.kind === "image" && !a.gone && a.ownerHandle && a.ownerId !== post.author.id && <span className="pst-from">Foto de <span data-no-i18n="">@{a.ownerHandle}</span></span>;
  const inside = over ? (
    <div className="pst-over" style={{ minHeight: Math.round(inner * mediaRatio(ratioOf(a!.src), "image", p.big)) }}>
      <TileMedia a={a!} width={inner} big={p.big} ink={ink} framed={false}><PicActs {...p} />{chip}</TileMedia>
      <div className="pst-over__in">
        {words}
        {look.deco && <div className="pst-pad"><DecoRow deco={look.deco} live={live} /></div>}
        <Foot {...p} ink={ink} room={inner - 18} />
      </div>
    </div>
  ) : (
    <>
      {p.whole && cover && words && !bubble && <><div className="pst-words pst-words--t">{words}</div>{foot}</>}
      {a && (p.whole
        ? <div className={edged ? "pst-whole pst-whole--edge" : "pst-whole"}><AttachView a={a} authorId={post.author.id} ink={ink} onOpen={p.onOpenAttach ? () => p.onOpenAttach!(a) : undefined} /></div>
        : <TileMedia a={a} width={edged ? inner - PHOTO_EDGE * 2 : inner} big={p.big && !photo} ink={ink} framed={framed} edged={edged}><PicActs {...p} />{from}{chip}</TileMedia>)}
      {look.deco?.place === "above" && <div className="pst-pad"><DecoRow deco={look.deco} live={live} /></div>}
      {words && (bubble
        ? <PostBox box={look.box} base={{ display: "flex", flexDirection: "column", flex: "1 0 auto", borderRadius: 8, background: st.bg, color: st.color }} inner={{ display: "block" }}>{words}{more}</PostBox>
        : p.whole && cover ? <div className="pst-words">{read}</div> : <div className="pst-words">{words}{more}{read}</div>)}
      {opener}
      {look.deco && look.deco.place !== "above" && <div className="pst-pad"><DecoRow deco={look.deco} live={live} /></div>}
      {chip && !a && <div className="pst-chiprow">{chip}</div>}
      {!(p.whole && cover && words && !bubble) && foot}
    </>
  );

  // ── Only a picture, with Pro: it is the whole piece, under its frame (or edge to edge without one) ──
  const [shape, setShape] = useState<number | undefined>(() => ratioOf(a?.src));
  const [zoom, setZoom] = useState(false);
  if (alone) {
    const img = <PhotoImg a={a!} big={p.whole || width > 420} onShape={setShape} />, tall = Math.max(0.2, Math.min(3, shape ?? 1));
    const who = `${post.author.handle ? `@${post.author.handle}` : "alguien"}: imagen`, cls = `pst pst--photo${framed ? " pst--framed" : ""}`, tier = framed ? undefined : post.author.pro!.tier;
    const box = (inner: React.ReactNode, min?: number) => framed
      ? <LookFrame look={look} handle={post.author.handle ?? "post"} live={live} photo={img}><div className="pst-photo" style={{ minHeight: min }}>{inner}</div></LookFrame>
      : <div className="pst-photo" style={{ minHeight: min }}>{img}{pets.map((x, i) => <PetRoam key={x.kind + i} pet={x} live={live} i={i} />)}{inner}</div>;
    const at = art ? photoRoom(art, width) : { x: framed ? 6 : 0, b: 0 };
    const deco = look.deco && <DecoRow deco={look.deco} live={live} />;
    // Opened: as wide as it can be without being taller than the screen, and who under it.
    if (p.whole) return (
      <>
        <article ref={root} className={`${cls} pst--whole`} data-tier={tier} aria-label={who} style={{ ["--pst-ink" as string]: "#f5f5f7", width: `min(100%, 70vh / ${tall})`, aspectRatio: `1 / ${tall}`, alignSelf: "center", cursor: "zoom-in" }}
          onClick={e => { if (!(e.target as Element).closest("a,button")) setZoom(true); }}>{box(null)}</article>
        {deco && <div className="pst-pad">{deco}</div>}
        <div className="pst pst--whole" style={{ flex: "none" }}><Foot {...p} ink="#f5f5f7" room={width - 18} /></div>
        <PicActs {...p} open />
        <PostActions {...p} ink="#f5f5f7" onThread={undefined} onReply={undefined} bar />
        {zoom && <BoardImageViewer a={a!} onClose={() => setZoom(false)} />}
      </>
    );
    return (
      <article ref={root} className={cls} data-tier={tier} aria-label={who} style={{ ["--pst-ink" as string]: "#ffffff" }} onClick={e => { if (!(e.target as Element).closest("a,button,[role=menu]")) p.onOpen?.(); }}>
        {p.meta}
        {box(<>
          <PicActs {...p} />{chip}
          <div className="pst-photo__foot" style={{ padding: `0 ${at.x}px ${at.b}px` }}>{from}{deco}<Foot {...p} ink="#ffffff" room={width - at.x * 2 - 14} /></div>
        </>, Math.max(90, Math.round(width * mediaRatio(ratioOf(a!.src), "image"))))}
      </article>
    );
  }
  const open = p.whole ? undefined : (e: React.MouseEvent) => {
    if ((e.target as Element).closest("a,button,[role=menu]") || window.getSelection()?.toString()) return;
    p.onOpen?.();
  };
  const tier = post.author.pro?.tier ?? (post.author.premium ? "premium" : undefined);
  const cls = ["pst", framed && "pst--framed", p.big && "pst--big", p.whole && "pst--whole", onlyPic && "pst--pic", cover && "pst--titled", over && "pst--over"].filter(Boolean).join(" ");
  return (
    <>
    <article ref={root} className={cls} data-tier={tier} onClick={open} aria-label={`${post.author.handle ? `@${post.author.handle}` : "alguien"}: ${text || "imagen"}`}
      style={{ ["--pst-ink" as string]: ink }}>
      {p.meta}
      {framed
        ? <LookFrame look={look} handle={post.author.handle ?? "post"} live={live}>{inside}</LookFrame>
        : <PostBox box={look.box} defaultShape="square" inner={{ display: "flex" }}
            under={pets.length ? <>{pets.map((x, i) => <PetRoam key={x.kind + i} pet={x} live={live} i={i} />)}</> : undefined}
            base={{ display: "flex", background: st.bg, color: ink, boxShadow: !tier && (edged || bubbleNeedsEdge(st.bg, p.wallBg)) ? `inset 0 0 0 1px ${hexAlpha(ink, edged ? 0.34 : 0.14)}` : undefined }}>
            {inside}
          </PostBox>}
    </article>
    {p.whole && <PicActs {...p} open />}
    {p.whole && <PostActions {...p} ink="#f5f5f7" onThread={undefined} onReply={undefined} bar />}
    </>
  );
}

/** Who, in one line with the numbers. When it does not all fit, the answers' count goes first and the photo next: the @ and the heart always stay. */
function Foot(p: PostViewProps & { room: number; big?: boolean; whole?: boolean; onOpen?: () => void }) {
  const { post, ink } = p, a = post.author;
  const size = p.whole ? 32 : 26;
  const name = 12 + ((a.handle?.length ?? 7) + 1) * 7.6 + (a.pro || a.premium ? 24 : 0) + (p.opId && a.id === p.opId ? 46 : 0);
  const likes = 28 + (post.likes > 0 ? String(formatViewCount(post.likes)).length * 8 : 0);
  const talk = p.big || !post.replies ? 0 : 30 + String(formatViewCount(post.replies)).length * 8;
  const when = agoW(post.createdAt), most = Math.min(name, 170) + when;
  const showTalk = !!talk && size + 6 + most + likes + talk <= p.room;
  const showFace = p.whole || size + 6 + most + likes <= p.room;
  // Not even the @ and the heart fit (a narrow box with a wide frame): the numbers go under the name, which is never cut to two letters.
  const two = !p.whole && most + likes > p.room;
  const on = post.liked;
  // With a title: who, and always its three numbers (in a line of their own when they do not fit next to the name).
  if (post.title !== undefined && !p.whole) {
    const num = (v: number) => (v > 0 ? 26 + String(formatViewCount(v)).length * 8 : 26);
    const all = (p.big ? 0 : num(post.replies)) + num(post.likes) + num(post.reposts ?? 0);
    const apart = size + 12 + most + all > p.room;
    // Very narrow: the time would leave the name in two letters. It goes with the numbers, in the repost's place (that one is inside the
    // post); when the numbers are long too, it stays and the photo goes.
    const tight = apart && 14 + most > p.room, low = tight && all - num(post.reposts ?? 0) + when <= p.room + 14;
    return (
      <div className={`pst-foot pst-foot--t${apart ? " pst-foot--rows" : ""}`} style={{ color: ink }}>
        <span className="pst-by">
          {(!tight || low) && <a href={a.handle ? `/${a.handle}` : undefined} target={p.newTab ? "_blank" : undefined} rel="noreferrer" tabIndex={-1} aria-hidden="true" style={{ textDecoration: "none", flex: "none" }}
            onClick={e => { if (a.handle) peekClick(e, { handle: a.handle, userId: a.id, name: a.name, photo: a.photo }); }}><Avatar a={a} size={apart ? 20 : 24} ink={ink} /></a>}
          <span className="pst-name"><PostName post={post} ink={ink} size={13} newTab={p.newTab} opId={p.opId} /></span>
          {!low && <PostWhen iso={post.createdAt} />}
        </span>
        <span className="pst-nums">
          {!p.big && <button type="button" className="pst-n" onClick={p.onOpen} aria-label={`Respuestas (${post.replies})`}><PxIcon n="msg" s={2} />{post.replies > 0 && <span>{formatViewCount(post.replies)}</span>}</button>}
          <button type="button" className="pst-n" onClick={p.viewer ? p.onLike : undefined} aria-pressed={on} disabled={!p.viewer} title={p.viewer ? undefined : "Inicia sesión"} aria-label={`${on ? "Quitar me gusta" : "Me gusta"} (${post.likes})`}><PxIcon n={on ? "heart" : "heartO"} s={2.1} />{post.likes > 0 && <span>{formatViewCount(post.likes)}</span>}</button>
          {low && <PostWhen iso={post.createdAt} />}
          {!low && all + 4 <= p.room && <button type="button" className="pst-n" onClick={p.viewer ? p.onRepost : undefined} aria-pressed={!!post.reposted} disabled={!p.viewer || !p.onRepost} aria-label={`Repostear en mi muro (${post.reposts ?? 0})`}><PxIcon n="rep" s={1.9} />{(post.reposts ?? 0) > 0 && <span>{formatViewCount(post.reposts ?? 0)}</span>}</button>}
        </span>
      </div>
    );
  }
  return (
    <div className={two ? "pst-foot pst-foot--two" : "pst-foot"} style={{ color: ink }}>
      {showFace && (
        <a href={a.handle ? `/${a.handle}` : undefined} target={p.newTab ? "_blank" : undefined} rel="noreferrer" tabIndex={-1} aria-hidden="true" style={{ textDecoration: "none", flex: "none" }}
          onClick={e => { if (a.handle) peekClick(e, { handle: a.handle, userId: a.id, name: a.name, photo: a.photo }); }}>
          <RingAvatar ring={a.pro?.tier === "founder" ? a.pro.prefs.ring : undefined} size={size}><Avatar a={a} size={size} ink={ink} /></RingAvatar>
        </a>
      )}
      <span className="pst-name"><PostName post={post} ink={ink} size={14} newTab={p.newTab} opId={p.opId} /></span>
      <PostWhen iso={post.createdAt} />
      {post.pinned && <span className="pst-when" aria-label="Fijado" title="Fijado"><PinIcon size={12} /></span>}
      <span className="pst-gap" style={{ flex: 1 }} />
      {!p.whole && (
        <button type="button" className="pst-n" onClick={p.viewer ? p.onLike : undefined} aria-pressed={on} disabled={!p.viewer} title={p.viewer ? undefined : "Inicia sesión"}
          aria-label={`${on ? "Quitar me gusta" : "Me gusta"} (${post.likes})`}>
          <PxIcon n={on ? "heart" : "heartO"} s={2.2} />{post.likes > 0 && <span>{formatViewCount(post.likes)}</span>}
        </button>
      )}
      {!p.whole && showTalk && (
        <button type="button" className="pst-n" onClick={p.onOpen} aria-label={`Respuestas (${post.replies})`}>
          <PxIcon n="msg" s={1.9} />{post.replies > 0 && <span>{formatViewCount(post.replies)}</span>}
        </button>
      )}
    </div>
  );
}

/** The longest word fits on its line in ITS letter (some are twice as wide as others): measured, once per word and letter. */
const wordW = new Map<string, number>();
function measure(word: string, family: string, weight: number): number {
  const el = document.createElement("span");
  el.textContent = word;
  el.style.cssText = `position:absolute;visibility:hidden;white-space:pre;left:-9999px;font-size:100px;font-weight:${weight};font-family:${family}`;
  document.body.appendChild(el);
  const w = el.getBoundingClientRect().width / 100;
  el.remove();
  return w;
}
/** The biggest size at which the longest word still fits on a line. */
function useWordFit(text: string, family: string, weight: number, room: number): number {
  const word = useMemo(() => text.split(/\s+/).filter(w => !/^https?:/.test(w)).reduce((a, b) => (b.length > a.length ? b : a), ""), [text]);
  const key = `${family}|${word}`;
  const [w, setW] = useState(() => wordW.get(key) ?? 0);
  useLayoutEffect(() => {
    if (word.length > 18) { setW(0); return; }
    const kept = wordW.get(key);
    if (kept) { setW(kept); return; }
    setW(measure(word, family, weight));
    // Its letter may still be on its way.
    let on = true;
    document.fonts?.ready.then(() => { if (!on) return; const v = measure(word, family, weight); wordW.set(key, v); setW(v); });
    return () => { on = false; };
  }, [key, word, family, weight]);
  return w ? Math.floor(room / w) : 200;
}

/** A picture that fills its box. */
function PhotoImg({ a, big, onShape }: { a: PostAttach; big?: boolean; onShape?: (r: number) => void }) {
  const shaped = (i: HTMLImageElement | null) => {
    if (!i?.naturalWidth) return;
    const r = i.naturalHeight / i.naturalWidth;
    if (!ratios.has(a.src)) ratios.set(a.src, r);
    onShape?.(r);
  };
  return <img className="pst-photo__img" src={fragSrc(a.src, big ? 720 : 400)} alt="" loading="lazy" decoding="async" draggable={false}
    onError={e => { const i = e.currentTarget, at = i.getAttribute("src") ?? ""; if (at !== a.src && postImageWhole(at) === a.src) i.src = a.src; }}
    onLoad={e => shaped(e.currentTarget)} />;
}

/** The picture of a post in the grid, whole and in its own shape. */
function TileMedia({ a, width, big, ink, framed, edged, children }: { a: PostAttach; width: number; big?: boolean; ink: string; framed: boolean; /** Inside its box, with air around it. */ edged?: boolean; children?: React.ReactNode }) {
  const [broken, setBroken] = useState(false);
  if (a.gone || broken) return <div className="pst-pad"><Gone ink={ink} height={90} /></div>;
  const r = ratioOf(a.src), sticker = a.kind === "sticker";
  return (
    <div className={`pst-media${sticker ? " pst-media--sticker" : ""}${framed ? " pst-media--in" : edged ? " pst-media--edge" : ""}`} style={{ aspectRatio: `1 / ${mediaRatio(r, a.kind, big)}` }}>
      <img src={fragSrc(a.src, big && width > 420 ? 720 : 400)} alt="" loading="lazy" decoding="async" draggable={false}
        // The light copy failing asks for the original (ThumbFallback); the original failing = there is no picture.
        onError={e => { const i = e.currentTarget, at = i.getAttribute("src") ?? ""; if (at === a.src) setBroken(true); else if (postImageWhole(at) === a.src) i.src = a.src; }}
        onLoad={e => { const i = e.currentTarget; if (i.naturalWidth && !ratios.has(a.src)) ratios.set(a.src, i.naturalHeight / i.naturalWidth); }} />
      {children}
    </div>
  );
}
