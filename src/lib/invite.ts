/**
 * Link de visita (2026-12-28): «@luna te invitó a su myLand». myland.lol/visita/luna; el código es el @.
 * Aquí, lo que se puede personalizar y cómo se lee un código escrito a mano. Sin React ni base.
 */
export interface InviteLook { msg: string; bg: string; sticker: string | null }
export const INVITE_MSG_MAX = 80;
export const inviteUrl = (handle: string) => `myland.lol/visita/${handle.replace(/^@/, "")}`;

/** `room` = el fondo de su sala. `premium` = solo con Premium o Pro. */
export const INVITE_BGS: readonly { id: string; name: string; css: string; premium?: boolean }[] = [
  { id: "room", name: "Mi sala", css: "" },
  { id: "night", name: "Noche", css: "linear-gradient(160deg,#1b1030,#0a0a12)" },
  { id: "red", name: "Rojo", css: "linear-gradient(160deg,#5a0f1c,#170509)" },
  { id: "forest", name: "Bosque", css: "linear-gradient(160deg,#12372a,#06110d)" },
  { id: "stars", name: "Estrellas", css: "url(/temas/bg_noche.webp)", premium: true },
  { id: "velvet", name: "Terciopelo", css: "url(/temas/bg_velvet.webp)", premium: true },
  { id: "discs", name: "Discos", css: "url(/temas/bg_cd.webp)", premium: true },
  { id: "water", name: "Agua", css: "url(/temas/bg_agua.webp)", premium: true },
];
export const INVITE_STICKERS = ["fox-point", "fox-music", "fox-boba", "fox-peek", "fox-sleep", "fox-dizzy"] as const;
export const inviteBg = (id: string, room: string) => INVITE_BGS.find(b => b.id === id)?.css || room;

/** Lo guardado puede ser viejo o ajeno: solo pasa lo que existe. `premium` = false: un fondo Premium vuelve al de su sala. */
export function cleanInvite(raw: unknown, premium = true): InviteLook {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    msg: typeof r.msg === "string" ? r.msg.replace(/[<>\n\r\t]+/g, " ").trim().slice(0, INVITE_MSG_MAX) : "",
    bg: INVITE_BGS.some(b => b.id === r.bg && (premium || !b.premium)) ? (r.bg as string) : "room",
    sticker: (INVITE_STICKERS as readonly unknown[]).includes(r.sticker) ? (r.sticker as string) : r.sticker === null ? null : INVITE_STICKERS[0],
  };
}
/** Lo que alguien pega o escribe («@Luna», «luna», el link entero) → el @, o null. */
export function inviteCode(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^(www\.)?myland\.lol\/(visita\/)?/, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[a-z0-9._-]{3,30}$/.test(t) ? t : null;
}
