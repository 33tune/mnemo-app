"use client";
/**
 * «Así se vería tu card» (2026-12-21, motor de conversión): en los paywalls de efectos, una copia chiquita de LA card de
 * la persona (la que está en pantalla, [data-profile-card]) con un holo encima. No guarda ni cambia nada: es una copia
 * del DOM sin interacción. Si no hay card en pantalla (otra página, card sin dibujar) no muestra nada y el paywall
 * queda como siempre.
 */
import React, { useEffect, useRef, useState } from "react";

const CARD_SEL = "[data-profile-card]";

export function cardOnScreen(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>(CARD_SEL)).filter(el => !el.closest(".ml-sale") && el.offsetWidth > 40 && el.offsetHeight > 40);
  return all[0] ?? null;
}

export function CardPreview({ width, label }: { width: number; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const src = cardOnScreen();
    const box = host.current;
    if (!src || !box) return;
    const w = src.offsetWidth, h = src.offsetHeight;
    const clone = src.cloneNode(true) as HTMLElement;
    // Una copia muerta: sin ids repetidos, sin foco, sin clics, sin datos que otros componentes busquen.
    clone.removeAttribute("data-profile-card");
    clone.removeAttribute("data-card-id");
    clone.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
    clone.querySelectorAll("[data-profile-card],[data-card-id]").forEach(el => { el.removeAttribute("data-profile-card"); el.removeAttribute("data-card-id"); });
    clone.querySelectorAll("video,audio,iframe").forEach(el => el.remove());
    clone.setAttribute("inert", "");
    clone.setAttribute("aria-hidden", "true");
    const scale = width / w;
    Object.assign(clone.style, {
      position: "absolute", left: "0", top: "0", margin: "0", width: `${w}px`, height: `${h}px`,
      transform: `scale(${scale})`, transformOrigin: "0 0", pointerEvents: "none", animation: "none",
    });
    box.prepend(clone);
    setSize({ w: width, h: Math.round(h * scale) });
    return () => { clone.remove(); };
  }, [width]);
  return (
    <figure className="sh-prev" data-ready={size ? "" : undefined} style={size ? undefined : { display: "none" }} aria-label={label}>
      <div ref={host} className="sh-prev__card" style={size ? { width: size.w, height: size.h } : undefined}>
        <span className="sh-prev__holo" aria-hidden />
      </div>
      <figcaption className="sh-prev__cap">{label}</figcaption>
    </figure>
  );
}
