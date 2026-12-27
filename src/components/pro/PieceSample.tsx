"use client";
/** A post as the Feed and the Muro draw it, for the pickers and «Diseñar post» (2026-12-26): the text on its box, who at the foot. */
import React from "react";
import { hexAlpha } from "@/lib/comments";
import { postFontFace } from "@/lib/postFonts";
import type { PostLook } from "@/lib/proCore";
import { bubbleNeedsEdge, postFontFamily, resolvePostStyle, type PostStyle } from "@/lib/wall";
import { pieceSkin } from "@/components/post/pieceSkin";
import { LookFrame } from "./Look";
import { PostBox } from "./ProBits";

export function PieceSample({ look, text, style, handle, live, bare }: { look: PostLook; text?: string; style?: PostStyle; handle: string; live?: boolean; /** Only the word, no @. */ bare?: boolean }) {
  const st = resolvePostStyle(style), face = postFontFace(st.font);
  const { framed, bubble, ink, textColor } = pieceSkin(look, style ?? null, st, "#f5f5f7");
  const said = (text ?? "").trim().slice(0, 28) || "Hola :)";
  const words = <span className="pstx__t" style={{ color: textColor, fontFamily: postFontFamily(st.font), fontWeight: face.w, fontSize: Math.round((said.length < 12 ? 19 : 15) * face.k) }}>{said}</span>;
  const who = !bare && <span className="pstx__by" style={{ color: ink }} data-no-i18n="">@{handle}</span>;
  return (
    <span className="pst pstx" data-no-i18n="">
      {framed
        ? <LookFrame look={look} handle={handle} live={!!live} compact>{bubble ? <PostBox box={look.box} base={{ display: "block", padding: "4px 8px", borderRadius: 6, background: st.bg, color: st.color }}>{words}</PostBox> : words}{who}</LookFrame>
        : <PostBox box={look.box} defaultShape="square" inner={{ display: "flex" }}
            base={{ display: "flex", padding: "9px 11px", background: st.bg, color: ink, boxShadow: bubbleNeedsEdge(st.bg, "#000000") ? `inset 0 0 0 1px ${hexAlpha(ink, 0.16)}` : undefined }}>{words}{who}</PostBox>}
    </span>
  );
}
