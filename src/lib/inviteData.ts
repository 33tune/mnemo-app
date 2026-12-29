/** Lo que devuelve la base de un link de visita (`invite_page`). Sin React: lo usan la página y el registro. */
import { cleanInvite, type InviteLook } from "./invite";

export interface InvitePage { id: string; handle: string; premium: boolean; look: InviteLook }
export function invitePageOf(raw: unknown): InvitePage | null {
  const r = raw as { id?: unknown; handle?: unknown; premium?: unknown; look?: unknown } | null;
  return r && typeof r.id === "string" && typeof r.handle === "string" ? { id: r.id, handle: r.handle, premium: r.premium === true, look: cleanInvite(r.look, r.premium === true) } : null;
}
