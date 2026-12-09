/**
 * MyLand OS (Etapa 4b) — Puentes: tocar un avatar, una card o un @ dentro de Social abre una VISTA PREVIA del perfil
 * (hoja en el celular, ventana en la compu) sin perder el lugar: Favorito, Ver su sala, Escribir en su muro y, si está
 * en una sala, «Entrar». Solo donde hay un anfitrión (<ProfilePeekHost/>, tu propia sala); en cualquier otro lado el
 * enlace sigue siendo un enlace. ⌘/Ctrl-clic, clic del medio o ⇧ abren el perfil como siempre.
 */
export const OPEN_PEEK = "ml-open-peek";

export interface PeekTarget {
  handle: string;
  /** Known already (Explorar, Feed): saves a read. */
  userId?: string;
  name?: string;
  /** The card's picture (Explorar's). */
  thumb?: string;
  photo?: string | null;
  favorite?: boolean;
}

let hosts = 0;
/** <ProfilePeekHost/> mounted: links inside Social open the preview. */
export function registerPeekHost(): () => void {
  hosts++;
  return () => { hosts = Math.max(0, hosts - 1); };
}
export const peekHostActive = () => hosts > 0;

export type ClickLike = { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean };
/** A plain left click (no modifier): the only one a bridge takes over. */
export function isPlainClick(e: ClickLike): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;
}

const HANDLE = /^[a-z0-9_-]{1,30}$/i;
/** Opens the preview instead of following the link when it can. Returns true when it did. */
export function peekClick(e: ClickLike & { preventDefault: () => void; stopPropagation?: () => void }, t: PeekTarget): boolean {
  if (!peekHostActive() || !isPlainClick(e) || !HANDLE.test(t.handle)) return false;
  e.preventDefault();
  e.stopPropagation?.();
  openPeek(t);
  return true;
}

export function openPeek(t: PeekTarget): void {
  window.dispatchEvent(new CustomEvent<PeekTarget>(OPEN_PEEK, { detail: t }));
}

/** The links of the preview's buttons. */
export const peekRoomHref = (handle: string) => `/${handle}`;
export const peekWallHref = (handle: string) => `/${handle}?muro=1`;

/** «‹ Feed» (Social): the view a bridge came from, until you go back or pick a view yourself. */
export function bridgeBack<V extends string>(back: V | null, now: V): V | null {
  return back && back !== now ? back : null;
}

/** A favorite changed in the preview: Explorar and Descubrir update that card's heart. */
export const PEEK_FAV = "ml-peek-fav";
export function announceFavorite(userId: string, favorite: boolean): void {
  window.dispatchEvent(new CustomEvent<{ userId: string; favorite: boolean }>(PEEK_FAV, { detail: { userId, favorite } }));
}
