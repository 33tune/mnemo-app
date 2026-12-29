/**
 * El zorrito (mascota oficial de myLand, 2026-12-19) en las pantallas de venta. Sprites recortados de la hoja original
 * (fondo verde quitado, una pose por archivo) en public/mascot/fox-*.webp, ~12–17 kB cada uno, caché de 1 semana
 * (next.config.ts): si cambia una imagen, cambiarle el nombre.
 *  - peek: asomado (bienvenida, anuncios)       - alert: sorpresa (tocó algo bloqueado)
 *  - point: señala con estrella (Pro, el plan)  - music: de espaldas con nota (música)
 *  - boba: festeja con su bebida (compra lista) - sleep: dormido (cosas guardadas, pagos apagados)
 *  - navidad: «peek» con gorro (Navidad 2026)
 *  - dizzy: mareado (el pago no se pudo abrir)
 * Cada archivo termina justo en su base (2026-12-19, v4): el borde de abajo del dibujo se apoya sobre una línea de la
 * interfaz (el borde de una tarjeta, la línea de una sección). «peek» termina a la mitad de su repisa: esa repisa se
 * funde con el borde de tinta de la tarjeta y las patitas quedan colgando del borde.
 * Decorativo: alt vacío. Una sola animación suave de entrada (sin bucles), apagada con prefers-reduced-motion.
 */
import React from "react";

export type FoxPose = "peek" | "alert" | "point" | "music" | "boba" | "sleep" | "dizzy" | "navidad";

/** Tamaño real de cada archivo (para reservar el lugar y que no salte el diseño). */
export const FOX_SIZE: Record<FoxPose, [number, number]> = {
  peek: [354, 206], alert: [360, 306], point: [390, 312], music: [303, 299], boba: [330, 292], sleep: [369, 272], dizzy: [348, 292], navidad: [354, 246],
};

export const foxSrc = (pose: FoxPose) => `/mascot/fox-${pose}.webp`;

export function Fox({ pose, width, className, eager }: { pose: FoxPose; width: number; className?: string; eager?: boolean }) {
  const [w, h] = FOX_SIZE[pose];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={foxSrc(pose)} alt="" aria-hidden width={width} height={Math.round((width * h) / w)} draggable={false}
      className={`ml-fox ml-fox--${pose}${className ? ` ${className}` : ""}`} loading={eager ? "eager" : "lazy"} decoding="async" />
  );
}

