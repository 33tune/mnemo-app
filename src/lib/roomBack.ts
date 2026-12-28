/**
 * El fondo de la sala, detrás de los posts (2026-12-28): what somebody chose for their room, soft and darker, behind the Feed (each
 * one sees their own) and behind a wall in big (its owner's). PURE.
 */
import { avatarSrc } from "./thumbImages";

export interface RoomBg { image?: string; color?: string }

const HEX = /^#[0-9a-f]{6}$/i;
/** What an untouched room has: nothing to show. */
const PLAIN = new Set(["#0a0a0c", "#000000"]);

/** Only what can be shown; null = an untouched room, so the Feed stays black. */
export function roomBgOf(s: { wallpaper?: unknown; bgColor?: unknown } | null | undefined): RoomBg | null {
  const image = typeof s?.wallpaper === "string" && /^(https?:\/\/|\/(?!\/))/.test(s.wallpaper) ? s.wallpaper : undefined;
  const color = typeof s?.bgColor === "string" && HEX.test(s.bgColor) && !PLAIN.has(s.bgColor.toLowerCase()) ? s.bgColor : undefined;
  return image || color ? { ...(image ? { image } : null), ...(color ? { color } : null) } : null;
}
/** How dark it goes: with less, a white room would fight with the posts and hide the letters over it. */
export const SHADE = 0.56;
/** A color of the room, that dark. */
export const dimmed = (hex: string): string => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - SHADE))).join(", ")})`;
/** It is seen out of focus: a copy of a few KB is enough. */
export const roomPicture = (u: string): string => (/\/editor\/wallpapers\/[a-z]+\.jpg$/.test(u) ? u.replace(/\.jpg$/, "-thumb.webp") : avatarSrc(u));

/** What is behind the Feed (2026-12-28, pedido del usuario: three little buttons): black unless somebody chose another. In this browser. */
export const FEED_LOOKS = ["black", "light", "room"] as const;
export type FeedLook = (typeof FEED_LOOKS)[number];
const KEY = "ml_feed_look";
export const feedLookOf = (v: unknown): FeedLook => FEED_LOOKS.find(x => x === v) ?? "black";
export const readFeedLook = (): FeedLook => { try { return feedLookOf(localStorage.getItem(KEY)); } catch { return "black"; } };
export const saveFeedLook = (l: FeedLook): void => { try { localStorage.setItem(KEY, l); } catch { /* it still changes */ } };
