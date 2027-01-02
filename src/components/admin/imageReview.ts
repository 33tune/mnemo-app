/** Admin › Imágenes (2027-01-02): the pure part. What each picture is waiting for, in words, and what can be done with it. */
export type ImgRow = {
  id: string; kind: "room" | "post"; owner_id: string | null; handle: string | null; banned: boolean; ban_reason: string | null;
  verdict: string | null; action: string | null; scores: Record<string, number> | null; state: string;
  bucket: string | null; path: string; light: string; src: string | null; at: string; reviewed_at: string | null; strikes: number;
};
export type ImgView = "todo" | "bans" | "deleted" | "passed";
export type Decision = "ok" | "delete" | "review";

const WHY: Record<string, string> = { doubt: "Dudosa", nude: "Desnudo", gore: "Violencia explícita", extreme: "Contenido extremo", ok: "Pasó el filtro" };
const SCORE: Record<string, string> = { sexual: "sexual", "violence/graphic": "sangre / gore", violence: "violencia", "self-harm": "autolesión", "self-harm/intent": "autolesión", "self-harm/instructions": "autolesión" };

/** «Desnudo», and what it looked like to the moderator with how sure it was. */
export const whyOf = (r: ImgRow) => WHY[r.verdict ?? ""] ?? "Sin revisar todavía";
export function scoreOf(r: ImgRow): string {
  const best = new Map<string, number>();
  for (const [k, v] of Object.entries(r.scores ?? {})) { const l = SCORE[k]; if (l && v >= 0.2) best.set(l, Math.max(best.get(l) ?? 0, v)); }
  if (best.has("sangre / gore")) best.delete("violencia"); // the same thing, said twice
  return [...best].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([l, v]) => `${l} ${Math.round(v * 100)}%`).join(" · ");
}
/** What people see of it right now. */
export function stateOf(r: ImgRow): string {
  if (r.state === "held") return r.kind === "post" ? "El post no se publicó" : r.action === "ban" ? "Escondida · causó el baneo" : r.action === "delete_warn" ? "Escondida · con aviso a la persona" : "Escondida";
  if (r.state === "blur") return "Se ve borrosa";
  if (r.state === "deleted" || r.state === "to_delete") return r.bucket ? "Borrada" : "Borrada del todo";
  if (r.state === "to_restore") return "Volviendo a su lugar";
  if (r.state === "ok") return "Se ve normal";
  return "Esperando al moderador";
}
/** The green button: what it does depends on what the moderator had done. null = nothing to give back. */
export function okLabel(r: ImgRow): string | null {
  if (r.kind === "post") return r.state === "held" ? "Visto" : null;
  if (!r.bucket || r.state === "ok" || r.state === "to_restore" || r.state === "pending") return null;
  if (r.state === "blur") return "Está bien";
  return r.action === "ban" && r.banned && (r.ban_reason ?? "").startsWith("Moderación automática") ? "Devolver y desbanear" : "Devolver";
}
export const canDelete = (r: ImgRow) => r.kind === "room" && (r.state === "blur" || r.state === "held" || r.state === "ok" || r.state === "to_restore");
/** Deleted ones stay 30 days: the day it goes for good. */
export const goneDay = (r: ImgRow) => (r.bucket && r.reviewed_at && (r.state === "deleted" || r.state === "to_delete") ? new Date(new Date(r.reviewed_at).getTime() + 30 * 864e5) : null);
/** «Las demás están bien»: never a banned account's (it would lift the ban) and never a deleted one. */
export const bulkOk = (rows: ImgRow[]) => rows.filter(r => (r.state === "blur" || r.state === "held") && r.action !== "ban" && !r.banned);
/** The ones that got somebody banned first, then the newest. */
export const sortTodo = (rows: ImgRow[]) => [...rows].sort((a, b) => Number(b.action === "ban") - Number(a.action === "ban") || (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
