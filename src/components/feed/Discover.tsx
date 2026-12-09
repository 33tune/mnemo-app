"use client";
/**
 * MyLand OS (Etapa 4a) — Descubrir: community cards at the top of the Feed. On a phone, a big strip that scrolls away
 * with the posts (not sticky); on a computer, a column beside the Feed with the cards and «Salas ahora».
 * Same cards as Explorar › Para ti; kept 10 min in this tab (lib/discover.ts) so Vercel is asked once.
 */
import React, { useCallback, useEffect, useState } from "react";
import ExploreThumb, { type ExploreItem } from "@/components/explore/ExploreThumb";
import HRow from "@/components/explore/HRow";
import { SalaCard } from "@/components/rooms/RoomBits";
import { useLiveRooms, useUiFlags } from "@/lib/chatRooms";
import { proList } from "@/lib/pro";
import { createClient } from "@/lib/supabase/client";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { useViewerId } from "@/lib/viewer";
import { track } from "@/lib/track";
import { PEEK_FAV } from "@/lib/profilePeek";
import { discoverUrl, patchDiscoverFavorite, readDiscover, writeDiscover } from "@/lib/discover";

function useDiscover(): { items: ExploreItem[] | null; setItems: React.Dispatch<React.SetStateAction<ExploreItem[] | null>> } {
  const [items, setItems] = useState<ExploreItem[] | null>(() => readDiscover<ExploreItem>()?.items ?? null);
  useEffect(() => {
    if (items) return;
    let alive = true;
    const seed = Math.random().toString(36).slice(2, 12);
    Promise.all([fetch(discoverUrl(seed)), proList().catch(() => new Map())])
      .then(async ([r, pros]) => {
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json() as { items?: ExploreItem[] };
        const list = (j.items ?? []).map(x => (pros.has(x.userId) ? { ...x, pro: pros.get(x.userId)!.tier } : x));
        if (list.length) writeDiscover({ at: Date.now(), seed, items: list });
        if (alive) setItems(list);
      })
      .catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { items, setItems };
}

export function Discover({ layout, onMore }: {
  /** strip: a row on top of the Feed (phone); column: beside the Feed (computer). */
  layout: "strip" | "column";
  /** «Ver todo»: Social › Explorar. */
  onMore?: () => void;
}) {
  const viewer = useViewerId();
  const { items, setItems } = useDiscover();
  const flags = useUiFlags();
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ userId: string; favorite: boolean }>).detail;
      setItems(list => (list ? patchDiscoverFavorite(list, d.userId, d.favorite) : list));
    };
    window.addEventListener(PEEK_FAV, on);
    return () => window.removeEventListener(PEEK_FAV, on);
  }, [setItems]);
  const rooms = useLiveRooms({ enabled: layout === "column" && !!flags?.salas });
  const favorite = useCallback(async (it: ExploreItem) => {
    if (!viewer) return;
    const next = !it.favorite;
    const apply = (v: boolean) => setItems(list => {
      if (!list) return list;
      const out = patchDiscoverFavorite(list, it.userId, v);
      const c = readDiscover<ExploreItem>();
      if (c) writeDiscover({ ...c, items: out });
      return out;
    });
    apply(next);
    track(next ? "favorite_add" : "favorite_remove", { from: "discover" });
    const sb = createClient();
    const { error } = next
      ? await sb.from("favorites").insert({ user_id: viewer, target_user_id: it.userId })
      : await sb.from("favorites").delete().eq("user_id", viewer).eq("target_user_id", it.userId);
    if (error && !(next && error.code === "23505")) {
      apply(!next);
      if (next && isVerifyError(error)) requestVerify();
    }
  }, [viewer, setItems]);

  if (items && items.length === 0 && layout === "strip") return null;
  const head = (
    <div className="ml-discover__head ml-discover__head--title">
      <h3>Descubrir</h3>
      {onMore && <button type="button" className="ml-discover__more" onClick={onMore}>Todo en Explorar ›</button>}
    </div>
  );
  const thumb = (it: ExploreItem, i: number) => (
    <ExploreThumb key={it.userId} item={it} canFavorite={!!viewer} onFavorite={favorite} onOpen={() => track("explore_card", { tab: "discover", pos: i })} />
  );

  if (layout === "strip") {
    return (
      <section className="ml-discover ml-discover--strip" aria-label="Descubrir">
        {head}
        <HRow gap={10} label="Descubrir">
          {items === null
            ? [0, 1, 2].map(i => <div key={i} className="ml-discover__cell"><div className="gf-skel" style={{ aspectRatio: "4 / 5", borderRadius: 14 }} /></div>)
            : items.map((it, i) => <div key={it.userId} className="ml-discover__cell">{thumb(it, i)}</div>)}
        </HRow>
      </section>
    );
  }
  const live = (rooms ?? []).filter(r => !r.private).sort((a, b) => b.seated - a.seated).slice(0, 2);
  return (
    <aside className="ml-discover ml-discover--column" aria-label="Descubrir">
      {head}
      <div className="ml-discover__grid">
        {items === null
          ? [0, 1, 2, 3].map(i => <div key={i} className="gf-skel" style={{ aspectRatio: "4 / 5", borderRadius: 14 }} />)
          : items.length === 0 ? <p className="ml-discover__empty">No se pudieron cargar las cards.</p>
          : items.slice(0, 8).map(thumb)}
      </div>
      {live.length > 0 && (
        <>
          <div className="ml-discover__head"><span>SALAS AHORA</span></div>
          <div style={{ display: "grid", gap: 10 }}>{live.map(r => <SalaCard key={r.id} room={r} compact />)}</div>
        </>
      )}
    </aside>
  );
}
