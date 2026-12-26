"use client";
/**
 * Muro (2026-11-25, v2 2026-11-26): the pieces of the wall (the back of the
 * card): a post (author, the bubble in the author's style — contrast fixed
 * automatically —, heart / reply / more, pinned), the composer (a compact bar:
 * font picker with search, text color, bubble color, size, animation, recent
 * looks — previews, not words) and the wall body (list + composer).
 */
import { PxIcon } from "@/components/post/PxIcon";
import { ProBadge, PostBox, RingAvatar, ProName, useBoxAnim } from "@/components/pro/ProBits";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { LookFrame, DecoRow, lookInk } from "@/components/pro/Look";
import { Popover, designState, saveIntoPreset, saveAsNewPreset, undoToPreset, LookSample } from "@/components/pro/DesignPicker";
import PostDesigner, { useApplyDesignDraft, savedDraftSeed, type DesignerSeed } from "@/components/post/PostDesigner";
import DesignRow from "@/components/post/DesignRow";
import { PostTile, tileItem } from "@/components/post/PostTile";
import { PostGrid, SkelGrid } from "@/components/post/PostGrid";
import { PostOpen } from "@/components/post/PostOpen";
import { PieceColors } from "@/components/post/PieceColors";
import { PieceWriter } from "@/components/post/PieceWriter";
import { ensureFont, isGothic, GOTHIC_FONTS } from "@/lib/gothicFonts";
import { useMyPro, limitsOf } from "@/lib/pro";
import { cleanLook, postPetsOf } from "@/lib/proCore";
import { effectsLockedForMe, postDesignLockedForMe, type PostLook } from "@/lib/pro";
import { openPaywall } from "@/components/pro/Paywall";
import { isOfficial } from "@/lib/official";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeartIcon, CommentIcon } from "@/components/canvas/StatsRow";
import { hexAlpha, timeAgo } from "@/lib/comments";
import { formatViewCount } from "@/lib/profileCardLayout";
import { CANVAS_FONTS } from "@/lib/fontList";
import {
  FREE_COLORS_ON, POST_COLORS, POST_BGS, POST_SIZES, POST_FX, postFontFamily, postLength, resolvePostStyle, sameStyle, cleanPostStyle, bubbleNeedsEdge, readableOn,
  type PostAuthor, type PostStyle, type WallPost, type PostFx, type PostAttach,
} from "@/lib/wall";
import { usePostStyle, postKey, useMe, type WallState } from "@/hooks/useWall";
import { PostText, FX_LABEL, useCss as usePostCss } from "./PostText";
import { PostThread } from "./PostThread";
import { AttachPicker, AttachChip, AttachView, type AttachChoice } from "@/components/feed/Fragments";
import { ResourceViewer } from "./Resources";
import { peekClick } from "@/lib/profilePeek";

export const UI_FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

