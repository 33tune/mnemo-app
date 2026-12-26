"use client";
/**
 * El color de la caja y del texto, a un toque, donde se escribe (2026-12-26). Same palette for everybody (FREE_BGS /
 * FREE_COLORS); Premium and the older accounts also get any color. A box color never leaves letters that can't be read.
 */
import React from "react";
import { DEFAULT_POST_STYLE, FREE_BGS, FREE_COLORS, contrast, withBoxColor, type PostStyle } from "@/lib/wall";

export function PieceColors({ style, any, onPick }: { style: PostStyle; any: boolean; onPick: (s: PostStyle) => void }) {
  const bg = (style.bg ?? DEFAULT_POST_STYLE.bg).toLowerCase(), color = (style.color ?? DEFAULT_POST_STYLE.color).toLowerCase();
  return (
    <div className="pstc">
      <Row label="Caja" name="Color de la caja" list={FREE_BGS} value={bg} any={any} onPick={c => onPick(withBoxColor(style, c))} />
      <Row label="Texto" name="Color del texto" list={FREE_COLORS.filter(c => contrast(c, bg) >= 3)} value={color} any={any} onPick={c => onPick({ ...style, color: c })} />
    </div>
  );
}

function Row({ label, name, list, value, any, onPick }: { label: string; name: string; list: readonly string[]; value: string; any: boolean; onPick: (c: string) => void }) {
  return (
    <div className="pstc__row" role="radiogroup" aria-label={name}>
      <span className="pstc__l" aria-hidden>{label}</span>
      {list.map(c => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} className="pstc__sw" style={{ background: c }} onClick={() => onPick(c)} />)}
      {any && (
        <label className="pstc__sw pstc__sw--any" title="Otro color" data-on={!list.includes(value) || undefined}>
          <input type="color" value={value} aria-label={`${name}: otro`} onChange={e => onPick(e.target.value)} />
        </label>
      )}
    </div>
  );
}
