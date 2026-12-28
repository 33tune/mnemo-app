"use client";
/**
 * Un muro en grande (2026-12-28): a whole tab of Social for somebody's wall, or for mine. It keeps its owner's colors and letter; what the
 * owner says it is (Fotos, Blog, Charlas, De todo) decides how it is laid out (lib/wallKinds.ts). Same posts, same actions and same database
 * reads as the back of the card (useWall): only the shape changes.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { wallAuthors, wallCard } from "@/lib/wallAuthors";
import { postKey, useWall, type WallState } from "@/hooks/useWall";
import { useFavorite } from "@/hooks/useFavorite";
import { Avatar, RepostGlyph, WallBody, type WallViewCtl } from "@/components/wall/WallParts";
import { PostGrid, SkelGrid } from "@/components/post/PostGrid";
import { PostTile, learnRatio, ratioOf, tileItem } from "@/components/post/PostTile";
import { PxIcon } from "@/components/post/PxIcon";
import { fragSrc } from "@/components/feed/Fragments";
import { GAP, columnsFor, guessHeight, wallRanks } from "@/lib/postGrid";
import { WALL_CHIPS, WALL_KINDS, chipOf, chipShows, cleanKind, guessKind, layoutFor, masonry, type WallChip, type WallKind } from "@/lib/wallKinds";
import { postFontFamily, readableOn, resolveWallLook, storyOf, wallShown, type PostAuthor, type WallPost } from "@/lib/wall";
import { POST_FONT_META, postFontFace } from "@/lib/postFonts";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { timeAgo } from "@/lib/comments";
import { formatViewCount } from "@/lib/profileCardLayout";
import { avatarSrc } from "@/lib/thumbImages";
import type { ProfileCardData } from "@/types";

export interface BigWallDemo { author: PostAuthor; card: ProfileCardData; w: WallState }
/** What Social's bar needs to know: the color this wall's tab takes. */
export type WallFace = { bg: string; ink: string };

const HEX = /^#[0-9a-f]{6}$/i;
/** The letter of the @: the card's when it is one that arrives, else the wall's. */
const nameFontOf = (card: ProfileCardData, wall: string) => (card.nameFont && (POST_FONT_META[card.nameFont] || isGothic(card.nameFont)) ? card.nameFont : wall);