// ── Icons (24×24, currentColor) ──────────────────────────────────────────────
const svg = (d: React.ReactNode, size = 18, sw = 2) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ display: "block", flex: "none" }}>{d}</svg>
);
/** Two speech bubbles: the wall (the button on the card, the wall tab). */
export const WallIcon = ({ size = 18 }: { size?: number }) => svg(<><path d="M14 9.5c0 3-2.7 5.3-6 5.3-.8 0-1.6-.1-2.3-.4L3 15.5l.9-2.6A5 5 0 0 1 2 9.5c0-3 2.7-5.3 6-5.3s6 2.4 6 5.3Z" /><path d="M10.5 17.6c.9.5 2 .8 3.2.8.8 0 1.6-.1 2.3-.4l2.7 1.1-.9-2.6A5 5 0 0 0 20 13c0-1.6-.8-3-2-4" /></>, size);
export const BackIcon = ({ size = 18 }: { size?: number }) => svg(<><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></>, size);
export const CloseIcon = ({ size = 16 }: { size?: number }) => svg(<path d="M18 6 6 18M6 6l12 12" />, size, 2.2);
export const SendIcon = ({ size = 17 }: { size?: number }) => svg(<path d="M12 19V5M5 12l7-7 7 7" />, size, 2.2);
export const MoreIcon = ({ size = 16 }: { size?: number }) => svg(<><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>, size, 2.4);
export const TrashIcon = ({ size = 15 }: { size?: number }) => svg(<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />, size);
export const FlagIcon = ({ size = 15 }: { size?: number }) => svg(<><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>, size);
export const BlockIcon = ({ size = 15 }: { size?: number }) => svg(<><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>, size);
export const PinIcon = ({ size = 15 }: { size?: number }) => svg(<><path d="M9 4h6l-1 5 3 3H7l3-3z" /><path d="M12 15v6" /></>, size);
export const ReplyArrow = ({ size = 13 }: { size?: number }) => svg(<><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 6 6v5" /></>, size);
export const FeedIcon = ({ size = 18 }: { size?: number }) => svg(<><rect x="4" y="3.5" width="16" height="7" rx="2.2" /><rect x="4" y="13.5" width="16" height="7" rx="2.2" /></>, size);
export const BellIcon = ({ size = 18 }: { size?: number }) => svg(<><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" /></>, size);
export const RepostGlyph = ({ size = 13 }: { size?: number }) => svg(<><path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></>, size);
export const SparkIcon = ({ size = 16 }: { size?: number }) => svg(<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />, size);

export const roundBtn: React.CSSProperties = {
  width: 34, height: 34, borderRadius: 999, display: "grid", placeItems: "center", padding: 0,
  border: "none", background: "transparent", cursor: "pointer", color: "inherit",
};

// ── Avatar ───────────────────────────────────────────────────────────────────
export function Avatar({ a, size = 30, ink, round }: { a: Pick<PostAuthor, "photo" | "handle" | "pfpRadius" | "bg" | "nameColor">; size?: number; ink?: string; round?: boolean }) {
  return (
    <span aria-hidden style={{ width: size, height: size, flex: "none", borderRadius: round ? "50%" : a.pfpRadius, overflow: "hidden", display: "grid", placeItems: "center",
      background: a.bg, color: a.nameColor, font: `700 ${Math.round(size * 0.42)}px ${UI_FONT}`, textDecoration: "none", boxShadow: ink ? `0 0 0 1px ${hexAlpha(ink, 0.18)}` : undefined }}>
      {a.photo ? <img src={a.photo} alt="" width={size} height={size} draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (a.handle || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

// ── One post ─────────────────────────────────────────────────────────────────
export interface PostViewProps {
  post: WallPost;
  ink: string;
  accent: string;
  /** The wall's background (the bubble gets an outline when it melts into it). */
  wallBg: string;
  viewer: string | null | undefined;
  wallOwner?: boolean;
  newTab?: boolean;
  compact?: boolean;
  onLike: () => void;
  onReply?: () => void;
  threadOpen?: boolean;
  onThread?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
  onBlock?: () => void;
  onPin?: () => void;
  /** Recursos (2026-11-28): repost it on my own wall. */
  onRepost?: () => void;
  /** It is here because @this reposted it. */
  repostedBy?: string;
  /** Color for "on" states other than the heart (reposted, pinned). Defaults to accent. */
  onColor?: string;
  /** Feed v3: open the post's fragment in the resource viewer. */
  onOpenAttach?: (a: PostAttach) => void;
  /** Who wrote the post being discussed: their replies say «Autor» (2026-12-26). */
  opId?: string;
}

/** @ + badges, the same everywhere a post shows (2026-12-26): the Feed's pieces, an open post, the replies. */
export function PostName({ post, ink, size = 16, newTab, opId }: { post: WallPost; ink: string; size?: number; newTab?: boolean; opId?: string }) {
  const a = post.author, pro = a.pro;
  const who = a.handle ? `@${a.handle}` : "alguien";
  return (
    <>
      <a href={a.handle ? `/${a.handle}` : undefined} target={newTab ? "_blank" : undefined} rel="noreferrer" onClick={e => { if (a.handle) peekClick(e, { handle: a.handle, userId: a.id, name: a.name, photo: a.photo }); }}
        style={{ color: ink, fontWeight: 650, textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
        {pro?.tier === "founder" && pro.prefs.nameFx ? <ProName text={who} look={a.nameStyle} fallback={{ color: ink }} /> : who}
      </a>
      {!pro && a.premium && <PremiumBadge size={size} />}
      <ProBadge pro={pro} size={size + (size > 14 ? 4 : 3)} />
      {isOfficial(a.handle) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/logo.webp" alt="myLand" title="myLand" width={15} height={15} draggable={false} style={{ flex: "none", display: "block", borderRadius: 4 }} />
      )}
      {!!opId && a.id === opId && <span className="pst-op">Autor</span>}
    </>
  );
}

/** «Más» (pin, delete, report, block). */
export function MoreMenu(p: PostViewProps & { /** Opens towards the inside. */ end?: boolean; px?: boolean }) {
  const { post, ink } = p;
  const [menu, setMenu] = useState(false);
  const [done, setDone] = useState<null | "report" | "block">(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const off = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [menu]);
  const who = post.author.handle ? `@${post.author.handle}` : "alguien";
  const mine = !!p.viewer && p.viewer === post.author.id;
  const canDelete = (mine || !!p.wallOwner) && !!p.onDelete;
  const canReport = !!p.viewer && !mine && !!p.onReport;
  const canBlock = !!p.wallOwner && !mine && !!p.onBlock;
  const canPin = !!p.wallOwner && !post.parentId && !!p.onPin;
  return (
    <>
      {(canDelete || canReport || canPin) && (
        <div ref={menuRef} style={{ position: "relative" }}>
          <button type="button" onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-label="Más" style={{ ...roundBtn, width: p.px ? 44 : 28, height: p.px ? 36 : 28, color: hexAlpha(ink, p.px ? 1 : 0.72) }}>
            {p.px ? <PxIcon n="dots" s={2.6} /> : <MoreIcon />}
          </button>
          {menu && (
            <div role="menu" style={{ position: "absolute", ...(p.end ? { right: 0 } : { left: 0 }), bottom: 30, zIndex: 5, display: "flex", gap: 2, padding: 3, borderRadius: 999,
              background: "#111114", color: "#fff", boxShadow: "0 8px 24px rgba(0,0,0,.4)", border: "1px solid rgba(255,255,255,.12)" }}>
              {canPin && <button type="button" role="menuitem" aria-label={post.pinned ? "Soltar" : "Fijar arriba"} title={post.pinned ? "Soltar" : "Fijar"} onClick={() => { setMenu(false); p.onPin?.(); }} style={{ ...roundBtn, width: 32, height: 32, color: post.pinned ? p.accent : "#fff" }}><PinIcon /></button>}
              {canDelete && <button type="button" role="menuitem" aria-label="Borrar" title="Borrar" onClick={() => { setMenu(false); p.onDelete?.(); }} style={{ ...roundBtn, width: 32, height: 32 }}><TrashIcon /></button>}
              {canReport && <button type="button" role="menuitem" aria-label="Reportar" title="Reportar" onClick={() => { setMenu(false); p.onReport?.(); setDone("report"); }} style={{ ...roundBtn, width: 32, height: 32 }}><FlagIcon /></button>}
              {canBlock && <button type="button" role="menuitem" aria-label={`Bloquear a ${who} en mi muro`} title="Bloquear" onClick={() => { setMenu(false); p.onBlock?.(); setDone("block"); }} style={{ ...roundBtn, width: 32, height: 32 }}><BlockIcon /></button>}
            </div>
          )}
        </div>
      )}
      {done && <span role="status" aria-label={done === "report" ? "Reportado" : "Bloqueado"} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: p.accent }}>{done === "report" ? <FlagIcon size={12} /> : <BlockIcon size={12} />}</span>}
    </>
  );
}

/** Like, answer, repost and «Más»: under a reply, or (`bar`) the row under an open post. */
export function PostActions(p: PostViewProps & { bar?: boolean }) {
  const { post, ink, bar } = p;
  const dim = hexAlpha(ink, bar ? 1 : 0.72);
  const on = p.onColor ?? p.accent;
  const btn = (color: string): React.CSSProperties => ({ ...roundBtn, width: "auto", height: bar ? 40 : 28, padding: bar ? "0 12px" : "0 6px", gap: bar ? 8 : 4, display: "flex", color });
  return (
    <div className={bar ? "pst-bar" : undefined} style={bar ? undefined : { display: "flex", alignItems: "center", gap: 2, marginTop: 3, marginLeft: -6, color: dim, fontSize: 12, fontWeight: 600 }}>
      <button type="button" onClick={p.viewer ? p.onLike : undefined} aria-pressed={post.liked} disabled={!p.viewer}
        aria-label={`${post.liked ? "Quitar me gusta" : "Me gusta"} (${post.likes})`} title={p.viewer ? undefined : "Inicia sesión"}
        style={{ ...btn(post.liked ? p.accent : dim), cursor: p.viewer ? "pointer" : "default" }}>
        {bar ? <PxIcon n={post.liked ? "heart" : "heartO"} s={2.6} /> : <HeartIcon size={15} filled={post.liked} />}{(bar || post.likes > 0) && <span>{formatViewCount(post.likes)}</span>}
      </button>
      {bar && <span aria-label={`Respuestas (${post.replies})`} style={{ ...btn(dim), cursor: "default" }}><PxIcon n="msg" s={2.3} /><span>{formatViewCount(post.replies)}</span></span>}
      {!bar && (p.onThread || p.onReply) && (
        <button type="button" onClick={p.onThread ?? p.onReply} aria-expanded={p.onThread ? !!p.threadOpen : undefined}
          aria-label={`Respuestas (${post.replies})`} style={btn(p.threadOpen ? ink : dim)}>
          <CommentIcon size={15} />{post.replies > 0 && <span>{formatViewCount(post.replies)}</span>}
        </button>
      )}
      {p.onRepost && p.viewer && (
        <button type="button" onClick={p.onRepost} aria-pressed={!!post.reposted}
          aria-label={`${post.reposted ? "Quitar repost" : "Repostear en mi muro"} (${post.reposts ?? 0})`} title={post.reposted ? "Quitar repost" : "Repostear"}
          style={btn(post.reposted ? on : dim)}>
          {bar ? <PxIcon n="rep" s={2.2} /> : <RepostGlyph size={15} />}{(bar || (post.reposts ?? 0) > 0) && <span>{formatViewCount(post.reposts ?? 0)}</span>}
        </button>
      )}
      <MoreMenu {...p} end={bar} px={bar} />
    </div>
  );
}

export function PostView(p: PostViewProps) {
  const { post } = p;
  // Pro: the look saved WITH the post when it was published (old posts never change): frame, pet, blinkies.
  const look = useMemo(() => cleanLook((post.style as { pro?: unknown } | null)?.pro), [post.style]);
  const card = look.card;
  const cardUnder = card?.bg?.kind === "color" || card?.bg?.kind === "gradient" ? card.bg.color : undefined;
  const ink = lookInk(look) ?? (cardUnder && /^#[0-9a-fA-F]{6}$/.test(p.ink) ? readableOn(p.ink, cardUnder) : p.ink);
  const cardRef = useRef<HTMLDivElement>(null);
  const moving = postPetsOf(look).some(x => (x.mode ?? "roam") === "roam") || !!look.deco?.items.some(b => b.anim !== "none");
  const live = useBoxAnim(cardRef, moving);
  const framed = !!(look.theme || look.card);
  const st = resolvePostStyle(post.style, post.author);
  const dim = hexAlpha(ink, 0.62);
  const who = post.author.handle ? `@${post.author.handle}` : "alguien";
  const href = post.author.handle ? `/${post.author.handle}` : undefined;
  // MyLand OS (Etapa 4b): in your own room the author opens the profile preview (bridge).
  const peekAuthor = (e: React.MouseEvent) => { if (post.author.handle) peekClick(e, { handle: post.author.handle, userId: post.author.id, name: post.author.name, photo: post.author.photo }); };
  const avatar = p.compact ? 24 : 30;
  const lastTap = useRef(0);
  const on = p.onColor ?? p.accent;
  // Pro (2026-11-30): badge + box for Pro and Founder; ring and the card's name look only for Founders.
  const pro = post.author.pro;
  const founder = pro?.tier === "founder";
  useEffect(() => { if (isGothic(st.font)) ensureFont(st.font); }, [st.font]);

  return (
    <div>
    {p.repostedBy && (
      <div data-no-i18n="" style={{ display: "flex", alignItems: "center", gap: 6, margin: "8px 0 -4px 40px", color: dim, fontSize: 11.5, fontWeight: 650, minWidth: 0 }}>
        <RepostGlyph /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{p.repostedBy} reposteó{post.wallHandle && post.wallHandle !== post.author.handle ? ` · muro de @${post.wallHandle}` : ""}</span>
      </div>
    )}
    <div ref={cardRef}>
    <LookFrame look={look} handle={post.author.handle ?? "post"} live={live} compact={p.compact}>
    <article aria-label={`${who}: ${post.body}`} style={{ display: "flex", gap: 9, padding: framed ? 0 : p.compact ? "6px 0" : "10px 2px" }}>
      <a href={href} target={p.newTab ? "_blank" : undefined} rel="noreferrer" aria-label={who} tabIndex={-1} style={{ textDecoration: "none" }} onClick={peekAuthor}>
        <RingAvatar ring={founder ? pro?.prefs.ring : undefined} size={avatar}><Avatar a={post.author} size={avatar} ink={ink} /></RingAvatar>
      </a>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, fontSize: 12.5, marginBottom: 4 }}>
          <PostName post={post} ink={ink} size={p.compact ? 14 : 16} newTab={p.newTab} opId={p.opId} />
          <span style={{ color: dim, flex: "none" }}>{timeAgo(post.createdAt)}</span>
          {post.pinned && <span aria-label="Fijado" title="Fijado" style={{ color: on, display: "flex" }}><PinIcon size={13} /></span>}
        </div>
        {look.deco?.place === "above" && <DecoRow deco={look.deco} live={live} />}
        {post.body.trim() ? <span style={{ position: "relative", display: "inline-block", maxWidth: "100%" }}>
        <PostBox box={look.box}
          // Double tap = like (phones).
          onPointerUp={e => {
            if (e.pointerType !== "touch" || !p.viewer) return;
            const now = Date.now();
            if (now - lastTap.current < 320) { if (!post.liked) p.onLike(); lastTap.current = 0; } else lastTap.current = now;
          }}
          base={{ display: "inline-block", maxWidth: "100%", padding: p.compact ? "7px 11px" : "9px 13px", borderRadius: 16, borderTopLeftRadius: 5,
            background: st.bg, color: st.color, fontFamily: postFontFamily(st.font), fontSize: p.compact ? Math.max(12, st.size - 2) : st.size,
            lineHeight: 1.35, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
            boxShadow: bubbleNeedsEdge(st.bg, p.wallBg) ? `inset 0 0 0 1px ${hexAlpha(st.color, 0.35)}` : undefined }}>
          <PostText text={post.body} fx={st.fx} color={st.color} />
        </PostBox></span> : null}
        {look.deco && look.deco.place !== "above" && <DecoRow deco={look.deco} live={live} />}
        {post.attach && <AttachView a={post.attach} authorId={post.author.id} ink={ink} onOpen={p.onOpenAttach ? () => p.onOpenAttach!(post.attach!) : undefined} />}
        <PostActions {...p} ink={ink} />
      </div>
    </article>
    </LookFrame>
    </div>
    </div>
  );
}

// ── Popover (anchored above a button, portaled so the card's layers never clip it) ──
function Pop({ anchor, onClose, children, width = 260 }: { anchor: HTMLElement | null; onClose: () => void; children: React.ReactNode; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, r.left + r.width / 2 - width / 2));
    setPos({ left, top: r.top - 8 });
    const off = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", off, true); window.removeEventListener("keydown", esc, true); };
  }, [anchor, onClose, width]);
  if (!pos || typeof document === "undefined") return null;
  return createPortal(
    <div ref={ref} data-mnemo-ui="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
      style={{ position: "fixed", left: pos.left, top: pos.top, transform: "translateY(-100%)", width, zIndex: 2147483000,
        background: "#141318", color: "#f4f2f7", borderRadius: 16, border: "1px solid rgba(255,255,255,.12)", boxShadow: "0 18px 50px rgba(0,0,0,.5)",
        padding: 10, font: `500 13px ${UI_FONT}` }}>
      {children}
    </div>, document.body);
}

function FontPicker({ value, onPick, sample }: { value: string; onPick: (f: string) => void; sample: string }) {
  const [q, setQ] = useState("");
  // Pro (2026-11-30): gothic fonts first, only for Pro / Founders (loaded when the picker opens).
  const pro = useMyPro();
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    const gothic = pro ? GOTHIC_FONTS.map(f => ({ key: f.key, label: `${f.label} · Pro`, style: f.css })) : [];
    return [...gothic, ...CANVAS_FONTS].filter(f => /^[A-Za-z0-9 ]{1,40}$/.test(f.key) && (!n || f.label.toLowerCase().includes(n)));
  }, [q, pro]);
  useEffect(() => { if (pro) GOTHIC_FONTS.forEach(f => ensureFont(f.key)); }, [pro]);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus({ preventScroll: true }); }, []);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar fuente" aria-label="Buscar fuente"
        style={{ height: 36, borderRadius: 10, border: "1px solid rgba(255,255,255,.14)", background: "rgba(255,255,255,.06)", color: "#fff", padding: "0 12px", font: `500 16px ${UI_FONT}`, outline: "none" }} />
      <div role="listbox" aria-label="Fuente" style={{ maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2, overscrollBehavior: "contain" }}>
        {list.map(f => (
          <button key={f.key} type="button" role="option" aria-selected={f.key === value} onClick={() => onPick(f.key)}
            style={{ flex: "none", display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: 10, border: "none", cursor: "pointer", color: "#fff",
              background: f.key === value ? "rgba(255,255,255,.14)" : "transparent", fontFamily: f.style, fontSize: 17, lineHeight: 1.2,
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", padding: "2px 0" }}>{sample || f.label}</span>
            {sample && <span style={{ display: "block", font: `500 11px ${UI_FONT}`, color: "rgba(255,255,255,.5)", marginTop: 2 }}>{f.label}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

const pieceFramed = (l: PostLook) => !!(l.frame || l.theme || l.card);

function Swatches({ colors, value, onPick, label }: { colors: string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
      {colors.map(c => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} onClick={() => onPick(c)}
          style={{ aspectRatio: "1", borderRadius: 99, padding: 0, cursor: "pointer", background: c,
            border: `2px solid ${value === c ? "#fff" : "transparent"}`, outline: "1px solid rgba(255,255,255,.2)", outlineOffset: -1 }} />
      ))}
      <label aria-label={`${label}: otro`} title="Otro" style={{ aspectRatio: "1", borderRadius: 99, cursor: "pointer", position: "relative", overflow: "hidden",
        background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)", outline: "1px solid rgba(255,255,255,.2)", outlineOffset: -1 }}>
        <input type="color" value={value} onChange={e => onPick(e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
      </label>
    </div>
  );
}

/** A tiny live preview of each animation on "Aa". */
function FxGrid({ value, onPick, color }: { value?: PostFx; onPick: (f?: PostFx) => void; color: string }) {
  const cell = (on: boolean): React.CSSProperties => ({ height: 50, borderRadius: 12, cursor: "pointer", display: "grid", placeItems: "center", gap: 0,
    border: `2px solid ${on ? "#fff" : "transparent"}`, background: "rgba(255,255,255,.06)", color, fontSize: 18, fontWeight: 700, padding: 0 });
  return (
    <div role="radiogroup" aria-label="Animación del texto" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
      <button type="button" role="radio" aria-checked={!value} aria-label="Sin animación" title="Sin animación" onClick={() => onPick(undefined)} style={cell(!value)}>Aa</button>
      {POST_FX.map(f => (
        <button key={f} type="button" role="radio" aria-checked={value === f} aria-label={FX_LABEL[f]} title={FX_LABEL[f]} onClick={() => onPick(f)} style={cell(value === f)}>
          <PostText text="Aa" fx={f} color={color} />
        </button>
      ))}
    </div>
  );
}

// ── Composer (write with a style) ────────────────────────────────────────────
export function Composer({ ink, accent, onSend, placeholder, replyTo, onCancelReply, autoFocus, wallBg, lima, attachFor, isReply, focusKey, startDesign, piece, onCancel }: {
  /** Writing ON the piece (2026-12-26): what you type already looks the way it will be published. */
  piece?: boolean;
  onCancel?: () => void;
  ink: string; accent: string; wallBg: string;
  /** Grafito panels (Feed): the send button in lime gel. */
  lima?: boolean;
  /** Feed v3: whose fragments can be attached (the viewer, writing on their own wall). */
  attachFor?: string | null;
  onSend: (body: string, style: PostStyle, attach?: AttachChoice | null) => Promise<string | null>;
  placeholder: string;
  replyTo?: PostAuthor | null;
  onCancelReply?: () => void;
  autoFocus?: boolean;
  /** Writing a reply (2026-12-01): plain, no design picker and no "así va a salir" preview. */
  isReply?: boolean;
  /** Focus the box each time this changes (a tap on "responder"); opening a thread alone does not (the phone keyboard hid the replies). */
  focusKey?: number;
  /** Abrir «Diseñar post» apenas aparece (el Dock «Post» / Estudio Pro › Diseñar posts). */
  startDesign?: boolean;
}) {
  // Pro (2026-11-30): 280 free, 450 Pro, 650 Founder (the database checks it again).
  const pro = useMyPro();
  const postMax = limitsOf(pro?.tier).postChars;
  usePostCss();
  const ps = usePostStyle();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [attach, setAttach] = useState<AttachChoice | null>(null);
  const [picking, setPicking] = useState(false);
  const [lookBusy, setLookBusy] = useState(false);
  const [aaOpen, setAaOpen] = useState<HTMLElement | null>(null);
  const [aaTab, setAaTab] = useState<"Letra" | "Color" | "Globo" | "Tamaño" | "Animación">("Letra");
  const me = useMe();
  const reply = !!replyTo || !!isReply;
  // Diseñar post (2026-12-09): la pantalla para todo el diseño; la fila «Diseños» reemplaza a «Diseño ▾» y «Aa».
  const [designer, setDesigner] = useState<DesignerSeed | null>(null);
  useApplyDesignDraft();
  const openDesigner = (seed: DesignerSeed | null) => {
    if (seed) { setDesigner(seed); return; }
    const draft = pro ? null : savedDraftSeed();
    if (draft) { setDesigner(draft); return; }
    const { style: _s, ...look } = pro && !pro.prefs.plain ? pro.prefs.look ?? {} : {};
    setDesigner({ look, style: ps.style, presetId: pro && !pro.prefs.plain ? pro.prefs.active : undefined });
  };
  const startedDesign = useRef(false);
  useEffect(() => {
    if (!startDesign || startedDesign.current || pro === undefined) return;
    startedDesign.current = true;
    setOpen(true);
    openDesigner(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDesign, pro]);
  const ds = pro && !reply ? designState(pro.prefs, ps.style) : null;
  // The active design brings its letter and colors when the writer opens (changes after that = "modificado").
  const activeStyle = pro && !pro.prefs.plain ? pro.prefs.presets?.find(x => x.id === pro.prefs.active)?.look.style : undefined;
  const styleKey = JSON.stringify(activeStyle ?? null);
  useEffect(() => {
    if (activeStyle && !reply) ps.setStyle(cleanPostStyle(activeStyle as PostStyle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleKey, reply]);
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const st = resolvePostStyle(ps.style);
  const len = postLength(text);
  const set = (patch: PostStyle) => ps.setStyle(cleanPostStyle({ ...ps.style, ...patch }));

  useEffect(() => { if (autoFocus || focusKey) input.current?.focus({ preventScroll: true }); }, [autoFocus, focusKey]);

  const send = async () => {
    const body = text.trim();
    if ((!body && !attach) || sending || lookBusy || len > postMax) return;
    setSending(true); setErr(null);
    const e = await onSend(body, ps.style, attach);
    setSending(false);
    if (e) { setErr(e); return; }
    setText(""); setOpen(false); setAaOpen(null); setAttach(null);
    ps.remember(ps.style);
  };

  const tool = (on: boolean): React.CSSProperties => ({
    height: 32, minWidth: 32, padding: "0 8px", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
    border: "none", cursor: "pointer", color: ink, background: on ? hexAlpha(ink, 0.18) : hexAlpha(ink, 0.07),
  });
  const toggleAa = (e: React.MouseEvent<HTMLButtonElement>) => { if (postDesignLockedForMe()) { openPaywall("postDesign"); return; } const el = e.currentTarget; setAaOpen(o => (o ? null : el)); };
  const cannot = (!text.trim() && !attach) || sending || len > postMax;
  const modified = ds?.modified && (
    <span style={{ display: "flex", gap: 4, marginLeft: "auto" }}>
      <button type="button" onClick={() => { setLookBusy(true); saveIntoPreset(pro!.prefs, ps.style).finally(() => setLookBusy(false)); }} style={{ ...tool(true), fontSize: 12, fontWeight: 700 }}>Guardar en {ds.name}</button>
      <button type="button" onClick={() => { setLookBusy(true); saveAsNewPreset(pro!.prefs, ps.style).finally(() => setLookBusy(false)); }} style={{ ...tool(false), fontSize: 12 }}>Como nuevo</button>
      <button type="button" onClick={() => { setLookBusy(true); undoToPreset(pro!.prefs, ps.setStyle).finally(() => setLookBusy(false)); }} style={{ ...tool(false), fontSize: 12 }}>Deshacer</button>
    </span>
  );

  return (
    <form ref={box} onSubmit={e => { e.preventDefault(); send(); }} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {replyTo && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: hexAlpha(ink, 0.7), fontSize: 12.5 }}>
          <ReplyArrow /><Avatar a={replyTo} size={18} /><span style={{ fontWeight: 650 }}>@{replyTo.handle}</span>
          <button type="button" onClick={onCancelReply} aria-label="No responder" style={{ ...roundBtn, width: 22, height: 22 }}><CloseIcon size={12} /></button>
        </div>
      )}
      {piece && (
        <>
          <PieceWriter look={ds && !ds.plain ? ds.look : {}} style={ps.style} me={me ?? null} ink={ink} text={text} attach={attach} left={postMax - len}
            placeholder={attach ? "Escribe algo, si quieres" : placeholder} inputRef={input} onDropAttach={() => setAttach(null)}
            onText={v => { setText(v.replace(/\n{3,}/g, "\n\n")); setErr(null); }} onEnter={send} />
          {!(ds && !ds.plain && pieceFramed(ds.look)) && (!postDesignLockedForMe() || FREE_COLORS_ON) && <PieceColors style={ps.style} any={!postDesignLockedForMe()} onPick={s => ps.setStyle(cleanPostStyle(s))} />}
          <DesignRow text={text} onDesign={openDesigner} onBusy={setLookBusy} />
          {modified}
          <div className="pstw__tools">
            <button type="button" className="ml-btn ml-btn--secondary" aria-label="Letra, colores, tamaño y animación" aria-expanded={!!aaOpen} onClick={toggleAa}>
              <span aria-hidden style={{ fontFamily: postFontFamily(st.font), fontSize: 16 }}>Aa</span> Letra
            </button>
            {attachFor && (
              <button type="button" className="ml-btn ml-btn--secondary" onClick={() => setPicking(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M3 15l5-5 4 4 3-3 6 6" /><circle cx="15.5" cy="8.5" r="1.5" /></svg>
                Imagen
              </button>
            )}
            <span style={{ flex: 1 }} />
            {onCancel && <button type="button" className="ml-btn ml-btn--secondary" onClick={onCancel} aria-label="Cancelar" title="Cancelar" style={{ padding: 0, width: 38 }}><CloseIcon size={14} /></button>}
            <button type="submit" className="ml-btn ml-btn--primary" disabled={cannot}>{sending ? "Publicando…" : "Publicar"}</button>
          </div>
        </>
      )}
      {!piece && attach && <AttachChip a={attach} ink={ink} onRemove={() => setAttach(null)} />}
      {!piece && open && ds && !ds.plain && (
        <div aria-hidden>
          <div style={{ font: `700 10px ${UI_FONT}`, letterSpacing: ".08em", color: hexAlpha(ink, 0.55), margin: "0 4px 6px" }}>ASÍ VA A SALIR</div>
          <div style={{ maxHeight: 220, overflow: "hidden", borderRadius: 12 }}>
            <LookSample look={ds.look} text={text} style={ps.style} handle={me?.handle ?? "tu"} live />
          </div>
        </div>
      )}
      {!piece && <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        {attachFor && !replyTo && (
          <button type="button" onClick={() => setPicking(true)} aria-label="Adjuntar una imagen" title="Adjuntar una imagen"
            className={lima ? "gf-btn gf-btn--round" : undefined}
            style={lima ? { width: 42, height: 42, flex: "none" } : { ...roundBtn, width: 42, height: 42, flex: "none", color: ink, background: hexAlpha(ink, 0.08) }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M3 15l5-5 4 4 3-3 6 6" /><circle cx="15.5" cy="8.5" r="1.5" /></svg>
          </button>
        )}
        <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
          <textarea ref={input} value={text} rows={1} placeholder={placeholder} aria-label={placeholder} className="mnw-ta"
            onFocus={() => setOpen(true)}
            onChange={e => { setText(e.target.value.replace(/\n{3,}/g, "\n\n")); setErr(null); }}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); send(); } }}
            style={{ width: "100%", boxSizing: "border-box", resize: "none", minHeight: 42, maxHeight: 220, overflowY: "auto", padding: "10px 14px", paddingRight: len > postMax - 40 ? 44 : 14,
              borderRadius: 18, borderTopLeftRadius: 6, border: `1px solid ${hexAlpha(ink, bubbleNeedsEdge(st.bg, wallBg) ? 0.35 : 0.14)}`, background: st.bg, color: st.color,
              fontFamily: postFontFamily(st.font), fontSize: Math.max(16, st.size), lineHeight: 1.3, outline: "none", fieldSizing: "content",
              ["--ph" as string]: hexAlpha(st.color, 0.5) } as React.CSSProperties} />
          {len > postMax - 40 && (
            <span aria-live="polite" style={{ position: "absolute", right: 12, bottom: 12, fontSize: 11, fontWeight: 700, color: len > postMax ? "#ff453a" : hexAlpha(st.color, 0.6), pointerEvents: "none" }}>
              {postMax - len}
            </span>
          )}
        </div>
        <button type="submit" disabled={cannot} aria-label="Enviar" className={lima ? "gf-btn gf-btn--lima" : undefined}
          style={lima ? { width: 42, height: 42, padding: 0, flex: "none", borderRadius: 21, opacity: cannot ? 0.5 : 1 }
            : { ...roundBtn, width: 42, height: 42, flex: "none", background: accent, color: "#fff", opacity: cannot ? 0.4 : 1 }}>
          <SendIcon />
        </button>
      </div>}
      {!piece && open && (
        <div role="toolbar" aria-label="Estilo" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", color: ink }}>
          {!reply && <DesignRow text={text} onDesign={openDesigner} onBusy={setLookBusy} />}
          {reply && <button type="button" aria-label="Letra, colores, tamaño y animación" aria-expanded={!!aaOpen} onClick={toggleAa}
            style={{ ...tool(!!aaOpen), minWidth: 40, fontFamily: postFontFamily(st.font), fontSize: 15, gap: 5 }}>
            <span aria-hidden style={{ color: st.color, background: st.bg, borderRadius: 6, padding: "1px 5px", boxShadow: `0 0 0 1px ${hexAlpha(ink, 0.25)}` }}>Aa</span>
            <span aria-hidden style={{ opacity: .55, fontFamily: UI_FONT, fontSize: 11 }}>{aaOpen ? "▴" : "▾"}</span>
          </button>}
          {modified}
        </div>
      )}
      {aaOpen && (
        <Popover anchor={aaOpen} onClose={() => setAaOpen(null)} width={320}>
          <div role="tablist" style={{ display: "flex", gap: 3, padding: 3, borderRadius: 10, background: "rgba(255,255,255,.06)", marginBottom: 10 }}>
            {(["Letra", "Color", "Globo", "Tamaño", "Animación"] as const).map(t => (
              <button key={t} role="tab" type="button" aria-selected={aaTab === t} onClick={() => setAaTab(t)}
                style={{ flex: 1, height: 28, borderRadius: 8, border: "none", cursor: "pointer", font: `600 11.5px ${UI_FONT}`,
                  background: aaTab === t ? "rgba(255,255,255,.14)" : "transparent", color: aaTab === t ? "#fff" : "#aaa" }}>{t}</button>
            ))}
          </div>
          {aaTab === "Letra" ? <FontPicker value={st.font} sample={text.trim().slice(0, 22)} onPick={f => set({ font: f })} />
            : aaTab === "Color" ? <Swatches label="Color del texto" colors={POST_COLORS} value={st.color} onPick={c => set({ color: c })} />
            : aaTab === "Globo" ? <Swatches label="Color del globo" colors={POST_BGS} value={st.bg} onPick={c => set({ bg: c })} />
            : aaTab === "Tamaño" ? (
              <div role="radiogroup" aria-label="Tamaño" style={{ display: "flex", gap: 6 }}>
                {POST_SIZES.map(sz => (
                  <button key={sz} type="button" role="radio" aria-checked={st.size === sz} aria-label={`${sz} px`} onClick={() => set({ size: sz })}
                    style={{ flex: 1, height: 44, borderRadius: 10, border: "none", cursor: "pointer", color: "#fff", fontWeight: 700, fontSize: sz,
                      background: st.size === sz ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.06)" }}>Aa</button>
                ))}
              </div>
            ) : <FxGrid value={st.fx} color={st.color} onPick={f => { if (f && effectsLockedForMe()) { openPaywall("effects"); return; } ps.setStyle(cleanPostStyle({ ...ps.style, fx: f })); }} />}
          {ds?.modified && <p style={{ margin: "10px 2px 0", font: `500 12px ${UI_FONT}`, color: "#aaa" }}>Cambiaste {ds.name}: vale para este post. Guárdalo o deshazlo abajo.</p>}
        </Popover>
      )}
      {err && <p role="status" style={{ margin: "0 6px", fontSize: 12, color: accent }}>{err}</p>}
      {designer && <PostDesigner seed={designer} text={text} onText={setText} onClose={() => setDesigner(null)} />}
      {picking && attachFor && <AttachPicker viewer={attachFor} onClose={() => setPicking(false)} onPick={a => { setAttach(a); setPicking(false); input.current?.focus({ preventScroll: true }); }} />}
    </form>
  );
}

// ── Wall body (the posts as pieces + writing) ────────────────────────────────
export function WallBody({ w, ink, accent, wallBg, ownerHandle, newTab, loginHref }: {
  w: WallState; ink: string; accent: string; wallBg: string; ownerHandle?: string; newTab?: boolean; loginHref: string;
}) {
  // Un post abierto = solo ese y su charla (2026-12-26); escribir = la pieza, sobre el muro.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [frag, setFrag] = useState<PostAttach | null>(null);
  const dim = hexAlpha(ink, 0.58);
  const solid = /^#[0-9a-fA-F]{6}$/.test(wallBg) ? wallBg : "#151517";
  // What an open post and the writer sit on: the wall's own color, with letters that read on it.
  const face = { bg: solid, ink: readableOn(/^#[0-9a-fA-F]{6}$/.test(ink) ? ink : "#f5f5f7", solid) };
  const byKey = useMemo(() => new Map(w.posts.map(p => [postKey(p), p])), [w.posts]);
  const items = useMemo(() => w.posts.map(p => ({ ...tileItem(postKey(p), p, p.repost ? 26 : 0), src: p.attach?.gone ? undefined : p.attach?.src })), [w.posts]);
  const open = openKey ? byKey.get(openKey) : undefined;
  const acts = (post: WallPost): Omit<PostViewProps, "ink"> => ({
    post, accent, wallBg, viewer: w.viewer, wallOwner: w.isOwner && !post.repost, newTab,
    onRepost: w.viewer && post.wallOwner !== w.viewer ? () => w.repost(post.id) : undefined,
    onLike: () => w.like(post.id), onDelete: () => { setOpenKey(null); w.remove(post.id); }, onReport: () => w.report(post.id), onBlock: () => w.block(post.author.id),
    onPin: post.repost ? undefined : () => w.pin(post.id, !post.pinned), onOpenAttach: setFrag,
  });
  const show = (post: WallPost) => {
    setOpenKey(postKey(post));
    if (!post.repost && !w.replies[post.id]) w.loadReplies(post.id);
  };
  return (
    <>
      <div className="pstwall" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-x pan-y", padding: "4px 6px 8px", overscrollBehavior: "contain" }}>
        {!w.loaded && <SkelGrid tint={ink} />}
        {w.loaded && w.posts.length === 0 && (
          <div aria-label="Todavía no hay posts" style={{ display: "grid", placeItems: "center", gap: 10, padding: "56px 16px", color: dim, font: `600 14px ${UI_FONT}` }}>
            <span aria-hidden style={{ display: "flex", gap: 4, width: 150, height: 74 }}>
              <span style={{ flex: 1.3, background: hexAlpha(ink, 0.14) }} />
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}><span style={{ flex: 1.4, background: hexAlpha(ink, 0.1) }} /><span style={{ flex: 1, background: hexAlpha(ink, 0.08) }} /></span>
            </span>
            Todavía no hay posts
          </div>
        )}
        {w.posts.length > 0 && (
          <PostGrid items={items} more={false} render={(key, o) => {
            const post = byKey.get(key);
            if (!post) return null;
            return <PostTile {...acts(post)} ink={ink} {...o} onOpen={() => show(post)}
              meta={post.repost && ownerHandle ? <div className="pst-meta" style={{ color: dim }}><RepostGlyph /><span data-no-i18n="">@{ownerHandle} reposteó{post.wallHandle && post.wallHandle !== post.author.handle ? ` · muro de @${post.wallHandle}` : ""}</span></div> : undefined} />;
          }} />
        )}
        {w.more && (
          <button type="button" onClick={w.loadMore}
            style={{ display: "block", margin: "8px auto 10px", height: 36, padding: "0 18px", borderRadius: 999, border: `1px solid ${hexAlpha(ink, 0.16)}`, background: "transparent", color: ink, cursor: "pointer", font: `600 13px ${UI_FONT}` }}>
            Ver más
          </button>
        )}
      </div>
      <div style={{ padding: "8px 12px calc(12px + env(safe-area-inset-bottom, 0px))" }}>
        {w.viewer === null ? (
          // MyLand OS (Etapa 7): una píldora translúcida, como el campo de escribir.
          <a href={loginHref} style={{ display: "flex", alignItems: "center", gap: 8, height: 42, padding: "0 16px", borderRadius: 999,
            background: "rgba(28,26,32,.42)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)",
            color: "#F5F5F7", font: `600 14px ${UI_FONT}`, textDecoration: "none" }}>
            <span style={{ flex: 1 }}>Entra para escribir en su muro</span><span aria-hidden style={{ opacity: .6 }}>›</span>
          </a>
        ) : w.viewer && !w.canWrite ? (
          <p aria-label="Muro cerrado" style={{ margin: 4, display: "flex", justifyContent: "center", color: dim }}><BlockIcon size={18} /></p>
        ) : w.viewer ? (
          <button type="button" className="pstwall__write" onClick={() => setWriting(true)}>
            {w.isOwner ? "¿Qué cuentas?" : <>Escribe en el muro de <span data-no-i18n="">@{ownerHandle ?? ""}</span></>}
          </button>
        ) : null}
      </div>
      {open && (
        <PostOpen label="Volver al muro" face={face} blocked={!!frag} onClose={() => setOpenKey(null)}
          piece={width => <PostTile {...acts(open)} ink={face.ink} wallBg={face.bg} width={width} whole />}>
          <PostThread key={openKey} flat post={open} viewer={w.viewer} ink={face.ink} accent={accent} wallBg={face.bg} newTab={newTab} loginHref={loginHref}
            ctl={open.repost ? undefined : {
              list: w.replies[open.id] ?? null, owner: w.isOwner, canWrite: w.canWrite, like: w.like, remove: w.remove, report: w.report, block: w.block,
              send: (body, style) => w.post(body, style, open.id, null),
            }} />
        </PostOpen>
      )}
      {writing && w.viewer && (
        <PostOpen label="Volver al muro" face={face} onClose={() => setWriting(false)}>
          <div style={{ padding: "4px 12px 16px" }}>
            <Composer piece ink={face.ink} accent={accent} wallBg={face.bg} attachFor={w.isOwner ? w.viewer : null} autoFocus
              placeholder={w.isOwner ? "¿Qué cuentas?" : `Escribe en el muro de @${ownerHandle ?? ""}…`}
              onSend={async (body, style, attach) => {
                const e = await w.post(body, style, null, attach ?? null);
                if (!e) setWriting(false);
                return e;
              }} />
          </div>
        </PostOpen>
      )}
      {frag && <ResourceViewer target={{ ownerId: frag.ownerId, ownerHandle: frag.ownerHandle ?? "", key: frag.key, src: frag.src }} accent={accent} newTab={newTab} onClose={() => setFrag(null)} />}
    </>
  );
}
