"use client";
/**
 * Pixel pet (Pro, 2026-11-30): walks along the bottom of the screen, stops, looks at you, sits, yawns and falls asleep
 * when nobody touches anything. Cheap: one small sprite (background-position steps) moved with a CSS transition on
 * transform; pauses with the tab hidden; still with "reduce motion". Never blocks: only the pet itself takes taps.
 */
import React, { useEffect, useRef, useState } from "react";
import { petById, type PetSheet } from "@/lib/pets";

type Anim = keyof PetSheet["anims"];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export default function Pet({ kind, bottom = 18, scale = 1.5, zIndex = 2147480800 }: { kind: string; bottom?: number; scale?: number; zIndex?: number }) {
  const pet = petById(kind);
  const spriteRef = useRef<HTMLDivElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const [anim, setAnim] = useState<Anim>("idle");
  const [facingRight, setFacingRight] = useState(false);
  const [heart, setHeart] = useState(0);
  const x = useRef(0);
  const lastInteract = useRef(Date.now());
  const forced = useRef<Anim | null>(null);

  // Frames: step through the row at its fps.
  useEffect(() => {
    if (!pet || !spriteRef.current) return;
    const a = pet.anims[anim];
    const size = pet.cell * scale;
    let f = 0;
    const draw = () => { if (spriteRef.current) spriteRef.current.style.backgroundPosition = `${-f * size}px ${-a.row * size}px`; };
    draw();
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      f = (f + 1) % a.frames;
      // One-shot animations stay on their last frame.
      if (anim === "yawn" && f === 0) { f = a.frames - 1; }
      draw();
    }, 1000 / a.fps);
    return () => window.clearInterval(id);
  }, [pet, anim, scale]);

  // Behaviour loop.
  useEffect(() => {
    if (!pet) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const w = () => Math.max(120, window.innerWidth);
    const size = pet.cell * scale;
    x.current = rand(0.15, 0.7) * (w() - size);
    if (moverRef.current) { moverRef.current.style.transition = "none"; moverRef.current.style.transform = `translateX(${x.current}px)`; }
    if (reduce) { setAnim("sit"); return; }
    let t: number | null = null;
    const later = (ms: number, fn: () => void) => { t = window.setTimeout(fn, ms); };
    const onAny = () => { lastInteract.current = Date.now(); };
    window.addEventListener("pointermove", onAny, { passive: true });
    window.addEventListener("pointerdown", onAny, { passive: true });
    window.addEventListener("keydown", onAny);
    const step = () => {
      if (document.visibilityState !== "visible") { later(1500, step); return; }
      if (forced.current) { setAnim(forced.current); forced.current = null; later(2200, step); return; }
      const idleFor = Date.now() - lastInteract.current;
      if (idleFor > 45_000) { setAnim("sleep"); later(4000, step); return; }
      const r = Math.random();
      if (r < 0.45) {
        // Walk somewhere (speed ~ 40 px/s at scale 1).
        const target = rand(0.04, 0.94) * (w() - size);
        const dist = Math.abs(target - x.current);
        if (dist < 40) { later(300, step); return; }
        const secs = dist / (42 * scale);
        setFacingRight(target > x.current);
        setAnim("walk");
        x.current = target;
        if (moverRef.current) { moverRef.current.style.transition = `transform ${secs}s linear`; moverRef.current.style.transform = `translateX(${target}px)`; }
        later(secs * 1000, step);
      } else if (r < 0.62) { setAnim("idle"); later(rand(1800, 3200), step); }
      else if (r < 0.76) { setAnim("look"); later(rand(2200, 3400), step); }
      else if (r < 0.92) { setAnim("sit"); later(rand(3500, 6500), step); }
      else { setAnim("yawn"); later(1600, step); }
    };
    later(800, step);
    const onResize = () => { x.current = Math.min(x.current, w() - size); if (moverRef.current) { moverRef.current.style.transition = "none"; moverRef.current.style.transform = `translateX(${x.current}px)`; } };
    window.addEventListener("resize", onResize);
    return () => {
      if (t) window.clearTimeout(t);
      window.removeEventListener("pointermove", onAny); window.removeEventListener("pointerdown", onAny);
      window.removeEventListener("keydown", onAny); window.removeEventListener("resize", onResize);
    };
  }, [pet, scale]);

  if (!pet) return null;
  const size = pet.cell * scale;
  const tap = () => {
    lastInteract.current = Date.now();
    // Stop where it is and look at you, with a little heart.
    const el = moverRef.current;
    if (el) { const m = new DOMMatrix(getComputedStyle(el).transform); x.current = m.m41; el.style.transition = "none"; el.style.transform = `translateX(${x.current}px)`; }
    forced.current = "look";
    setAnim("look");
    setHeart(h => h + 1);
  };
  return (
    <div aria-hidden data-export-skip="" data-mnemo-ui="" style={{ position: "fixed", left: 0, right: 0, bottom, height: size, zIndex, pointerEvents: "none" }}>
      <div ref={moverRef} style={{ position: "absolute", left: 0, bottom: 0, width: size, height: size, willChange: "transform" }}>
        <div ref={spriteRef} onPointerDown={tap}
          style={{ width: size, height: size, pointerEvents: "auto", cursor: "pointer", imageRendering: "pixelated",
            backgroundImage: `url(${pet.sheet})`, backgroundRepeat: "no-repeat", backgroundSize: `${pet.cols * size}px auto`,
            transform: facingRight ? "scaleX(-1)" : undefined, filter: "drop-shadow(0 2px 0 rgba(0,0,0,.18))" }} />
        {heart > 0 && <span key={heart} style={{ position: "absolute", left: size / 2 - 8, top: -14, fontSize: 16, color: "#ff3d8b", animation: "pet-heart 1.1s ease-out forwards" }}>♥</span>}
      </div>
      <style>{`@keyframes pet-heart{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-22px)}}`}</style>
    </div>
  );
}

