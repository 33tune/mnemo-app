/** What somebody left half written in Publicar (closed by accident, or gone to see Pro): it is there when they come back. Only on this device. */
import { cleanMarks, type PostMark } from "@/lib/postMarks";

const KEY = "ml_post_draft", TTL = 3 * 24 * 3600e3;
export type PostDraft = { title: string; text: string; /** Marked words. */ marks?: PostMark[] };

export function parsePostDraft(raw: string | null, now = Date.now()): PostDraft | null {
  try {
    const d = JSON.parse(raw ?? "") as { title?: unknown; text?: unknown; marks?: unknown; at?: unknown };
    if (typeof d?.at !== "number" || now - d.at > TTL) return null;
    const s = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
    const text = s(d.text, 6000), marks = cleanMarks(d.marks, text.length), out: PostDraft = { title: s(d.title, 90), text, ...(marks.length ? { marks } : null) };
    return out.title.trim() || out.text.trim() ? out : null;
  } catch { return null; }
}
export function readPostDraft(): PostDraft | null { try { return parsePostDraft(localStorage.getItem(KEY)); } catch { return null; } }
export function clearPostDraft() { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } }
export function keepPostDraft(d: PostDraft) {
  if (!d.title.trim() && !d.text.trim()) { clearPostDraft(); return; }
  try { localStorage.setItem(KEY, JSON.stringify({ ...d, at: Date.now() })); } catch { /* sin almacenamiento */ }
}