export function BigWall({ id, card: live, onKind, onFace, onBack, phone, newTab, visiting, demo }: {
  /** Whose. */
  id: string;
  /** My own card, as it is in the editor right now. */
  card?: ProfileCardData;
  /** Mine, in my room: what it is can be changed. */
  onKind?: (k: WallKind) => void;
  onFace?: (f: WallFace) => void;
  /** A phone: it is the whole screen, with a way back. */
  onBack?: () => void;
  phone?: boolean;
  newTab?: boolean;
  /** This page is already their card: «Ver su card» only closes this. */
  visiting?: () => void;
  demo?: BigWallDemo;
}) {
  const real = useWall(demo ? undefined : id, !demo);
  const w = demo?.w ?? real;
  const [got, setGot] = useState<{ author: PostAuthor; card: ProfileCardData | null } | null | undefined>(demo);
  useEffect(() => {
    if (demo) return;
    let on = true;
    setGot(undefined);
    wallCard(createClient(), id).then(x => { if (on) setGot(x); });
    return () => { on = false; };
  }, [id, demo]);
  const card = live ?? got?.card ?? null, author = got?.author;
  const look = useMemo(() => (card ? resolveWallLook(card) : null), [card]);
  const bg = look && HEX.test(look.bg) ? look.bg : "#0b0b0d", ink = readableOn(look && HEX.test(look.color) ? look.color : "#f5f5f7", bg);
  const face = useRef(onFace); face.current = onFace;
  useEffect(() => { if (got !== undefined) face.current?.({ bg, ink }); }, [bg, ink, got]);

  const nameFont = card && look ? nameFontOf(card, look.font) : "DM Sans";
  useEffect(() => { if (isGothic(nameFont)) ensureFont(nameFont); }, [nameFont]);

  // What it is: what its owner said, or what it looks like (decided once, with its first posts).
  const guess = useRef<WallKind | null>(null);
  if (!guess.current && w.loaded) guess.current = guessKind(w.posts);
  const kind: WallKind = cleanKind(card?.commentsBox?.kind) ?? guess.current ?? "todo";
  const [picked, setPicked] = useState<{ kind: WallKind; chip: WallChip | null } | null>(null);
  const chip = picked?.kind === kind ? picked.chip : chipOf(kind);
  const layout = layoutFor(kind, chip);
  /** «Así lo ven los demás». */
  const [plain, setPlain] = useState(false);
  const mine = w.isOwner && !plain;

  const posts = useMemo(() => w.posts.filter(p => chipShows(chip, p)), [w.posts, chip]);
  // A filter with few posts in what is loaded looks further back, a few pages at a time.
  const tries = useRef({ at: "", n: 0 });
  useEffect(() => {
    const at = `${id}:${chip}`;
    if (tries.current.at !== at) tries.current = { at, n: 0 };
    if (!w.loaded || !w.more || posts.length >= 12 || tries.current.n >= 5) return;
    tries.current.n++;
    w.loadMore();
  }, [w.posts.length, w.loaded, w.more, posts.length, chip, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handle = author?.handle ?? card?.handle?.replace(/^@/, "") ?? "";
  const phrase = card?.status?.trim();
  const closed = !!card && !wallShown(card) && !w.isOwner;
  const name = `@${handle}`, nameK = postFontFace(nameFont).k;
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const small = !!phone || width < 720;
  const size = Math.max(26, Math.min(small ? 46 : 76, ((small ? (width || 390) * 0.92 - (onBack ? 0 : 92) : (width || 1000) * 0.46)) / Math.max(6, name.length * 0.56 * nameK)));

  const head = (ctl: WallViewCtl) => (
    <header className={`bw-head${small ? " bw-head--s" : ""}`}>
      {onBack && (
        <div className="bw-top">
          <button type="button" className="bw-back" onClick={onBack} aria-label="Volver"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg></button>
          <span style={{ flex: 1 }} />
          <Acts w={w} id={id} handle={handle} mine={mine} newTab={newTab} visiting={visiting} small write={ctl.write} />
        </div>
      )}
      <div className="bw-who">
        {!small && (card?.photo && /^https?:/.test(card.photo) ? <img className="bw-pic" src={avatarSrc(card.photo)} alt="" draggable={false} /> : author && <span className="bw-pic"><Avatar a={author} size={108} /></span>)}
        <div className="bw-name">
          <h2 data-no-i18n="" style={{ fontFamily: postFontFamily(nameFont), fontWeight: postFontFace(nameFont).w, fontSize: size * nameK }}>{name}</h2>
          {phrase && <p data-no-i18n="">{phrase}</p>}
        </div>
        {!onBack && (
          <div className="bw-side">
            <div className="bw-row">
              {w.isOwner && <button type="button" className="bw-btn" aria-pressed={plain} aria-label={plain ? "Volver a mi vista" : "Así lo ven los demás"} onClick={() => setPlain(v => !v)}><Eye />{!small && (plain ? "Volver a mi vista" : "Así lo ven los demás")}</button>}
              <Acts w={w} id={id} handle={handle} mine={mine} newTab={newTab} visiting={visiting} small={small} bare={small && w.isOwner} write={ctl.write} />
            </div>
            {mine && onKind && !small && <Kinds kind={kind} onKind={k => { setPicked(null); onKind(k); }} />}
          </div>
        )}
      </div>
      {mine && onKind && small && <Kinds kind={kind} onKind={k => { setPicked(null); onKind(k); }} />}
      {!(small && mine && onKind) && <div className="bw-chips" role="group" aria-label="Qué mostrar">
        {WALL_CHIPS.map(c => <button key={c.id} type="button" aria-pressed={chip === c.id} onClick={() => setPicked({ kind, chip: chip === c.id ? null : c.id })}>{c.label}</button>)}
      </div>}
    </header>
  );
  const list = (ctl: WallViewCtl) => {
    const o: LayoutProps = { posts, ctl, ink, bg, owner: id, small, mine, w, handle };
    if (!w.loaded || got === undefined) return <SkelGrid tint={ink} />;
    if (closed) return <p className="bw-none">Su muro está cerrado</p>;
    if (!posts.length) return w.more && tries.current.n < 5 ? <SkelGrid tint={ink} /> : (
      <div className="bw-none"><p>{chip === "fotos" ? (mine ? "Todavía no subiste fotos" : "Todavía no hay fotos") : chip === "reposts" ? (mine ? "Lo que reposteas queda aquí" : "Todavía no reposteó nada") : chip === "charlas" ? "Todavía no hay charlas" : "Todavía no hay posts"}</p>
        {mine && chip !== "reposts" && <button type="button" className="bw-btn bw-btn--main" onClick={ctl.write}><Plus />Publicar</button>}</div>
    );
    if (layout === "photos") return <Photos {...o} />;
    if (layout === "blog") return <Blog {...o} />;
    if (layout === "talk") return <Talk {...o} />;
    return <Mixed {...o} />;
  };
  return (
    <div ref={root} className={`bw${phone ? " bw--phone" : ""}`} data-light={ink === "#17151c" || readableOn("#111111", bg) === "#111111" ? "" : undefined}
      style={{ background: bg, color: ink, ["--bw-ink" as string]: ink, ["--bw-bg" as string]: bg, ["--bw-font" as string]: postFontFamily(look?.font ?? "DM Sans") }}>
      {got === null ? <p className="bw-none">Este muro ya no está</p> : (
        <WallBody w={w} ink={ink} accent={look?.accent ?? "#ff4d6d"} wallBg={bg} ownerHandle={handle} newTab={newTab}
          loginHref={`/login?next=${typeof location !== "undefined" ? encodeURIComponent(location.pathname) : "/"}`}
          view={ctl => (
            <div className="bw-scroll">
              {head(ctl)}
              {list(ctl)}
              <End on={w.loaded && w.more && !closed} at={w.posts.length} more={w.loadMore} />
            </div>
          )} />
      )}
    </div>
  );
}

const Eye = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" aria-hidden><path d="M2 12s3.800-6.500 10-6.500S22 12 22 12s-3.800 6.500-10 6.500S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const Plus = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>;
const Star = ({ on }: { on: boolean }) => <svg width="15" height="15" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="m12 3.500 2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.800z" /></svg>;
const CardIcon = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" aria-hidden><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6" /></svg>;
const Pen = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" aria-hidden><path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19z" /></svg>;

/** Mine: «Publicar». Somebody's: favorite, write to them, their card. */
function Acts({ w, id, handle, mine, newTab, visiting, small, bare, write }: { w: WallState; id: string; handle: string; mine: boolean; newTab?: boolean; visiting?: () => void; small?: boolean; /** Only its icon. */ bare?: boolean; write: () => void }) {
  const fav = useFavorite(w.isOwner ? undefined : id);
  if (mine) return <button type="button" className="bw-btn bw-btn--main" onClick={write} aria-label="Publicar"><Plus />{!bare && "Publicar"}</button>;
  const next = `/login?next=${typeof location !== "undefined" ? encodeURIComponent(location.pathname) : "/"}`;
  return <>
    {!w.isOwner && (fav.signedOut ? <a className="bw-btn bw-btn--main" href={next}><Star on={false} />{small ? "Favorito" : "Agregar a favoritos"}</a>
      : <button type="button" className="bw-btn bw-btn--main" aria-pressed={fav.liked} onClick={fav.toggle}><Star on={fav.liked} />{fav.liked ? "En favoritos" : small ? "Favorito" : "Agregar a favoritos"}</button>)}
    {!w.isOwner && w.viewer && w.canWrite && <button type="button" className="bw-btn" onClick={write} aria-label={`Escribir en el muro de @${handle}`}><Pen />{!small && "Escribirle"}</button>}
    {bare ? null : visiting ? <button type="button" className="bw-btn" onClick={visiting}><CardIcon />{small ? "Su card" : "Ver su card"}</button>
      : <a className="bw-btn" href={`/${handle}`} {...(newTab ? { target: "_blank", rel: "noreferrer" } : null)}><CardIcon />{w.isOwner ? "Mi card" : small ? "Su card" : "Ver su card"}</a>}
  </>;
}

const KIND_ART: Record<WallKind, React.ReactNode> = {
  fotos: <path d="M3 3h8v11H3zM13 3h8v6h-8zM3 16h8v5H3zM13 11h8v10h-8z" />,
  blog: <path d="M3 4h18v2.500H3zM3 9h18v2.500H3zM3 14h18v2.500H3zM3 19h11v2.500H3z" />,
  charlas: <path d="M3 3h18v5H3zM7 10h14v4H7zM7 16h14v5H7z" />,
  todo: <path d="M3 3h8v8H3zM13 3h8v13h-8zM3 13h8v8H3zM13 18h8v3h-8z" />,
};
function Kinds({ kind, onKind }: { kind: WallKind; onKind: (k: WallKind) => void }) {
  return (
    <div className="bw-kinds" role="radiogroup" aria-label="Mi muro es">
      <span>Mi muro es</span>
      {WALL_KINDS.map(k => <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => onKind(k.id)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>{KIND_ART[k.id]}</svg>{k.label}</button>)}
    </div>
  );
}

/** The end of what is loaded is near: the next page. */
function End({ on, at, more }: { on: boolean; at: number; more: () => void }) {
  const ref = useRef<HTMLDivElement>(null), run = useRef(more); run.current = more;
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run.current(); } }, { root: el.closest(".bw-scroll"), rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [on, at]);
  return <div ref={ref} aria-hidden style={{ height: 1 }} />;
}

