"use client";
/**
 * Un muro en grande (2026-12-28): a whole tab of Social for somebody's wall, or for mine. It keeps its owner's colors and letter, and
 * everything goes together in one grid: photos, texts, conversations and reposts (the user didn't want them apart). Same posts, same actions
 * and same database reads as the back of the card (useWall): only the size changes.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { wallCard } from "@/lib/wallAuthors";
import { postKey, useWall, type WallState } from "@/hooks/useWall";
import { useFavorite } from "@/hooks/useFavorite";
import { Avatar, RepostGlyph, WallBody, type WallViewCtl } from "@/components/wall/WallParts";
import { PostGrid, SkelGrid } from "@/components/post/PostGrid";
import { PostTile, tileItem } from "@/components/post/PostTile";
import { wallRanks } from "@/lib/postGrid";
import { postFontFamily, readableOn, resolveWallLook, wallShown, type PostAuthor, type WallPost } from "@/lib/wall";
import { POST_FONT_META, postFontFace } from "@/lib/postFonts";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { avatarSrc } from "@/lib/thumbImages";
import type { RoomBg } from "@/lib/roomBack";
import { RoomBack } from "./RoomBack";
import type { ProfileCardData } from "@/types";

export interface BigWallDemo { author: PostAuthor; card: ProfileCardData; w: WallState; room?: RoomBg | null }
/** What Social's bar needs to know: the color this wall's tab takes. */
export type WallFace = { bg: string; ink: string };

const BACK = "#5c5c62";
const HEX = /^#[0-9a-f]{6}$/i;
/** The letter of the @: the card's when it is one that arrives, else the wall's. */
const nameFontOf = (card: ProfileCardData, wall: string) => (card.nameFont && (POST_FONT_META[card.nameFont] || isGothic(card.nameFont)) ? card.nameFont : wall);

export function BigWall({ id, card: live, room: mineRoom, onFace, onBack, phone, newTab, visiting, demo }: {
  /** Whose. */
  id: string;
  /** My own card, as it is in the editor right now. */
  card?: ProfileCardData;
  /** And my room's background (null = none). */
  room?: RoomBg | null;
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
  const [got, setGot] = useState<{ author: PostAuthor; card: ProfileCardData | null; room?: RoomBg | null } | null | undefined>(demo);
  useEffect(() => {
    if (demo) return;
    let on = true;
    setGot(undefined);
    wallCard(createClient(), id).then(x => { if (on) setGot(x); });
    return () => { on = false; };
  }, [id, demo]);
  const card = live ?? got?.card ?? null, author = got?.author;
  const look = useMemo(() => (card ? resolveWallLook(card) : null), [card]);
  // The room's background behind it, soft and dark; with none, the wall's own color. BACK = as light as that darkness ever gets.
  const room = mineRoom !== undefined ? mineRoom : got?.room ?? null;
  const bg = room ? "#0b0b0d" : look && HEX.test(look.bg) ? look.bg : "#0b0b0d", ink = readableOn(look && HEX.test(look.color) ? look.color : "#f5f5f7", room ? BACK : bg);
  const face = useRef(onFace); face.current = onFace;
  useEffect(() => { if (got !== undefined) face.current?.({ bg, ink }); }, [bg, ink, got]);

  const nameFont = card && look ? nameFontOf(card, look.font) : "DM Sans";
  useEffect(() => { if (isGothic(nameFont)) ensureFont(nameFont); }, [nameFont]);

  /** «Así lo ven los demás». */
  const [plain, setPlain] = useState(false);
  const mine = w.isOwner && !plain;

  const posts = w.posts;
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
          </div>
        )}
      </div>
    </header>
  );
  const list = (ctl: WallViewCtl) => {
    const o: GridProps = { posts, ctl, ink, bg, w, handle };
    if (!w.loaded || got === undefined) return <SkelGrid tint={ink} />;
    if (closed) return <p className="bw-none">Su muro está cerrado</p>;
    if (!posts.length) return (
      <div className="bw-none"><p>Todavía no hay posts</p>{mine && <button type="button" className="bw-btn bw-btn--main" onClick={ctl.write}><Plus />Publicar</button>}</div>
    );
    return <Mixed {...o} />;
  };
  return (
    <div ref={root} className={`bw${phone ? " bw--phone" : ""}${room ? " bw--room" : ""}`} data-light={ink === "#17151c" || readableOn("#111111", bg) === "#111111" ? "" : undefined}
      style={{ background: room ? "#000" : bg, color: ink, ["--bw-ink" as string]: ink, ["--bw-bg" as string]: bg, ["--bw-font" as string]: postFontFamily(look?.font ?? "DM Sans") }}>
      {room && <RoomBack room={room} />}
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

interface GridProps { posts: WallPost[]; ctl: WallViewCtl; ink: string; bg: string; w: WallState; handle: string }
/** Everything together, in the uneven grid of the Feed. */
function Mixed({ posts, ctl, ink, bg, w, handle }: GridProps) {
  const byKey = useMemo(() => new Map(posts.map(p => [postKey(p), p])), [posts]);
  const items = useMemo(() => { const ranks = wallRanks(posts); return posts.map((p, i) => ({ ...tileItem(postKey(p), p, p.repost ? 26 : 0), ...ranks[i], src: p.attach?.gone ? undefined : p.attach?.src })); }, [posts]);
  return <PostGrid items={items} more={w.more} deps={key => [byKey.get(key), ink, bg, w.viewer]} render={(key, o) => {
    const p = byKey.get(key);
    return p && <PostTile {...ctl.acts(p)} ink={ink} {...o} onOpen={() => ctl.open(p)}
      meta={p.repost ? <div className="pst-meta" style={{ color: ink, opacity: .6 }}><RepostGlyph /><span data-no-i18n="">@{handle} reposteó</span></div> : undefined} />;
  }} />;
}
