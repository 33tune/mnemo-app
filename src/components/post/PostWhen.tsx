"use client";
/** How long ago it was published, next to the @ (2026-12-27): it counts by itself, and a post is only redrawn when its words change. */
import React, { useSyncExternalStore } from "react";
import { timeAgo } from "@/lib/comments";

// One clock for every post on the page; it stops when none is left.
const subs = new Set<() => void>();
let clock = 0;
const tick = (f: () => void) => {
  subs.add(f);
  clock ||= window.setInterval(() => subs.forEach(g => g()), 20_000);
  return () => { subs.delete(f); if (!subs.size) { window.clearInterval(clock); clock = 0; } };
};
export function useAgo(iso: string): string {
  const now = () => timeAgo(iso);
  return useSyncExternalStore(tick, now, now);
}
/** Just out: under ten minutes. */
const isFresh = (ago: string) => /^(recién|\d min)$/.test(ago);
/** The room it takes, in px (12.5 px letters, its dot and its gap). */
export const agoW = (iso: string) => 16 + timeAgo(iso).length * 7;

export function PostWhen({ iso }: { iso: string }) {
  const ago = useAgo(iso);
  return <span className="pst-when pst-ago" data-fresh={isFresh(ago) || undefined}><time dateTime={iso}>{ago}</time></span>;
}