interface LayoutProps { posts: WallPost[]; ctl: WallViewCtl; ink: string; bg: string; owner: string; small: boolean; mine: boolean; w: WallState; handle: string }
const From = ({ p, owner }: { p: WallPost; owner: string }) => (p.repost && p.author.id !== owner ? <span className="bw-from"><RepostGlyph size={13} />de <span data-no-i18n="">@{p.author.handle}</span></span> : null);

/** Fotos: columns of the same width, every photo in its own shape. */
function Photos({ posts, ctl, ink, owner }: LayoutProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // A photo gets its place once its shape is known; the ones already there stay.
  const [ready, setReady] = useState(0);
  const first = posts[0] ? postKey(posts[0]) : "";
  useEffect(() => {
    let on = true;
    Promise.race([Promise.all(posts.map(p => learnRatio(p.attach!.src))), new Promise(r => setTimeout(r, 1500))]).then(() => { if (on) setReady(posts.length); });
    return () => { on = false; };
  }, [posts.length, first]); // eslint-disable-line react-hooks/exhaustive-deps
  const cols = Math.max(2, Math.min(6, columnsFor(width || 360)));
  const cw = (width - GAP * (cols - 1)) / cols;
  const shown = posts.slice(0, ready);
  const places = useMemo(() => masonry(shown.map(p => guessHeight({ ...tileItem(postKey(p), p), ratio: ratioOf(p.attach?.src), room: 0 }, cw)), cols, GAP),
    [shown.map(postKey).join(), cols, cw]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className="bw-photos" style={{ gap: GAP }}>
      {width > 0 && places.map((c, i) => (
        <div key={i} style={{ gap: GAP }}>
          {c.map(k => { const p = shown[k]; return p && (
            <div key={postKey(p)} className="bw-photo"><PostTile {...ctl.acts(p)} ink={ink} width={cw} onOpen={() => ctl.open(p)} /><From p={p} owner={owner} /></div>
          ); })}
        </div>
      ))}
      {!ready && <div style={{ flex: 1 }}><SkelGrid tint={ink} /></div>}
    </div>
  );
}