/** Íconos propios de cada beneficio (sin emojis). */
export function PerkIcon({ k, size = 20 }: { k: string; size?: number }) {
  const s = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (k) {
    case "badge": return <svg {...s}><path d="M12 2.8l2.3 1.7 2.8-.1.9 2.7 2.3 1.6-.9 2.7.9 2.7-2.3 1.6-.9 2.7-2.8-.1L12 21.2l-2.3-1.7-2.8.1-.9-2.7-2.3-1.6.9-2.7-.9-2.7 2.3-1.6.9-2.7 2.8.1z" /><path d="M8.6 12.2l2.3 2.3 4.6-4.8" /></svg>;
    case "fx": return <svg {...s}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /><circle cx="12" cy="12" r="2.4" /></svg>;
    case "deco": return <svg {...s}><path d="M14.5 3.5H6a2.5 2.5 0 0 0-2.5 2.5v12A2.5 2.5 0 0 0 6 20.5h12a2.5 2.5 0 0 0 2.5-2.5V9.5z" /><path d="M14.5 3.5v3.5a2.5 2.5 0 0 0 2.5 2.5h3.5" /><circle cx="9" cy="10" r="1.3" /><path d="M7 16.5c1.6-1.8 3.4-1.8 5 0" /></svg>;
    case "posts": return <svg {...s}><path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-8l-4.5 3.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z" /><path d="M8 9.2h3M9.5 9.2v3.8M13.5 13h2.5" /></svg>;
    case "theme": return <svg {...s}><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.9-.9 1.9-1.9 0-.6-.3-1-.6-1.4-.3-.4-.6-.8-.6-1.4 0-1 .8-1.8 1.8-1.8h2.2a3.8 3.8 0 0 0 3.8-3.8C20.5 6.6 16.7 3.5 12 3.5z" /><circle cx="7.8" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="7.7" r="1" /></svg>;
    case "room": return <svg {...s}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 15l4.5-4 4 3.5 3-2.5 5.5 4.5" /><circle cx="15.5" cy="8.8" r="1.4" /></svg>;
    case "music": return <svg {...s}><path d="M9 18V6.5l10-2.2V16" /><circle cx="6.7" cy="18" r="2.3" /><circle cx="16.7" cy="16" r="2.3" /></svg>;
    case "pets": return <svg {...s}><circle cx="7" cy="10" r="1.7" /><circle cx="10.3" cy="6.3" r="1.7" /><circle cx="13.7" cy="6.3" r="1.7" /><circle cx="17" cy="10" r="1.7" /><path d="M12 11.5c-2.6 0-4.8 3.2-4.8 5.3 0 1.4 1 2 2.2 2 1 0 1.6-.5 2.6-.5s1.6.5 2.6.5c1.2 0 2.2-.6 2.2-2 0-2.1-2.2-5.3-4.8-5.3z" /></svg>;
    case "reach": return <svg {...s}><path d="M4 19l5.5-5.5 3.5 3.5L20 10" /><path d="M14.5 10H20v5.5" /></svg>;
    case "postx": return <svg {...s}><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M7 9.5h10M7 13h6" /><path d="M16.5 15.5l.6 1.2 1.3.2-1 .9.3 1.3-1.2-.7-1.2.7.3-1.3-1-.9 1.3-.2z" fill="currentColor" stroke="none" /></svg>;
    case "notes": return <svg {...s}><path d="M5.5 4.5h13v9l-5 5.5h-8z" /><path d="M13.5 19v-5.5h5" /><path d="M8.5 8.5h7M8.5 11.5h4" /></svg>;
    case "studio": return <svg {...s}><rect x="3.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.8" /><path d="M17 13.5v7M13.5 17h7" /></svg>;
    case "views": return <svg {...s}><path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z" /><circle cx="12" cy="12" r="2.7" /></svg>;
    case "crown": return <svg {...s}><path d="M4 18.5h16M4.5 15.5L3.2 7l5 3.6L12 5l3.8 5.6 5-3.6-1.3 8.5z" /></svg>;
    case "lock": return <svg {...s}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>;
    case "shield": return <svg {...s}><path d="M12 3.5l7 2.8v5.2c0 4.3-3 7.7-7 9-4-1.3-7-4.7-7-9V6.3z" /><path d="M9 12l2.2 2.2L15.3 10" /></svg>;
    case "refund": return <svg {...s}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.5 4.5v3.8h3.8" /><path d="M12 8.5v3.8l2.5 1.5" /></svg>;
    case "cancel": return <svg {...s}><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 9.5h17M8 3v4M16 3v4M10 13.5l4 4M14 13.5l-4 4" /></svg>;
    case "check": return <svg {...s}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
    case "arrow": return <svg {...s}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
    default: return <svg {...s}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

/* ── Garabatos a mano (hoja de planes): pocos y con sentido ── */

/** Círculo hecho a mano alrededor de un precio. */
export function Scribble({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 90" preserveAspectRatio="none" aria-hidden>
      <path d="M118 8C70 2 16 14 9 42c-6 26 46 42 102 40 52-2 84-16 80-38C187 20 140 8 92 11 62 13 40 20 30 27"
        fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Flechita curva a mano (apunta abajo a la izquierda; se gira con CSS). */
export function HandArrow({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 48" aria-hidden>
      <path d="M58 6C44 6 26 12 18 36" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9 27l8 12 11-8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Destellito de cuatro puntas. */
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1.5c.9 5.4 3.6 8.4 10.5 10.5-6.9 2.1-9.6 5.1-10.5 10.5C11.1 17.1 8.4 14.1 1.5 12 8.4 9.9 11.1 6.9 12 1.5z"
        fill="currentColor" stroke="#1B1320" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** Casilla tildada a mano (lista de lo que incluye). */
export function HandCheck({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path d="M4.2 5.1c4.6-.7 10.4-.8 15.3-.2.6 4.7.5 9.7-.1 14.6-4.8.6-10 .5-15 .1-.6-4.8-.7-9.6-.2-14.5z" fill="#fff" stroke="#1B1320" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M7.5 12.4l3.2 3.4L17.6 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
