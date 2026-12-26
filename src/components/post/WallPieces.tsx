"use client";
/**
 * El widget Muro del dorso (2026-12-26): the wall's newest posts as small pieces — each with its own letter and colors, a
 * picture shown as a picture. Fills its slot (w × h px) in any theme; opening the wall is the widget's business.
 */
import React, { useEffect } from "react";
import { fragSrc } from "@/components/feed/Fragments";
import { ProBadge } from "@/components/pro/ProBits";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { boxBgCss, boxBorderCss } from "@/components/pro/Look";
import { bubbleNeedsEdge, postFontFamily, resolvePostStyle, type WallPost } from "@/lib/wall";
import { hexAlpha } from "@/lib/comments";
import { postFontFace } from "@/lib/postFonts";
import { ensureFont, isGothic } from "@/lib/gothicFonts";
import { fitFont } from "@/lib/postGrid";
import { postKey } from "@/hooks/useWall";
import { lookOf } from "./PostTile";
import { pieceSkin } from "./pieceSkin";

const GAP = 3, PAD = 4;
export function WallPieces({ posts, w, h }: { posts: WallPost[]; w: number; h: number }) {
  if (!posts.length) return <span className="pstm" style={{ alignItems: "center", justifyContent: "center", opacity: .7 }}>Todavía no hay posts</span>;
  const cols = w >= 190 && posts.length > 1 ? 2 : 1;
  const per = Math.max(1, Math.min(4, Math.floor((h - PAD * 2) / 74)));
  // The first column holds one less when there is room: uneven, like the wall.
  const take = cols === 1 ? [per] : [Math.max(1, per - (per > 1 ? 1 : 0)), per];
  const share = cols === 1 ? [1] : [0.54, 0.46];
  let at = 0;
  return (
    <span className="pstm" aria-hidden="true">
      {take.map((n, c) => {
        const list = posts.slice(at, at += n);
        const cw = (w - PAD * 2 - (cols - 1) * GAP) * share[c], ch = (h - PAD * 2 - (Math.max(1, list.length) - 1) * GAP) / Math.max(1, list.length);
        return list.length > 0 && <span key={c} className="pstm__col" style={{ flexGrow: share[c] }}>{list.map(p => <Piece key={postKey(p)} p={p} w={cw} h={ch} />)}</span>;
      })}
    </span>
  );
}

function Piece({ p, w, h }: { p: WallPost; w: number; h: number }) {
  const look = lookOf(p), st = resolvePostStyle(p.style, p.author);
  const { framed, ink, textColor, bubble } = pieceSkin(look, p.style, st, "#f5f5f7");
  useEffect(() => { if (isGothic(st.font)) ensureFont(st.font); }, [st.font]);
  const face = postFontFace(st.font);
  const text = p.title ?? p.body.trim(), pic = !text && p.attach && !p.attach.gone;
  const fs = Math.min(22, Math.max(11, Math.round(fitFont(text, w, { size: p.style?.size, k: face.k }) * 0.78)));
  const lines = Math.max(1, Math.floor((h - 34) / (fs * 1.22)));
  const box = look.box?.bg;
  const bg = look.frame ? boxBgCss(look.frame.bg) : box?.kind === "gradient" && box.color ? `linear-gradient(${box.angle ?? 135}deg, ${box.color}, ${box.to ?? box.color})` : box?.color ?? look.card?.bg?.color ?? st.bg;
  return (
    <span className={`pstm__it${pic ? " pstm__it--pic" : ""}`} data-no-i18n=""
      style={{ background: bg, color: ink, ...(look.frame ? { ...boxBorderCss(look.frame.border, false), borderRadius: Math.min(10, look.frame.radius) } : bubbleNeedsEdge(st.bg, "#151517") ? { boxShadow: `inset 0 0 0 1px ${hexAlpha(st.color, 0.16)}` } : null) }}>
      {pic ? <img className="pstm__pic" src={fragSrc(p.attach!.src, 400)} alt="" loading="lazy" draggable={false} />
        : <span className="pstm__tx"><span style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", fontFamily: postFontFamily(st.font), fontWeight: face.w, lineHeight: 1.18, fontSize: fs, color: framed && bubble ? ink : textColor }}>{text || "Imagen borrada"}</span></span>}
      <span className="pstm__by"><b>@{p.author.handle}</b>{!p.author.pro && p.author.premium && <PremiumBadge size={12} title={null} />}<ProBadge pro={p.author.pro} size={13} /></span>
    </span>
  );
}
