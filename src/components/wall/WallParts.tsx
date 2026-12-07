"use client";
/**
 * Muro (2026-11-25, v2 2026-11-26): the pieces of the wall (the back of the
 * card): a post (author, the bubble in the author's style — contrast fixed
 * automatically —, heart / reply / more, pinned), the composer (a compact bar:
 * font picker with search, text color, bubble color, size, animation, recent
 * looks — previews, not words) and the wall body (list + composer).
 */
import { ProBadge, PostBox, RingAvatar, ProName, useBoxAnim } from "@/components/pro/ProBits";
import { LookFrame, DecoRow, lookInk } from "@/components/pro/Look";
import DesignPicker, { Popover, designState, saveIntoPreset, saveAsNewPreset, undoToPreset, LookSample, DesignStrip } from "@/components/pro/DesignPicker";
import { ensureFont, isGothic, GOTHIC_FONTS } from "@/lib/gothicFonts";
import { useMyPro, limitsOf } from "@/lib/pro";
import { cleanLook, postPetsOf } from "@/lib/proCore";
import { effectsLockedForMe } from "@/lib/pro";
import { openPaywall } from "@/components/pro/Paywall";
import { isOfficial } from "@/lib/official";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeartIcon, CommentIcon } from "@/components/canvas/StatsRow";
import { hexAlpha, timeAgo } from "@/lib/comments";
import { formatViewCount } from "@/lib/profileCardLayout";
import { CANVAS_FONTS } from "@/lib/fontList";
import {
  POST_COLORS, POST_BGS, POST_SIZES, POST_FX, postFontFamily, postLength, resolvePostStyle, sameStyle, cleanPostStyle, bubbleNeedsEdge, readableOn,
  type PostAuthor, type PostStyle, type WallPost, type PostFx, type PostAttach,
} from "@/lib/wall";
import { usePostStyle, postKey, useMe, type WallState } from "@/hooks/useWall";
import { PostText, FX_LABEL, useCss as usePostCss } from "./PostText";
import { PostThread } from "./PostThread";
import { AttachPicker, AttachChip, AttachView, type AttachChoice, type Tab as AttachTab } from "@/components/feed/Fragments";
import { ResourceViewer } from "./Resources";
import { Sheet } from "@/components/v6/ui";
import { V6Icon } from "@/components/v6/icons";
import { copyText } from "@/components/nav/Home";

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
  /** v6 (7a): the wall's owner wrote it — a small «dueño» tag next to the name. */
  ownerTag?: boolean;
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
  const [menu, setMenu] = useState(false);
  const [done, setDone] = useState<null | "report" | "block">(null);
  const [copied, setCopied] = useState(false);
  const who = post.author.handle ? `@${post.author.handle}` : "alguien";
  const href = post.author.handle ? `/${post.author.handle}` : undefined;
  const mine = !!p.viewer && p.viewer === post.author.id;
  const canDelete = mine || !!p.wallOwner;
  const canReport = !!p.viewer && !mine;
  const canBlock = !!p.wallOwner && !mine;
  const canPin = !!p.wallOwner && !post.parentId && !!p.onPin;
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
      <a href={href} target={p.newTab ? "_blank" : undefined} rel="noreferrer" aria-label={who} tabIndex={-1} style={{ textDecoration: "none" }}>
        <RingAvatar ring={founder ? pro?.prefs.ring : undefined} size={avatar}><Avatar a={post.author} size={avatar} ink={ink} /></RingAvatar>
      </a>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, fontSize: 12.5, marginBottom: 4 }}>
          <a href={href} target={p.newTab ? "_blank" : undefined} rel="noreferrer"
            style={{ color: ink, fontWeight: 650, textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {founder && pro?.prefs.nameFx ? <ProName text={who} look={post.author.nameStyle} fallback={{ color: ink }} /> : who}
          </a>
          <ProBadge pro={pro} size={p.compact ? 17 : 20} />
          {p.ownerTag && <span style={{ flex: "none", padding: "1px 6px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, letterSpacing: ".02em", color: on, background: hexAlpha(on, 0.14) }}>dueño</span>}
          {isOfficial(post.author.handle) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/logo.webp" alt="myLand" title="myLand" width={15} height={15} draggable={false} style={{ flex: "none", display: "block", borderRadius: 4 }} />
          )}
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
        <div style={{ display: "flex", alignItems: "center", gap: 2, marginTop: 3, marginLeft: -6, color: dim, fontSize: 12, fontWeight: 600 }}>
          <button type="button" onClick={p.viewer ? p.onLike : undefined} aria-pressed={post.liked} disabled={!p.viewer}
            aria-label={`${post.liked ? "Quitar me gusta" : "Me gusta"} (${post.likes})`} title={p.viewer ? undefined : "Inicia sesión"}
            style={{ ...roundBtn, width: "auto", height: 28, padding: "0 6px", gap: 4, display: "flex", color: post.liked ? p.accent : dim, cursor: p.viewer ? "pointer" : "default" }}>
            <HeartIcon size={15} filled={post.liked} />{post.likes > 0 && <span>{formatViewCount(post.likes)}</span>}
          </button>
          {(p.onThread || p.onReply) && (
            <button type="button" onClick={p.onThread ?? p.onReply} aria-expanded={p.onThread ? !!p.threadOpen : undefined}
              aria-label={`Responder (${post.replies})`}
              style={{ ...roundBtn, width: "auto", height: 28, padding: "0 6px", gap: 4, display: "flex", color: p.threadOpen ? ink : dim }}>
              <CommentIcon size={15} />{!p.compact && <span>Responder</span>}{post.replies > 0 && <span>{p.compact ? "" : "· "}{formatViewCount(post.replies)}</span>}
            </button>
          )}
          {p.onRepost && p.viewer && (
            <button type="button" onClick={p.onRepost} aria-pressed={!!post.reposted}
              aria-label={`${post.reposted ? "Quitar repost" : "Repostear en mi muro"} (${post.reposts ?? 0})`} title={post.reposted ? "Quitar repost" : "Repostear"}
              style={{ ...roundBtn, width: "auto", height: 28, padding: "0 6px", gap: 4, display: "flex", color: post.reposted ? on : dim }}>
              <RepostGlyph size={15} />{(post.reposts ?? 0) > 0 && <span>{formatViewCount(post.reposts ?? 0)}</span>}
            </button>
          )}
          <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-expanded={menu} aria-label="Más opciones del post" style={{ ...roundBtn, width: 28, height: 28, color: dim }}>
            <MoreIcon />
          </button>
          {/* v6 (7a): the post's actions in a sheet from the bottom (was a floating pill). */}
          <Sheet open={menu} onClose={() => setMenu(false)} title={who} label="Opciones del post">
            {canPin && (
              <button type="button" className="v6-sheet__row" onClick={() => { setMenu(false); p.onPin?.(); }}>
                <V6Icon name="pin" size={18} /><span style={{ flex: 1 }}>{post.pinned ? "Soltar del muro" : "Fijar arriba"}</span>
              </button>
            )}
            {post.body.trim() && (
              <button type="button" className="v6-sheet__row" onClick={() => { void copyText(post.body).then(() => { setCopied(true); window.setTimeout(() => { setCopied(false); setMenu(false); }, 700); }); }}>
                <V6Icon name={copied ? "check" : "copy"} size={18} /><span style={{ flex: 1 }}>{copied ? "Copiado" : "Copiar texto"}</span>
              </button>
            )}
            {canReport && (
              <button type="button" className="v6-sheet__row" onClick={() => { setMenu(false); p.onReport?.(); setDone("report"); }}>
                <V6Icon name="flag" size={18} /><span style={{ flex: 1 }}>Denunciar</span>
              </button>
            )}
            {canBlock && (
              <button type="button" className="v6-sheet__row" onClick={() => { setMenu(false); p.onBlock?.(); setDone("block"); }}>
                <V6Icon name="ban" size={18} /><span style={{ flex: 1 }}>Bloquear a {who} en mi muro</span>
              </button>
            )}
            {canDelete && (
              <button type="button" className="v6-sheet__row" style={{ color: "var(--v6-danger)" }} onClick={() => { setMenu(false); p.onDelete?.(); }}>
                <V6Icon name="trash" size={18} /><span style={{ flex: 1 }}>Borrar</span>
              </button>
            )}
          </Sheet>
          {done && <span role="status" aria-label={done === "report" ? "Reportado" : "Bloqueado"} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: p.accent }}>{done === "report" ? <FlagIcon size={12} /> : <BlockIcon size={12} />}</span>}
        </div>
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
export function Composer({ ink, accent, onSend, placeholder, replyTo, onCancelReply, autoFocus, wallBg, lima, attachFor, isReply, focusKey, formId }: {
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
  /** v6 (4e) «Nuevo post»: a full page — live preview on top, the designs as a strip, attach buttons; Publicar lives in
   *  the page's bar (a submit button with form={formId}). */
  formId?: string;
}) {
  const page = !!formId;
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
  const [picking, setPicking] = useState<false | AttachTab>(false);
  const [lookBusy, setLookBusy] = useState(false);
  const [aaOpen, setAaOpen] = useState<HTMLElement | null>(null);
  const [aaTab, setAaTab] = useState<"Letra" | "Color" | "Globo" | "Tamaño" | "Animación">("Letra");
  const me = useMe();
  const reply = !!replyTo || !!isReply;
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
  const fontLabel = CANVAS_FONTS.find(f => f.key === st.font)?.label ?? st.font;

  return (
    <form ref={box} id={formId} onSubmit={e => { e.preventDefault(); send(); }} style={{ display: "flex", flexDirection: "column", gap: page ? 14 : 8 }}>
      {replyTo && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: hexAlpha(ink, 0.7), fontSize: 12.5 }}>
          <ReplyArrow /><Avatar a={replyTo} size={18} /><span style={{ fontWeight: 650 }}>@{replyTo.handle}</span>
          <button type="button" onClick={onCancelReply} aria-label="No responder" style={{ ...roundBtn, width: 22, height: 22 }}><CloseIcon size={12} /></button>
        </div>
      )}
      {attach && <AttachChip a={attach} ink={ink} onRemove={() => setAttach(null)} />}
      {page && (
        <div aria-hidden className="v6-npost__preview">
          <span className="v6-npost__label">Así lo van a ver</span>
          <div style={{ width: "100%", maxWidth: 420 }}>
            <LookSample look={ds && !ds.plain ? ds.look : {}} text={text} style={ps.style} handle={me?.handle ?? "tu"} live />
          </div>
        </div>
      )}
      {!page && open && ds && !ds.plain && (
        <div aria-hidden>
          <div style={{ font: `700 10px ${UI_FONT}`, letterSpacing: ".08em", color: hexAlpha(ink, 0.55), margin: "0 4px 6px" }}>ASÍ VA A SALIR</div>
          <div style={{ maxHeight: 220, overflow: "hidden", borderRadius: 12 }}>
            <LookSample look={ds.look} text={text} style={ps.style} handle={me?.handle ?? "tu"} live />
          </div>
        </div>
      )}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        {attachFor && !replyTo && !page && (
          <button type="button" onClick={() => setPicking("card")} aria-label="Adjuntar un fragmento" title="Adjuntar un fragmento"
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
        {!page && <button type="submit" disabled={(!text.trim() && !attach) || sending || len > postMax} aria-label="Enviar" className={lima ? "gf-btn gf-btn--lima" : undefined}
          style={lima ? { width: 42, height: 42, padding: 0, flex: "none", borderRadius: 21, opacity: (!text.trim() && !attach) || sending || len > postMax ? 0.5 : 1 }
            : { ...roundBtn, width: 42, height: 42, flex: "none", background: accent, color: "#fff", opacity: (!text.trim() && !attach) || sending || len > postMax ? 0.4 : 1 }}>
          <SendIcon />
        </button>}
      </div>
      {page && !reply && (
        <DesignStrip prefs={pro ? pro.prefs : null} text={text} style={ps.style} setStyle={ps.setStyle} onBusy={setLookBusy} handle={me?.handle ?? "tu"} />
      )}
      {page && attachFor && (
        <div className="v6-npost__attach">
          {([["card", "Mi card", "card"], ["room", "Mi sala", "image"], ["reposts", "Reposteados", "repeat"]] as const).map(([t, label, icon]) => (
            <button key={t} type="button" className="v6-btn v6-gel2 v6-press" onClick={() => setPicking(t)}><V6Icon name={icon} size={15} stroke={2.1} />{label}</button>
          ))}
        </div>
      )}
      {(open || page) && (
        <div role="toolbar" aria-label="Estilo" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", color: ink }}>
          {pro && !reply && !page && <DesignPicker prefs={pro.prefs} text={text} style={ps.style} setStyle={ps.setStyle} onBusy={setLookBusy} handle={me?.handle ?? "tu"} />}
          <button type="button" aria-label="Letra, colores, tamaño y animación" aria-expanded={!!aaOpen} onClick={e => { const el = e.currentTarget; setAaOpen(o => (o ? null : el)); }}
            style={{ ...tool(!!aaOpen), minWidth: 40, fontFamily: postFontFamily(st.font), fontSize: 15, gap: 5 }}>
            <span aria-hidden style={{ color: st.color, background: st.bg, borderRadius: 6, padding: "1px 5px", boxShadow: `0 0 0 1px ${hexAlpha(ink, 0.25)}` }}>Aa</span>
            <span aria-hidden style={{ opacity: .55, fontFamily: UI_FONT, fontSize: 11 }}>{aaOpen ? "▴" : "▾"}</span>
          </button>
          {ds?.modified && (
            <span style={{ display: "flex", gap: 4, marginLeft: "auto" }}>
              <button type="button" onClick={() => { setLookBusy(true); saveIntoPreset(pro!.prefs, ps.style).finally(() => setLookBusy(false)); }} style={{ ...tool(true), fontSize: 12, fontWeight: 700 }}>Guardar en {ds.name}</button>
              <button type="button" onClick={() => { setLookBusy(true); saveAsNewPreset(pro!.prefs, ps.style).finally(() => setLookBusy(false)); }} style={{ ...tool(false), fontSize: 12 }}>Como nuevo</button>
              <button type="button" onClick={() => { setLookBusy(true); undoToPreset(pro!.prefs, ps.setStyle).finally(() => setLookBusy(false)); }} style={{ ...tool(false), fontSize: 12 }}>Deshacer</button>
            </span>
          )}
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
      {picking && attachFor && <AttachPicker viewer={attachFor} initial={picking} onClose={() => setPicking(false)} onPick={a => { setAttach(a); setPicking(false); input.current?.focus({ preventScroll: true }); }} />}
    </form>
  );
}

// ── Wall body (posts + composer) ─────────────────────────────────────────────
export function WallBody({ w, ink, accent, wallBg, ownerHandle, newTab, loginHref }: {
  w: WallState; ink: string; accent: string; wallBg: string; ownerHandle?: string; newTab?: boolean; loginHref: string;
}) {
  const [thread, setThread] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<WallPost | null>(null);
  // Responder a una respuesta (2026-11-29): still the post's thread, the text starts with @who.
  const [replyAt, setReplyAt] = useState<PostAuthor | null>(null);
  const [frag, setFrag] = useState<PostAttach | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const dim = hexAlpha(ink, 0.58);
  const openThread = (post: WallPost) => {
    setThread(post.id);
    if (!w.replies[post.id]) w.loadReplies(post.id);
    setReplyTo(w.canWrite ? post : null);
    setReplyAt(null);
  };
  const closeThread = () => { setThread(null); setReplyTo(null); setReplyAt(null); };
  // v6 (7b): a thread opens as its own view (back = «Muro»), the writer fixed at the bottom.
  const open = thread ? w.posts.find(x => x.id === thread && !x.repost) ?? null : null;

  const composer = (
    w.viewer === null ? (
      <a href={loginHref} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px", borderRadius: 999, background: accent, color: "#fff", fontWeight: 650, textDecoration: "none" }}>
        <WallIcon size={16} /> Inicia sesión para escribir
      </a>
    ) : w.viewer && !w.canWrite ? (
      <p aria-label="Muro cerrado" style={{ margin: 4, display: "flex", justifyContent: "center", alignItems: "center", gap: 6, color: dim, fontSize: 12.5 }}><BlockIcon size={16} /> Solo la dueña o el dueño escribe acá</p>
    ) : w.viewer ? (
      <Composer ink={ink} accent={accent} wallBg={wallBg} attachFor={w.isOwner && !open ? w.viewer : null}
        placeholder={replyTo ? `Responder a @${(replyAt ?? replyTo.author).handle}` : w.isOwner ? "¿Qué estás pensando?" : `Escríbele a @${ownerHandle ?? ""}`}
        replyTo={replyTo ? replyAt ?? replyTo.author : null} focusKey={focusKey}
        onCancelReply={() => { if (open) setReplyAt(null); else { setReplyTo(null); setReplyAt(null); } }}
        onSend={async (body, style, attach) => {
          const at = replyTo && replyAt?.handle && !body.trimStart().toLowerCase().startsWith(`@${replyAt.handle.toLowerCase()}`) ? `@${replyAt.handle} ${body}` : body;
          const e = await w.post(at, style, replyTo?.id ?? null, attach ?? null);
          if (!e && replyTo) { setReplyAt(null); if (!open) openThread(replyTo); }
          return e;
        }} />
    ) : null
  );

  if (open) {
    const replies = w.replies[open.id];
    return (
      <>
        <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderBottom: `1px solid ${hexAlpha(ink, 0.12)}` }}>
          <button type="button" className="v6-back v6-press" onClick={closeThread} aria-label="Volver al muro">Muro</button>
          <span style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: 14, marginRight: 56 }}>Hilo</span>
        </div>
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-y", padding: "6px 14px 10px", overscrollBehavior: "contain" }}>
          <PostView post={open} ink={ink} accent={accent} wallBg={wallBg} viewer={w.viewer} wallOwner={w.isOwner} newTab={newTab}
            ownerTag={open.author.id === open.wallOwner}
            onRepost={w.viewer && open.wallOwner !== w.viewer ? () => w.repost(open.id) : undefined}
            onLike={() => w.like(open.id)}
            onReply={w.canWrite ? () => { setReplyTo(open); setReplyAt(null); setFocusKey(k => k + 1); } : undefined}
            onDelete={() => { w.remove(open.id); closeThread(); }} onReport={() => w.report(open.id)} onBlock={() => w.block(open.author.id)}
            onPin={() => w.pin(open.id, !open.pinned)} onOpenAttach={setFrag} />
          <div style={{ margin: "10px 0 4px", font: `600 11px ${UI_FONT}`, letterSpacing: ".08em", textTransform: "uppercase", color: dim }}>
            {open.replies === 1 ? "1 respuesta" : `${formatViewCount(open.replies)} respuestas`}
          </div>
          {replies === undefined && <div aria-label="Cargando" style={{ display: "grid", placeItems: "center", padding: 24, color: dim }}><WallIcon size={22} /></div>}
          <div style={{ marginLeft: 14, paddingLeft: 12, borderLeft: `2px solid ${hexAlpha(ink, 0.14)}` }}>
            {(replies ?? []).map(r => {
              const to = /^@([a-z0-9_.]+)/i.exec(r.body)?.[1];
              return (
                <div key={r.id}>
                  {to && <div style={{ fontSize: 11.5, color: dim, margin: "6px 0 -4px 33px" }} data-no-i18n="">respondiendo a @{to}</div>}
                  <PostView post={r} compact ink={ink} accent={accent} wallBg={wallBg} viewer={w.viewer} wallOwner={w.isOwner} newTab={newTab}
                    ownerTag={r.author.id === open.wallOwner}
                    onLike={() => w.like(r.id)} onDelete={() => w.remove(r.id)} onReport={() => w.report(r.id)} onBlock={() => w.block(r.author.id)}
                    onReply={w.canWrite ? () => { setReplyTo(open); setReplyAt(r.author); setFocusKey(k => k + 1); } : undefined} />
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${hexAlpha(ink, 0.12)}`, padding: "8px 12px calc(12px + env(safe-area-inset-bottom, 0px))" }}>
          {w.canWrite && w.viewer && <QuickReplies ink={ink} onSend={t => w.post(t, {}, open.id, null)} />}
          {composer}
        </div>
        {frag && <ResourceViewer target={{ ownerId: frag.ownerId, ownerHandle: frag.ownerHandle ?? "", key: frag.key, src: frag.src }} accent={accent} newTab={newTab} onClose={() => setFrag(null)} />}
      </>
    );
  }

  return (
    <>
      {/* v6 (7a): the writer on top of the wall. */}
      <div style={{ flex: "none", borderBottom: `1px solid ${hexAlpha(ink, 0.12)}`, padding: "10px 12px" }}>{composer}</div>
      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", touchAction: "pan-y", padding: "4px 14px calc(10px + env(safe-area-inset-bottom, 0px))", overscrollBehavior: "contain" }}>
        {!w.loaded && <div aria-label="Cargando" style={{ display: "grid", placeItems: "center", padding: 40, color: dim }}><WallIcon size={26} /></div>}
        {w.loaded && w.posts.length === 0 && (
          <div style={{ display: "grid", placeItems: "center", gap: 10, padding: "48px 16px", color: dim, textAlign: "center" }}>
            <span style={{ display: "flex", gap: 6, opacity: 0.8 }} aria-hidden>
              <span style={{ width: 54, height: 22, borderRadius: 11, borderTopLeftRadius: 4, background: hexAlpha(ink, 0.14) }} />
              <span style={{ width: 30, height: 22, borderRadius: 11, borderTopLeftRadius: 4, background: hexAlpha(ink, 0.1) }} />
            </span>
            <span style={{ fontWeight: 650, fontSize: 14, color: ink }}>Todavía no hay posts</span>
            <span style={{ fontSize: 12.5 }}>{w.isOwner ? "Escribe el primero arriba." : "Sé la primera persona en escribir."}</span>
          </div>
        )}
        {w.posts.map(post => {
          const pinned = !!post.pinned && !post.repost;
          const item = (
            <PostView post={post} ink={ink} accent={accent} wallBg={wallBg} viewer={w.viewer} wallOwner={w.isOwner && !post.repost} newTab={newTab}
              ownerTag={!post.repost && post.author.id === post.wallOwner}
              repostedBy={post.repost ? ownerHandle : undefined}
              onRepost={w.viewer && post.wallOwner !== w.viewer ? () => w.repost(post.id) : undefined}
              onLike={() => w.like(post.id)}
              threadOpen={thread === postKey(post)}
              onThread={post.repost ? () => setThread(t => (t === postKey(post) ? null : postKey(post))) : () => openThread(post)}
              onDelete={() => w.remove(post.id)} onReport={() => w.report(post.id)} onBlock={() => w.block(post.author.id)}
              onPin={post.repost ? undefined : () => w.pin(post.id, !post.pinned)}
              onOpenAttach={setFrag} />
          );
          return (
            <div key={postKey(post)}>
              {pinned ? (
                <div style={{ margin: "6px -8px", padding: "6px 8px 2px", borderRadius: 12, background: "rgba(59,130,246,.08)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 650, color: dim }}>
                    <PinIcon size={12} /><span data-no-i18n="">Fijado por @{ownerHandle}</span>
                  </div>
                  {item}
                </div>
              ) : item}
              {!post.repost && post.replies > 0 && (
                <button type="button" onClick={() => openThread(post)}
                  style={{ margin: "-2px 0 6px 39px", padding: "2px 0", border: "none", background: "none", color: accent, font: `600 12.5px ${UI_FONT}`, cursor: "pointer" }}>
                  {post.replies === 1 ? "Ver 1 respuesta" : `Ver ${formatViewCount(post.replies)} respuestas`}
                </button>
              )}
              {/* A repost answers on the post's own wall, right here (PostThread). */}
              {post.repost && thread === postKey(post) && (
                <PostThread post={post} viewer={w.viewer} ink={ink} accent={accent} wallBg={wallBg} newTab={newTab} />
              )}
            </div>
          );
        })}
        {w.more && (
          <button type="button" onClick={w.loadMore} aria-label="Ver más"
            style={{ display: "block", margin: "6px auto 10px", padding: "6px 18px", borderRadius: 999, border: `1px solid ${hexAlpha(ink, 0.16)}`, background: "transparent", color: dim, cursor: "pointer" }}>
            <MoreIcon />
          </button>
        )}
      </div>
      {frag && <ResourceViewer target={{ ownerId: frag.ownerId, ownerHandle: frag.ownerHandle ?? "", key: frag.key, src: frag.src }} accent={accent} newTab={newTab} onClose={() => setFrag(null)} />}
    </>
  );
}

/** v6 (7b): one-tap answers in a thread (sent at once). Text symbols, no emojis. */
const QUICK = ["♥", "✿", "☆", "jaja", "+1"];
function QuickReplies({ ink, onSend }: { ink: string; onSend: (t: string) => Promise<string | null> }) {
  const [state, setState] = useState<{ t: string; s: "sending" | "error" } | null>(null);
  const send = async (t: string) => {
    if (state?.s === "sending") return;
    setState({ t, s: "sending" });
    const e = await onSend(t);
    setState(e ? { t, s: "error" } : null);
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 8 }}>
      {QUICK.map(t => (
        <button key={t} type="button" data-no-i18n="" onClick={() => void send(t)} disabled={state?.s === "sending"} aria-label={`Responder ${t}`}
          style={{ flex: "none", height: 30, padding: "0 12px", borderRadius: 15, border: `1px solid ${hexAlpha(ink, 0.18)}`, background: hexAlpha(ink, 0.06), color: ink,
            font: `600 13px ${UI_FONT}`, cursor: "pointer", opacity: state?.s === "sending" && state.t !== t ? 0.5 : 1 }}>{t}</button>
      ))}
      {state?.s === "error" && (
        <button type="button" onClick={() => void send(state.t)} style={{ flex: "none", border: "none", background: "none", color: "#FF5A5F", font: `600 12px ${UI_FONT}`, cursor: "pointer" }}>
          No se envió · Reintentar
        </button>
      )}
    </div>
  );
}