/** A tiny pet sitting on top of a Pro post box (Feed / walls): one still frame, no timers. */
export function PetPerch({ kind }: { kind: string }) {
  const pet = petById(kind);
  if (!pet) return null;
  const s = 30, a = pet.anims.sit;
  return (
    <span aria-hidden style={{ position: "absolute", right: 10, top: -s + 6, width: s, height: s, pointerEvents: "none", imageRendering: "pixelated",
      backgroundImage: `url(${pet.sheet})`, backgroundRepeat: "no-repeat", backgroundSize: `${pet.cols * s}px auto`, backgroundPosition: `0 ${-a.row * s}px`, zIndex: 3 }} />
  );
}

/** A tiny pet walking back and forth along the top of a Pro post (Feed / walls). Pure CSS, only while on screen. */
export function PetWalk({ kind, on }: { kind: string; on: boolean }) {
  const pet = petById(kind);
  if (!pet) return null;
  const s = 22, a = pet.anims.walk, sit = pet.anims.sit;
  const sheet: React.CSSProperties = { width: s, height: s, imageRendering: "pixelated", backgroundImage: `url(${pet.sheet})`,
    backgroundRepeat: "no-repeat", backgroundSize: `${pet.cols * s}px auto` };
  return (
    <span aria-hidden style={{ position: "absolute", left: 12, right: 12, top: -s + 3, height: s, pointerEvents: "none", zIndex: 3 }}>
      {on ? (
        <span style={{ position: "absolute", left: 0, top: 0, width: `calc(100% - ${s}px)`, height: s, animation: "petw-move 16s ease-in-out infinite" }}>
          <span style={{ display: "block", ...sheet, backgroundPosition: `0 ${-a.row * s}px`,
            animation: `petw-frames .7s steps(${a.frames}) infinite, petw-face 16s steps(1) infinite`, ["--petw-x" as string]: `${-a.frames * s}px` }} />
        </span>
      ) : <span style={{ position: "absolute", right: 0, top: 0, ...sheet, backgroundPosition: `0 ${-sit.row * s}px` }} />}
      <style>{`@keyframes petw-move{0%,6%{transform:translateX(0)}44%,56%{transform:translateX(100%)}94%,100%{transform:translateX(0)}}
@keyframes petw-frames{to{background-position-x:var(--petw-x)}}
@keyframes petw-face{0%{transform:scaleX(-1)}50%{transform:scaleX(1)}}`}</style>
    </span>
  );
}
