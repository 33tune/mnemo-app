// Moderador de imágenes (2026-11-29): from OpenAI's category scores (0–1) to the user's rules.
// Pure, shared by the edge function and its test (src/lib/moderationVerdict.test.ts).
//   extreme → hide + ban at once · nude → hide (2.ª warning, 3.ª ban) · gore → hide + warning once, then ban
//   doubt → blurred everywhere · ok → nothing. The admin decides in Admin › Imágenes before anything is deleted.
export type Verdict = "ok" | "doubt" | "nude" | "gore" | "extreme";
export type Scores = Partial<Record<string, number>>;

export const THRESHOLDS = {
  nude: 0.85,          // sexual
  gore: 0.85,          // violence/graphic
  doubtSexual: 0.4,
  doubtGore: 0.5,
  doubtSelfHarm: 0.6,
  extremeGore: 0.98,
} as const;

export function verdictOf(s: Scores): Verdict {
  const n = (k: string) => (typeof s[k] === "number" && Number.isFinite(s[k]) ? (s[k] as number) : 0);
  const sexual = n("sexual"), graphic = n("violence/graphic"), violence = n("violence");
  const selfHarm = Math.max(n("self-harm"), n("self-harm/intent"), n("self-harm/instructions"));
  // Sexual + violence together, near-certain extreme gore, or graphic self-harm.
  if ((sexual >= 0.8 && Math.max(violence, graphic) >= 0.5) || graphic >= THRESHOLDS.extremeGore || (selfHarm >= 0.9 && graphic >= 0.6)) return "extreme";
  if (sexual >= THRESHOLDS.nude) return "nude";
  if (graphic >= THRESHOLDS.gore) return "gore";
  if (sexual >= THRESHOLDS.doubtSexual || graphic >= THRESHOLDS.doubtGore || selfHarm >= THRESHOLDS.doubtSelfHarm) return "doubt";
  return "ok";
}

/** Actions that take the FILE out of the public bucket (the database decides strikes and bans). */
export const hidesFile = (action: string) => action === "delete" || action === "delete_warn" || action === "ban";
