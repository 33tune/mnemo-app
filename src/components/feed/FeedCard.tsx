"use client";
/** A card between the posts: the very same preview as Explorar (feedCards.ts decides which). */
import React, { useEffect, useRef, useState } from "react";
import ExploreThumb, { type ExploreItem } from "@/components/explore/ExploreThumb";
import { createClient } from "@/lib/supabase/client";
import { CARD_W, cardSeen } from "@/lib/feedCards";
import { favTaste } from "@/lib/feedTaste";
import { PEEK_FAV } from "@/lib/profilePeek";
import { track } from "@/lib/track";
import { isVerifyError, requestVerify } from "@/lib/verify";

/** `spare` = another card, when this one's picture came out empty. */
export function FeedCard({ item: first, spare, viewer, demo }: { item: ExploreItem; spare: () => ExploreItem | undefined; viewer?: string | null; demo?: boolean }) {
  const [item, setItem] = useState<ExploreItem | undefined>(first);
  return item ? <One key={item.userId} item={item} viewer={viewer} demo={demo} onBlank={() => setItem(spare())} /> : null;
}
function One({ item, viewer, demo, onBlank }: { item: ExploreItem; viewer?: string | null; demo?: boolean; onBlank: () => void }) {
  const [fav, setFav] = useState(item.favorite);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Given or taken back from the profile's preview, too.
    const on = (e: Event) => { const d = (e as CustomEvent<{ userId: string; favorite: boolean }>).detail; if (d.userId === item.userId) { setFav(d.favorite); favTaste(d.userId, d.favorite); } };
    window.addEventListener(PEEK_FAV, on);
    return () => window.removeEventListener(PEEK_FAV, on);
  }, [item.userId]);
  useEffect(() => {
    if (!viewer || demo || !ref.current) return;
    const io = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { cardSeen(viewer, item.userId); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [viewer, demo, item.userId]);
  const toggle = async () => {
    const next = !fav;
    setFav(next);
    if (!viewer || demo) return;
    track(next ? "favorite_add" : "favorite_remove", { from: "feed_card" });
    const sb = createClient();
    const { error } = next
      ? await sb.from("favorites").insert({ user_id: viewer, target_user_id: item.userId })
      : await sb.from("favorites").delete().eq("user_id", viewer).eq("target_user_id", item.userId);
    if (!error || (next && error.code === "23505")) { favTaste(item.userId, next); return; }
    setFav(!next);
    if (next && isVerifyError(error)) requestVerify();
  };
  return <div ref={ref} className="pst-card" style={{ width: "100%", maxWidth: CARD_W, margin: "0 auto" }}><ExploreThumb item={{ ...item, favorite: fav }} canFavorite={!!viewer} onFavorite={() => void toggle()} onOpen={() => track("explore_card", { tab: "feed" })} onBlank={onBlank} /></div>;
}
