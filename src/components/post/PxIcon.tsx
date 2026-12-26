/** The pieces' icons (2026-12-26): drawn on an 8 × 8 board, flat and square like the grid. */
import React from "react";

const D = {
  heart: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
  heartO: [".XX.XX.", "X..X..X", "X.....X", ".X...X.", "..X.X..", "...X..."],
  msg: ["XXXXXXXX", "X......X", "X......X", "X......X", "XXX.XXXX", "..XX....", "..X....."],
  rep: [".X......", "XXXXXXX.", ".X....X.", "......X.", ".X......", ".X....X.", ".XXXXXXX", "......X."],
  dots: ["........", "........", "X..X..X.", "........", "........"],
} as const;
export type PxName = keyof typeof D;

const paths = new Map<PxName, string>();
const pathOf = (n: PxName): string => {
  let d = paths.get(n);
  if (d === undefined) {
    d = "";
    D[n].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== "X") continue;
        let e = x;
        while (row[e] === "X") e++;
        d += `M${x} ${y}h${e - x}v1h${x - e}z`;
        x = e;
      }
    });
    paths.set(n, d);
  }
  return d;
};

/** `s` = the size of one square, in px. */
export function PxIcon({ n, s = 2, color = "currentColor" }: { n: PxName; s?: number; color?: string }) {
  const w = D[n][0].length, h = D[n].length;
  return <svg aria-hidden width={w * s} height={h * s} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" style={{ display: "block", flex: "none" }}><path d={pathOf(n)} fill={color} /></svg>;
}
