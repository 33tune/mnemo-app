"use client";
/**
 * Computer windows (Feed / Explorar / Pro) can be dragged by their header (2026-11-30). Only in memory: reloading puts
 * them back in their usual place. The header always stays reachable on screen.
 */
import { useRef, useState } from "react";

export function useDragWindow(enabled: boolean) {
  const [off, setOff] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLElement | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!enabled || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select, [role=tab], label")) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const baseL = r.left - off.x, baseT = r.top - off.y;
    const sx = e.clientX, sy = e.clientY, ox = off.x, oy = off.y;
    const move = (ev: PointerEvent) => {
      const x = Math.min(Math.max(ox + ev.clientX - sx, -baseL - r.width + 140), window.innerWidth - baseL - 140);
      const y = Math.min(Math.max(oy + ev.clientY - sy, -baseT), window.innerHeight - baseT - 64);
      setOff({ x, y });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    e.preventDefault();
  };
  return {
    ref,
    style: enabled && (off.x || off.y) ? { transform: `translate(${off.x}px, ${off.y}px)` } : undefined,
    headProps: enabled ? { onPointerDown, style: { cursor: "grab", touchAction: "none" as const } } : {},
  };
}
