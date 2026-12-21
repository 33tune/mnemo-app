"use client";
/**
 * PROTOTIPO: la card REAL (ProfileCard, la misma del editor y del perfil) con datos de muestra, sin base: se usa en la
 * vitrina de /pro para probar los efectos. Fotos locales (/landing): no pide nada a Supabase.
 */
import React, { useMemo } from "react";
import ProfileCard from "@/components/canvas/ProfileCard";
import type { ProfileCardData } from "@/types";

export type DemoFx = "none" | "holo" | "glitter" | "aura";

const FX: Record<DemoFx, ProfileCardData["effects"]> = {
  none: {},
  holo: { holo: { enabled: true, style: "rainbow", intensity: 0.85, idle: true }, glare: { enabled: true, intensity: 0.6 } },
  glitter: { glitter: { enabled: true, color: "rainbow", amount: 0.8, scope: "card" }, strass: { enabled: true, color: "crystal" } },
  aura: { aura: { enabled: true, palette: "neon", intensity: 0.9, pulse: true }, dust: { enabled: true, amount: 0.6, layer: "front" } },
};

export const DEMO_W = 240;
export const DEMO_H = 336;

const noop = () => {};

export function DemoCard({ fx, scale = 1 }: { fx: DemoFx; scale?: number }) {
  const card = useMemo<ProfileCardData>(() => ({
    id: "demo-card", x: 0, y: 0, w: DEMO_W, h: DEMO_H, zIndex: 1, layer: 2, depth: 0.5, rotation: 0, format: "vertical",
    pfpAnchorX: 0.5, pfpAnchorY: 0.5, photo: "/landing/avatar-pink.webp", name: "luna", handle: "@luna", status: "dibujo y escucho vinilos",
    photoX: 50, photoY: 34, textX: 50, textY: 72, photoSize: "md",
    bgColor: "#2B1838", bgImage: "", borderRadius: 22, opacity: 1, isPublic: true,
    effects: FX[fx],
  } as ProfileCardData), [fx]);
  return (
    <div style={{ width: DEMO_W * scale, height: DEMO_H * scale, position: "relative" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: DEMO_W, height: DEMO_H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <ProfileCard key={fx} card={card} isSel={false} draggingId={null} parallaxTransform="none"
          onMouseDown={noop} onClick={noop} onResizeMD={noop} updateProfile={noop} canInteract={false} />
      </div>
    </div>
  );
}
