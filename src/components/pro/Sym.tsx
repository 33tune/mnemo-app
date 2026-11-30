/**
 * The decoration symbols drawn as our own SVG (2026-11-30): iPhone / Android draw ♥ ★ ☠… as color emoji even when asked
 * for text, so blinkies and boxes looked different on phones. Same data (the character), same look everywhere.
 */
import React from "react";

const P: Record<string, string> = {
  "♥": "M12 21 3.5 12.6A5 5 0 0 1 12 5.6a5 5 0 0 1 8.5 7z",
  "♡": "M12 21 3.5 12.6A5 5 0 0 1 12 5.6a5 5 0 0 1 8.5 7zM12 18.2l6.9-6.8A3 3 0 0 0 13.8 7L12 8.8 10.2 7a3 3 0 0 0-5.1 4.4z",
  "★": "M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z",
  "☆": "M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8zM12 7.3l-1.6 3.5-3.7.4 2.8 2.6-.8 3.7L12 15.6l3.3 1.9-.8-3.7 2.8-2.6-3.7-.4z",
  "☠": "M12 2.5c-4.4 0-8 3.2-8 7.4 0 2.4 1.2 4.4 3 5.7V19h2.3v-2h1.4v2h2.6v-2h1.4v2H17v-3.4c1.8-1.3 3-3.3 3-5.7 0-4.2-3.6-7.4-8-7.4zM8.6 13a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zm6.8 0a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zM12 13.4l1 2h-2z",
  "✝": "M10.3 2h3.4v5.3H19v3.4h-5.3V22h-3.4V10.7H5V7.3h5.3z",
  "✚": "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  "✦": "M12 1.5c.9 5.5 3.6 8.6 10.5 10.5-6.9 1.9-9.6 5-10.5 10.5C11.1 17 8.4 13.9 1.5 12 8.4 10.1 11.1 7 12 1.5z",
  "✧": "M12 1.5c.9 5.5 3.6 8.6 10.5 10.5-6.9 1.9-9.6 5-10.5 10.5C11.1 17 8.4 13.9 1.5 12 8.4 10.1 11.1 7 12 1.5zm0 6.6c-.8 2-2 3.2-3.9 3.9 1.9.7 3.1 1.9 3.9 3.9.8-2 2-3.2 3.9-3.9-1.9-.7-3.1-1.9-3.9-3.9z",
  "☾": "M15.5 2.5A9.5 9.5 0 1 0 21.5 17 7.5 7.5 0 0 1 15.5 2.5z",
  "✿": "M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM12 1.5a3.6 3.6 0 0 1 3.4 4.9 3.6 3.6 0 1 1 1.1 6.6 3.6 3.6 0 1 1-4.5 5 3.6 3.6 0 1 1-4.5-5 3.6 3.6 0 1 1 1.1-6.6A3.6 3.6 0 0 1 12 1.5z",
  "♛": "M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5zM5 19.5h14V22H5z",
  "♫": "M9 4l11-2.5v13.3a3 3 0 1 1-2-2.8V5.6L11 7.2v9.6a3 3 0 1 1-2-2.8z",
  "⚡": "M13.5 1.5 4 13.5h6.5L9 22.5l10.5-12.5H13z",
  "☁": "M7 19a5 5 0 0 1-.6-10A6.5 6.5 0 0 1 18.8 8.4 5.3 5.3 0 0 1 18 19z",
  "⛧": "M12 2.2 9.6 9.4H2.1l6.1 4.4-2.3 7.3L12 16.6l6.1 4.5-2.3-7.3 6.1-4.4h-7.5zm0 4.3 1.3 4h4.2l-3.4 2.4 1.3 4L12 14.4l-3.4 2.5 1.3-4-3.4-2.4h4.2z",
};

/** One symbol at the given size (px or em), in the current text color. Unknown characters fall back to text. */
export default function Sym({ s, size = "1em", color, style }: { s: string; size?: number | string; color?: string; style?: React.CSSProperties }) {
  const d = P[s];
  if (!d) return <span style={{ color, ...style }}>{s}</span>;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fillRule="evenodd"
      style={{ display: "inline-block", flex: "none", fill: color ?? "currentColor", verticalAlign: "-0.12em", ...style }}>
      <path d={d} />
    </svg>
  );
}