/** De todo: today's uneven grid. */
function Mixed({ posts, ctl, ink, bg, w, handle }: LayoutProps) {
  const byKey = useMemo(() => new Map(posts.map(p => [postKey(p), p])), [posts]);
  const items = useMemo(() => { const ranks = wallRanks(posts); return posts.map((p, i) => ({ ...tileItem(postKey(p), p, p.repost ? 26 : 0), ...ranks[i], src: p.attach?.gone ? undefined : p.attach?.src })); }, [posts]);
  return <PostGrid items={items} more={w.more} deps={key => [byKey.get(key), ink, bg, w.viewer]} render={(key, o) => {
    const p = byKey.get(key);
    return p && <PostTile {...ctl.acts(p)} ink={ink} {...o} onOpen={() => ctl.open(p)}
      meta={p.repost ? <div className="pst-meta" style={{ color: ink, opacity: .6 }}><RepostGlyph /><span data-no-i18n="">@{handle} reposteó</span></div> : undefined} />;
  }} />;
}

const headOf = (p: WallPost) => p.title?.trim() || "";
const replies = (n: number) => `${n} ${n === 1 ? "respuesta" : "respuestas"}`;
/** Blog: read one after another, with its title in big. */
function Blog({ posts, ctl, owner }: LayoutProps) {
  return (
    <div className="bw-blog">
      {posts.map(p => {
        const t = headOf(p), said = t ? storyOf(t, p.body) : p.body.trim(), cut = said.length >= 230;
        return (
          <article key={postKey(p)}>
            <button type="button" className="bw-open" onClick={() => ctl.open(p)}>
              {t && <h3 data-no-i18n="">{t}</h3>}
              <small><From p={p} owner={owner} />{timeAgo(p.createdAt)}{p.replies > 0 && ` · ${replies(p.replies)}`}{p.likes > 0 && <span className="bw-likes"><PxIcon n="heart" />{formatViewCount(p.likes)}</span>}</small>
              {p.attach && !p.attach.gone && <img src={fragSrc(p.attach.src, 720)} alt="" loading="lazy" draggable={false} className={p.attach.kind === "sticker" ? "is-sticker" : undefined} />}
              {said && <p data-no-i18n="" className={t ? undefined : "is-lead"}>{said}{cut ? "…" : ""}</p>}
              {cut && <u>Seguir leyendo</u>}
            </button>
          </article>
        );
      })}
    </div>
  );
}

