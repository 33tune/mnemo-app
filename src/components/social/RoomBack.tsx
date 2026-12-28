"use client";
/**
 * El fondo de la sala borroso (2026-12-28). It never scrolls: the posts pass over a picture that is already done. The blur and the dark
 * are drawn ONCE, in a tiny canvas the screen makes big: a CSS filter here was worked out again on every frame of the scroll (55 → 16 fps).
 */
import React, { useEffect, useRef, useState } from "react";
import { dimmed, roomPicture, SHADE, type RoomBg } from "@/lib/roomBack";

/** Its longest side: with so few pixels, making it big is already out of focus. */
const LONG = 72;

export function RoomBack({ room: { image, color } }: { room: RoomBg }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<string>();
  useEffect(() => {
    if (!image) return;
    let on = true;
    const load = (src: string, next?: string) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => { if (on && ref.current && paint(ref.current, im)) setReady(image); };
      // Its small copy is not there: the picture itself.
      im.onerror = () => { if (on && next && next !== src) load(next); };
      im.src = src;
    };
    load(roomPicture(image), image);
    return () => { on = false; };
  }, [image]);
  return (
    <div className="rback" aria-hidden style={color ? { background: dimmed(color) } : undefined}>
      {image && <canvas ref={ref} data-on={ready === image || undefined} />}
    </div>
  );
}

function paint(c: HTMLCanvasElement, im: HTMLImageElement): boolean {
  const W = im.naturalWidth || 16, H = im.naturalHeight || 10, k = LONG / Math.max(W, H);
  c.width = Math.max(8, Math.round(W * k)); c.height = Math.max(8, Math.round(H * k));
  const small = document.createElement("canvas"), a = small.getContext("2d"), b = c.getContext("2d");
  if (!a || !b) return false;
  small.width = c.width; small.height = c.height;
  a.drawImage(im, 0, 0, c.width, c.height);
  // Three rounds of «everything over itself, a bit to each side»: a soft blur that every browser can do.
  for (const r of [4, 2, 1]) {
    b.globalAlpha = 1; b.drawImage(small, 0, 0);
    let n = 1;
    for (let y = -r; y <= r; y += r) for (let x = -r; x <= r; x += r) { if (!x && !y) continue; b.globalAlpha = 1 / ++n; b.drawImage(small, x, y); }
    a.globalAlpha = 1; a.drawImage(c, 0, 0);
  }
  b.globalAlpha = SHADE; b.fillStyle = "#000"; b.fillRect(0, 0, c.width, c.height);
  return true;
}
