"use client";
/** /dev/admin?img=1: Admin › Imágenes with invented rows and drawn pictures (nothing goes to the database). */
import AdminImages, { type ImagesApi } from "@/components/admin/AdminImages";
import type { ImgRow } from "@/components/admin/imageReview";

const svg = (i: number, big: boolean) => {
  const h = (i * 47) % 360, [w, t] = [[400, 400], [400, 560], [560, 340]][i % 3];
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${t}" width="${big ? w * 3 : w}"><rect width="100%" height="100%" fill="hsl(${h} 45% 30%)"/><circle cx="${w * 0.6}" cy="${t * 0.45}" r="120" fill="hsl(${h + 60} 60% 60%)"/><text x="24" y="60" font-size="40" fill="#fff" font-family="sans-serif">foto ${i}</text></svg>`);
};
const names = ["luna", "mili_rock", "vale.ok", "ro", "un_nombre_muy_largo1", "theo", "nube"];
const at = (min: number) => new Date(Date.now() - min * 6e4).toISOString();
const make = (i: number, o: Partial<ImgRow>): ImgRow => ({ id: `u${i % 7}/${i}.webp`, kind: "room", owner_id: `u${i % 7}`, handle: names[i % 7], banned: false, ban_reason: null, verdict: "doubt", action: "blur",
  scores: { sexual: 0.55 }, state: "blur", bucket: "moderation-hold", path: `${i}`, light: `${i}`, src: null, at: at(i * 23 + 4), reviewed_at: null, strikes: 0, ...o });
const ban = { banned: true, ban_reason: "Moderación automática: contenido extremo", verdict: "extreme", action: "ban", state: "held", scores: { "violence/graphic": 0.99, violence: 0.9 }, strikes: 2 };
let db: ImgRow[] = [
  ...Array.from({ length: 11 }, (_, i) => make(i, i === 5 ? ban : i % 4 === 1 ? { verdict: "nude", action: "delete", state: "held", scores: { sexual: 0.96 }, strikes: 1 } : i === 6 ? { id: "pi:6", kind: "post", action: "refused", state: "held" } : {})),
  ...Array.from({ length: 4 }, (_, i) => make(20 + i, { state: "deleted", verdict: "nude", action: "delete", scores: { sexual: 0.9 }, strikes: 1, ...(i < 2 ? { reviewed_at: at(600) } : { bucket: null }) })),
  ...Array.from({ length: 14 }, (_, i) => make(40 + i, { state: "ok", verdict: "ok", action: "none", scores: {} })),
];
const was = new Map<string, ImgRow>();
const api: ImagesApi = {
  sign: async p => Object.fromEntries(p.map(x => [x, svg(Number(x), true)])),
  rpc: (async (fn: string, a: Record<string, unknown> = {}) => {
    await new Promise(r => setTimeout(r, 120));
    const todo = db.filter(r => r.state === "blur" || r.state === "held");
    if (fn === "admin_images_counts") return { data: { todo: todo.length, bans: db.some(r => r.banned) ? 1 : 0, waiting: 0 }, error: null };
    if (fn === "admin_banned") return { data: db.some(r => r.banned) ? [{ user_id: "u5", handle: "theo", reason: ban.ban_reason, banned_at: at(130) }] : [], error: null };
    if (fn === "admin_images") {
      const v = a.p_view, l = v === "user" ? db.filter(r => r.owner_id === a.p_user) : v === "todo" ? todo : v === "bans" ? db.filter(r => r.banned && r.state !== "ok") : db.filter(r => r.state === (v === "deleted" ? "deleted" : "ok"));
      return { data: [...l].sort((x, y) => (x.at < y.at ? 1 : -1)), error: null };
    }
    if (fn === "admin_unban" || fn === "admin_ban") { db = db.map(r => (r.owner_id === a.p_user ? { ...r, banned: fn === "admin_ban", ban_reason: null } : r)); return { data: null, error: null }; }
    for (const id of a.p_ids as string[]) db = db.map(r => {
      if (r.id !== id) return r;
      if (a.p_decision === "review") return was.get(id) ?? r;
      was.set(id, r);
      return { ...r, state: a.p_decision === "ok" && r.kind === "room" ? "ok" : "deleted", banned: a.p_decision === "ok" ? false : r.banned, reviewed_at: at(0) };
    });
    return { data: { done: 1 }, error: null };
  }) as unknown as ImagesApi["rpc"],
};
export default function ImagesBench() {
  return <div style={{ position: "fixed", inset: 0, overflowY: "auto", background: "#0E0D11", color: "#F5F5F7", fontFamily: "system-ui", fontSize: 14 }}><div style={{ maxWidth: 1180, margin: "0 auto", padding: 16 }}><h1 style={{ margin: "0 0 14px", fontSize: 24 }}>Imágenes</h1><AdminImages api={api} /></div></div>;
}
