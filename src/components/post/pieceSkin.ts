import { lookInk } from "@/components/pro/Look";
import type { PostLook } from "@/lib/proCore";
import { contrast, readableOn, type WallPost } from "@/lib/wall";

const HEX = /^#[0-9a-f]{6}$/i;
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
