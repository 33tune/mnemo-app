"use client";
/**
 * A post's Pro look (Pro v2, 2026-11-30): the whole-post frame (a theme with personality, or a custom box), the pet
 * roaming inside it, and the blinkies decorating it. Everything is CSS; animations run only on screen.
 */
import React from "react";
import type { PostDeco, PostLook, ThemeId } from "@/lib/proCore";
import { petById } from "@/lib/pets";
import { PostBox } from "./ProBits";
import Blinkie from "./Blinkie";

export const THEME_INFO: Record<ThemeId, { label: string; ink: string; corner?: string; bar?: boolean; font?: string }> = {
  gothic: { label: "Gótico", ink: "#e8dcf5", corner: "✠" },
  scene: { label: "Scene", ink: "#000000", corner: "★" },
  win98: { label: "Windows 98", ink: "#000000", bar: true },
  kawaii: { label: "Kawaii", ink: "#d63f8c", corner: "♡" },
  matrix: { label: "Matrix", ink: "#33ff66" },
  aero: { label: "Aero", ink: "#123a6b", bar: true },
  emo: { label: "Emo", ink: "#ff9ccc", corner: "✝" },
  angel: { label: "Ángel", ink: "#6d6aa8", corner: "✧" },
};

/** The pet inside a post: roams everywhere (behind the text), or sits / sleeps in a corner. */
export function PetRoam({ pet, live, size = 26 }: { pet: NonNullable<PostLook["pet"]>; live: boolean; size?: number }) {
  const sheet = petById(pet.kind);
  if (!sheet) return null;
  const mode = pet.mode ?? "roam";
  const a = mode === "roam" ? sheet.anims.walk : mode === "sit" ? sheet.anims.sit : sheet.anims.sleep;
  return (
    <span className={`ppet ppet--${mode}`} data-pa={live && mode === "roam" ? "" : undefined} aria-hidden
      style={{ ["--ps" as string]: `${size}px` }}>
      <span className="ppet__x"><span className="ppet__y">
        <span className={`ppet__s${mode === "roam" ? " ppet__s--walk" : ""}`}
          style={{ backgroundImage: `url(${sheet.sheet})`, backgroundSize: `${sheet.cols * size}px auto`, backgroundPosition: `0 ${-a.row * size}px`,
            ["--pn" as string]: a.frames, ["--pfx" as string]: `${-a.frames * size}px` }} />
        {mode === "sleep" && <span className="ppet__z">z</span>}
      </span></span>
    </span>
  );
}

/** Blinkies decorating a post. */
export function DecoRow({ deco, live }: { deco: PostDeco; live: boolean }) {
  return (
    <span className={`pdeco pdeco--${deco.size}`}>
      {deco.items.map((b, i) => <Blinkie key={b.id + i} b={b} scale={deco.size} live={live} />)}
    </span>
  );
}

/** The whole post's frame: a theme, a custom box, or nothing. `handle` names the window of Win98 / Aero. */
export function LookFrame({ look, handle, live, children, compact }: { look: PostLook; handle: string; live: boolean; children: React.ReactNode; compact?: boolean }) {
  const pet = look.pet ? <PetRoam pet={look.pet} live={live} size={compact ? 22 : 26} /> : null;
  if (look.theme) {
    const t = THEME_INFO[look.theme];
    return (
      <div className={`pth pth--${look.theme}`} style={compact ? { padding: t.corner ? "9px 20px" : "9px 11px" } : undefined}>
        {t.bar && (
          <div className="pth__bar" style={compact ? { margin: `-9px ${t.corner ? -20 : -11}px 8px` } : undefined}>
            <b>{handle}.exe</b><span className="pth__btn">_</span><span className="pth__btn">□</span><span className="pth__btn">×</span>
          </div>
        )}
        {t.corner && ["tl", "tr", "bl", "br"].map(c => <span key={c} className={`pth__c pth__c--${c}`} aria-hidden>{t.corner}</span>)}
        {pet}
        <div className="pth__in">{children}</div>
      </div>
    );
  }
  if (look.card || pet) {
    return (
      <PostBox box={look.card} defaultShape="round" under={pet}
        base={{ display: "block", ...(look.card ? { padding: compact ? "8px 10px" : "10px 12px", margin: "4px 0" } : { padding: pet ? "6px 0" : undefined }) }} inner={{ display: "block" }}>
        {children}
      </PostBox>
    );
  }
  return <>{children}</>;
}

/** The ink the name / time use on this look (null = the wall's own). */
export function lookInk(look: PostLook): string | null {
  return look.theme ? THEME_INFO[look.theme].ink : null;
}
