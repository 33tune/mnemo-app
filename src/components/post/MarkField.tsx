"use client";
/**
 * The box of a post that has marked words (2026-12-27): a textarea has one size and one color for everything, so the
 * post moves here the moment a word is made bigger or painted, and back when none is. The browser writes; what is marked
 * is ours (postMarks.ts): after each change the text is read, the marks follow their words, and it is only painted again
 * when what is on screen is not that.
 */
import React, { useCallback, useLayoutEffect, useRef } from "react";
import { markCss } from "@/components/wall/PostText";
import { bits, moveMarks, type PostMark } from "@/lib/postMarks";

const keyOf = (m: Partial<PostMark>) => `${m.b ?? ""}|${m.c ?? ""}|${m.h ?? ""}`;
/** What is written, and how it is dressed on screen. The browser keeps a line break of its own at the end. */
function read(el: HTMLElement): { text: string; worn: string } {
  let text = "";
  const worn: string[] = [];
  const go = (n: Node, k: string) => n.childNodes.forEach(c => {
    if (c.nodeType === 3) { const t = (c as Text).data; text += t; if (t) { if (worn[worn.length - 1]?.startsWith(`${k}#`)) worn[worn.length - 1] += t; else worn.push(`${k}#${t}`); } }
    else if (c.nodeName === "BR") text += "\n";
    else { if (/^(DIV|P)$/.test(c.nodeName) && text && !text.endsWith("\n")) text += "\n"; go(c, (c as HTMLElement).dataset?.k ?? k); }
  });
  go(el, "");
  return { text: text.endsWith("\n") ? text.slice(0, -1) : text, worn: worn.join("¦").replace(/\n+$/, "") };
}
const wornOf = (text: string, marks: PostMark[]) => bits(text, marks).map(b => `${b.m ? keyOf(b.m) : ""}#${b.t}`).join("¦").replace(/\n+$/, "");

// ── Where the caret is, the same way for the two boxes ──
export const fieldOf = (root: HTMLElement | null) => root?.querySelector<HTMLElement>(".pstw__ta:not(.pstw__title):not([aria-hidden])") ?? null;
export function readSel(el: HTMLElement | null): { s: number; e: number } | null {
  if (!el) return null;
  if (el instanceof HTMLTextAreaElement) return { s: el.selectionStart, e: el.selectionEnd };
  const g = window.getSelection(), r = g?.rangeCount ? g.getRangeAt(0) : null;
  if (!r || !el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
  const upTo = (n: Node, o: number) => { const x = document.createRange(); x.selectNodeContents(el); x.setEnd(n, o); return x.toString().length; };
  return { s: upTo(r.startContainer, r.startOffset), e: upTo(r.endContainer, r.endOffset) };
}
export function putSel(el: HTMLElement | null, s: number, e = s) {
  if (!el) return;
  el.focus({ preventScroll: true });
  if (el instanceof HTMLTextAreaElement) { el.setSelectionRange(s, e); return; }
  const find = (at: number): [Node, number] => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let left = at, last: Text | null = null;
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) { if (left <= n.data.length) return [n, left]; left -= n.data.length; last = n; }
    return last ? [last, last.data.length] : [el, 0];
  };
  const r = document.createRange(), g = window.getSelection();
  r.setStart(...find(s)); r.setEnd(...find(e));
  g?.removeAllRanges(); g?.addRange(r);
}

let plain: "plaintext-only" | "true" | undefined;
const mode = () => {
  if (!plain) { const d = document.createElement("div"); try { d.contentEditable = "plaintext-only"; } catch { /* no lo conoce */ } plain = d.contentEditable === "plaintext-only" ? "plaintext-only" : "true"; }
  return plain;
};

export function MarkField({ text, marks, onWords, className, style, placeholder, unseen, onKeyDown, fieldRef }: {
  text: string; marks: PostMark[]; onWords: (text: string, marks: PostMark[]) => void;
  className: string; style: React.CSSProperties; placeholder: string;
  /** The words are drawn behind (a text effect): here only their size. */
  unseen?: boolean;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  fieldRef: React.RefObject<HTMLElement | null>;
}) {
  const el = useRef<HTMLDivElement | null>(null), composing = useRef(false);
  const set = useCallback((n: HTMLDivElement | null) => { el.current = n; fieldRef.current = n; }, [fieldRef]);
  const see = unseen ? "u" : "";
  const paint = () => {
    const box = el.current;
    if (!box || composing.current) return;
    if (box.dataset.see === see && read(box).worn === wornOf(text, marks) && read(box).text === text) return;
    const here = document.activeElement === box ? readSel(box) : null;
    box.replaceChildren(...bits(text, marks).map(b => {
      const t = document.createTextNode(b.t);
      if (!b.m) return t;
      const s = document.createElement("span");
      s.dataset.k = keyOf(b.m);
      for (const [k, v] of Object.entries(markCss(b.m, unseen))) if (k.startsWith("--")) s.style.setProperty(k, String(v)); else (s.style as unknown as Record<string, string>)[k] = String(v);
      s.append(t);
      return s;
    }), ...(text.endsWith("\n") ? [document.createTextNode("\n")] : []));
    box.dataset.see = see;
    if (here) putSel(box, Math.min(here.s, text.length), Math.min(here.e, text.length));
  };
  useLayoutEffect(paint);
  const said = () => {
    const box = el.current;
    if (!box) return;
    const now = read(box).text;
    onWords(now, moveMarks(marks, text, now, readSel(box)?.e ?? now.length));
  };
  return (
    <div ref={set} role="textbox" aria-multiline="true" aria-label={placeholder} data-placeholder={text ? undefined : placeholder} className={`${className} pstw__ta--rich`} style={style}
      contentEditable={mode()} suppressContentEditableWarning spellCheck data-gramm="false"
      onInput={said} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; said(); paint(); }}
      onKeyDown={e => {
        onKeyDown?.(e);
        if (!e.defaultPrevented && mode() === "true" && e.key === "Enter") { e.preventDefault(); document.execCommand("insertLineBreak"); }
      }}
      onDrop={e => e.preventDefault()}
      onPaste={e => { if (mode() === "true") { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); } }} />
  );
}
