/** Rebote / ola / temblor (PostText): the parts of a post that move on their own. A computer, or a short text, moves each
 * letter; on a phone a long text moves by words, so a wall of animated posts stays light. */
export interface FxPiece { t: string; move: boolean }
export const MAX_PHONE_LETTERS = 40;
/** A word longer than this is cut, so it never overflows the bubble. */
const MAX_WORD = 10;

export function fxPieces(text: string, phone: boolean): FxPiece[] {
  const letters = Array.from(text);
  if (!phone || letters.length <= MAX_PHONE_LETTERS) return letters.map(t => ({ t, move: t !== "\n" }));
  const out: FxPiece[] = [];
  for (const part of text.split(/(\n|[^\S\n]+)/)) {
    if (!part) continue;
    if (!part.trim()) { out.push({ t: part, move: false }); continue; }
    const w = Array.from(part);
    for (let i = 0; i < w.length; i += MAX_WORD) out.push({ t: w.slice(i, i + MAX_WORD).join(""), move: true });
  }
  return out;
}
