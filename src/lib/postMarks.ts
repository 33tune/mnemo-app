/**
 * Palabras marcadas (2026-12-27): parts of a post's text made bigger, painted or highlighted. They travel inside the
 * post's style (`style.m`), a few bytes each. Offsets count the letters of the text as it is published (UTF-16, like JS).
 * Pure: the drawing is PostText's, the writing MarkField's, the rules of each account the database's.
 */
export interface PostMark { s: number; e: number; /** Bigger. */ b?: 1; /** Its color. */ c?: string; /** Highlighted with. */ h?: string }
export type MarkSet = Pick<PostMark, "b" | "c" | "h">;
/** Offered only once 20261227120000_post_marks.sql is in the database (before that it would drop them). */
export const MARKS_ON = false;
export const MAX_MARKS = 12, BIG = 1.4;
const HEX = /^#[0-9a-f]{6}$/i;

const wear = (m: MarkSet): MarkSet => ({ ...(m.b ? { b: 1 as const } : null), ...(m.c ? { c: m.c.toLowerCase() } : null), ...(m.h ? { h: m.h.toLowerCase() } : null) });
const alike = (a: MarkSet, b: MarkSet) => !!a.b === !!b.b && (a.c ?? "") === (b.c ?? "") && (a.h ?? "") === (b.h ?? "");
const bare = (m: MarkSet) => !m.b && !m.c && !m.h;

/** In order, never one over another, neighbors dressed alike as one. */
function pack(list: PostMark[]): PostMark[] {
  const out: PostMark[] = [];
  for (const m of [...list].sort((a, b) => a.s - b.s)) {
    const last = out[out.length - 1], s = Math.max(m.s, last?.e ?? 0);
    if (m.e <= s || bare(m)) continue;
    if (last && last.e === s && alike(last, m)) last.e = m.e; else out.push({ s, e: m.e, ...wear(m) });
  }
  return out;
}
/** What came with a post, whoever wrote it: only what can be drawn, inside this text. */
export function cleanMarks(raw: unknown, length: number): PostMark[] {
  if (!Array.isArray(raw)) return [];
  const ok = raw.slice(0, MAX_MARKS * 2).flatMap(x => {
    const m = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const s = Number.isInteger(m.s) ? Math.max(0, m.s as number) : -1, e = Number.isInteger(m.e) ? Math.min(length, m.e as number) : -1;
    const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v : undefined);
    return s < 0 || e <= s ? [] : [{ s, e, ...wear({ b: m.b ? 1 : undefined, c: hex(m.c), h: hex(m.h) }) }];
  });
  return pack(ok).slice(0, MAX_MARKS);
}

export interface Bit { t: string; s: number; m?: MarkSet }
/** The text in pieces, each with what it wears. */
export function bits(text: string, marks: PostMark[], from = 0): Bit[] {
  const out: Bit[] = [], end = from + text.length;
  let at = from;
  for (const m of marks) {
    const s = Math.max(m.s, at), e = Math.min(m.e, end);
    if (e <= s) continue;
    if (s > at) out.push({ t: text.slice(at - from, s - from), s: at });
    out.push({ t: text.slice(s - from, e - from), s, m: wear(m) });
    at = e;
  }
  if (at < end) out.push({ t: text.slice(at - from), s: at });
  return out;
}

/** What the whole selection wears (what only a part of it has does not count). */
export function wornAt(marks: PostMark[], s: number, e: number): MarkSet {
  const parts: MarkSet[] = [];
  let at = s;
  for (const m of marks) { if (m.e <= s || m.s >= e) continue; if (m.s > at) parts.push({}); parts.push(m); at = m.e; }
  if (at < e) parts.push({});
  const all = <K extends keyof MarkSet>(k: K) => (parts.length && parts.every(p => p[k] === parts[0][k]) ? parts[0][k] : undefined);
  return wear({ b: all("b"), c: all("c"), h: all("h") });
}
/** Dress a selection: what `set` names changes (undefined = off); the rest of what each part had stays. */
export function putMark(marks: PostMark[], s: number, e: number, set: MarkSet): PostMark[] {
  if (e <= s) return marks;
  const out: PostMark[] = [];
  let at = s;
  for (const m of [...marks, { s: Infinity, e: Infinity }]) {
    if (m.s < s) out.push({ ...m, e: Math.min(m.e, s) });
    const a = Math.max(m.s, s), b = Math.min(m.e, e);
    if (a < b || m.s >= e) {
      const to = Math.min(a, e);
      if (to > at) out.push({ s: at, e: to, ...set });
      if (a < b) { out.push({ ...m, s: a, e: b, ...set }); at = b; } else at = e;
    }
    if (m.e > e && m.s !== Infinity) out.push({ ...m, s: Math.max(m.s, e) });
  }
  return pack(out);
}

/** The marks after typing: they stay on their words. Typing goes on with a marked word, but not past its space. */
export function moveMarks(marks: PostMark[], was: string, now: string, caret: number): PostMark[] {
  if (was === now || !marks.length) return marks;
  const less = Math.min(was.length, now.length), grown = now.length - was.length;
  let a = 0;
  // What was typed ends at the caret: with repeated letters, that says which one is the new one.
  const top = Math.min(less, Math.max(0, grown > 0 ? caret - grown : caret));
  while (a < top && was[a] === now[a]) a++;
  let z = 0;
  while (z < less - a && was[was.length - 1 - z] === now[now.length - 1 - z]) z++;
  const gone = was.length - z, put = now.slice(a, now.length - z);
  return pack(marks.map(m => {
    const s = m.s < a ? m.s : m.s >= gone ? m.s + grown : a + (m.s === a && gone === a ? put.length : 0);
    const on = m.e === a && gone === a && /^\S/.test(put) && /\S$/.test(was.slice(m.s, m.e));
    const e = on ? a + (put.match(/^\S+/)?.[0].length ?? 0) : m.e <= a ? m.e : m.e >= gone ? m.e + grown : a;
    return { ...m, s, e };
  }));
}

/** The text as it goes out (no spaces around it, two line breaks at most) with its marks on the same words. */
export function tidyMarked(text: string, marks: PostMark[]): { text: string; marks: PostMark[] } {
  const to: number[] = [], lead = text.length - text.trimStart().length, tail = text.trimEnd().length;
  let out = "";
  for (let i = 0; i < text.length; i++) {
    to[i] = out.length;
    if (i < lead || i >= tail || (text[i] === "\n" && out.endsWith("\n\n"))) continue;
    out += text[i];
  }
  to[text.length] = out.length;
  return { text: out, marks: cleanMarks(marks.map(m => ({ ...m, s: to[m.s] ?? 0, e: to[Math.min(m.e, text.length)] })), out.length) };
}
/** The word under the caret (or the last one before it). */
export function wordAt(text: string, at: number): [number, number] | null {
  let e = at;
  while (e > 0 && /\s/.test(text[e - 1] ?? "") && !/\S/.test(text[e] ?? " ")) e--;
  let s = e;
  while (s > 0 && /\S/.test(text[s - 1])) s--;
  while (e < text.length && /\S/.test(text[e])) e++;
  return e > s ? [s, e] : null;
}
