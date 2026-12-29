"use client";
/**
 * What Pro looks like, drawn with the real pieces (2026-12-01): sample posts in boxes with blinkies and the fox, the
 * badges. Used by /store, the "MYLAND PRO" announcement and the Pro menu for people who are not Pro yet.
 */
import React from "react";
import type { PostLook } from "@/lib/proCore";
import { PRO_BADGE, FOUNDER_BADGE } from "@/lib/proCore";
import { BOX_TEMPLATES } from "./Look";
import { BLINKIE_TEMPLATES } from "./Blinkie";
import { LookSample } from "./DesignPicker";

const box = (i: number) => { const { name: _n, ...t } = BOX_TEMPLATES[i]; return { ...t, id: `t${i}` }; };
const blk = (i: number, id: string) => ({ ...BLINKIE_TEMPLATES[i], id });

export const SAMPLE_POSTS: { look: PostLook; text: string; font?: string; bg?: string; color?: string; handle: string }[] = [
  { handle: "luna", text: "la noche es mía", font: "UnifrakturMaguntia", bg: "#2a2733", color: "#ffffff",
    look: { frame: box(0), deco: { items: [blk(2, "a")], size: 1, place: "below" }, pet: { kind: "fox", mode: "roam" } } },
  { handle: "rawr", text: "RAWR xD", bg: "#000000", color: "#ffffff",
    look: { frame: box(1), deco: { items: [blk(3, "b"), blk(0, "c")], size: 1, place: "below" } } },
  { handle: "angel", text: "too kawaii to live", bg: "#ff7ac0", color: "#ffffff",
    look: { frame: box(3), pet: { kind: "fox", mode: "sit" } } },
];

/** One sample post (live: blinkies blink, the fox walks). */
export function SamplePost({ i, live = true }: { i: number; live?: boolean }) {
  const s = SAMPLE_POSTS[i % SAMPLE_POSTS.length];
  return <LookSample look={s.look} text={s.text} style={{ font: s.font, bg: s.bg, color: s.color }} handle={s.handle} live={live} />;
}

export function Badges({ size = 64 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: size * 0.2, alignItems: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={PRO_BADGE} alt="Pro" width={size} height={size} style={{ filter: "drop-shadow(0 6px 18px rgba(198,244,50,.35))" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={FOUNDER_BADGE} alt="Fundador" width={size} height={size} style={{ filter: "drop-shadow(0 6px 18px rgba(232,196,104,.4))" }} />
    </span>
  );
}

/** The short list of what you get (announcement, Pro menu). */
export const PRO_PERKS_SHORT: { es: string; en: string }[] = [
  { es: "Cajas, blinkies y mascota en tus posts", en: "Boxes, blinkies and a pet on your posts" },
  { es: "Posts más largos (450 / 650)", en: "Longer posts (450 / 650)" },
  { es: "Más imágenes, stickers y espacio", en: "More images, stickers and space" },
  { es: "Insignia al lado de tu @", en: "A badge next to your @" },
  { es: "Fuentes góticas y diseños guardados", en: "Gothic fonts and saved designs" },
  { es: "Reproductor retro con tus canciones", en: "Retro player with your songs" },
  { es: "Tus posts llegan a más gente", en: "Your posts reach more people" },
];