/** Charlas: what is being talked about, how many answered and the last thing somebody said. */
function Talk({ posts, ctl, owner }: LayoutProps) {
  const [last, setLast] = useState<Map<string, { a?: PostAuthor; body: string }>>(new Map());
  const asked = useRef(new Set<string>());
  const need = posts.filter(p => p.replies > 0 && !asked.current.has(p.id)).map(p => p.id).join();
  useEffect(() => {
    const ids = need.split(",").filter(x => /^[0-9a-f-]{36}$/i.test(x));
    if (!ids.length) return;
    ids.forEach(x => asked.current.add(x));
    let on = true;
    (async () => {
      const sb = createClient();
      const { data } = await sb.from("comments").select("parent_id, author_user_id, body, created_at").in("parent_id", ids).order("created_at", { ascending: false }).limit(200);
      const got = new Map<string, { author_user_id: string; body: string }>();
      for (const r of (data ?? []) as { parent_id: string; author_user_id: string; body: string }[]) if (!got.has(r.parent_id) && r.body?.trim()) got.set(r.parent_id, r);
      const who = await wallAuthors(sb, [...got.values()].map(r => r.author_user_id));
      if (on) setLast(m => new Map([...m, ...[...got].map(([k, r]) => [k, { a: who.get(r.author_user_id), body: r.body }] as const)]));
    })().catch(() => {});
    return () => { on = false; };
  }, [need]);
  return (
    <div className="bw-talk">
      {posts.map(p => {
        const l = last.get(p.id), t = headOf(p) || p.body.trim();
        return (
          <button key={postKey(p)} type="button" className="bw-open" onClick={() => ctl.open(p)}>
            <span className="bw-talk__q">
              {p.attach && !p.attach.gone && <img src={fragSrc(p.attach.src, 240)} alt="" loading="lazy" draggable={false} />}
              <b data-no-i18n="">{t || "Foto"}</b>
              <em><PxIcon n="msg" s={2} />{formatViewCount(p.replies)}</em>
            </span>
            <span className="bw-talk__a">
              {l ? <>{l.a && <Avatar a={l.a} size={22} />}<span data-no-i18n="">{l.body}</span></> : <><From p={p} owner={owner} />{timeAgo(p.createdAt)}</>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
