"use client";
/**
 * ?l=dock|mosaico|kawaii|grilla|fotoblog|aero · ?dark=1 · ?c=%23hex (color del tema)
 * ?s=home (Inicio con el widget) | shelf (la app) | kind (una categoría: ?tab=game…) | pick (¿qué sumar?) | add (buscador, &toast=1)
 *   | edit (Ordenar) | card (la ficha, &i=N) | solo (widget de la sala) | empty | visit
 */
import React, { useEffect, useState } from "react";
import PocketOS, { PocketSolo } from "@/components/pocket/PocketOS";
import { _devShelf } from "@/components/pocket/Shelf";
import { useWall } from "@/hooks/useWall";
import { _devSetMyPlan } from "@/lib/pro";
import type { Shelf, ShelfItem, ShelfKind } from "@/lib/shelf";
import type { ProfileCardData } from "@/types";

const OWNER = "4bb24f77-55e9-4527-bf54-5483f7269228"; // @nico (público)
const TM = (p: string) => `https://image.tmdb.org/t/p/w300/${p}.jpg`;
const ST = (a: number) => `https://cdn.cloudflare.steamstatic.com/steam/apps/${a}/library_600x900.jpg`;
const ITEMS: ShelfItem[] = [
  { k: "game", s: "rawg", id: "hollow-knight", t: "Hollow Knight", y: 2017, by: "PC · Switch", img: ST(367520) },
  { k: "game", s: "rawg", id: "outer-wilds", t: "Outer Wilds", y: 2019, by: "PC · PlayStation", img: ST(753640) },
  { k: "game", s: "rawg", id: "celeste", t: "Celeste", y: 2018, by: "PC · Switch", img: ST(504230) },
  { k: "game", s: "rawg", id: "hades", t: "Hades", y: 2020, by: "PC · Switch", img: ST(1145360) },
  { k: "game", s: "rawg", id: "stardew-valley", t: "Stardew Valley", y: 2016, by: "PC · Switch", img: ST(413150) },
  { k: "movie", s: "tmdb", id: "843", t: "Deseando amar", y: 2000, by: "Wong Kar-wai", img: TM("iYypPT4bhqXfq1b6EnmxvRt6b2Y") },
  { k: "movie", s: "tmdb", id: "78", t: "Blade Runner", y: 1982, by: "Ridley Scott", img: TM("63N9uy8nd9j7Eog2axPQ8lbr3Wj") },
  { k: "movie", s: "tmdb", id: "496243", t: "Parásitos", y: 2019, by: "Bong Joon-ho", img: TM("7IiTTgloJzvGI1TAYymCfbfl3vT") },
  { k: "movie", s: "tmdb", id: "157336", t: "Interstellar", y: 2014, by: "Christopher Nolan", img: TM("gEU2QniE6E77NI6lCU6MxlNBvIx") },
  { k: "show", s: "tvm", id: "17861", t: "Dark", y: 2017, by: "Netflix", img: "https://static.tvmaze.com/uploads/images/medium_portrait/504/1262352.jpg" },
  { k: "show", s: "tvm", id: "44933", t: "Severance", y: 2022, by: "Apple TV", img: "https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg" },
  { k: "show", s: "tvm", id: "156", t: "Twin Peaks", y: 1990, by: "Showtime", img: "https://static.tvmaze.com/uploads/images/medium_portrait/397/992910.jpg" },
  { k: "show", s: "tvm", id: "54198", t: "The Bear", y: 2022, by: "Hulu", img: "https://static.tvmaze.com/uploads/images/medium_portrait/629/1574642.jpg" },
  { k: "anime", s: "al", id: "154587", t: "Frieren", y: 2023, by: "MADHOUSE", img: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx154587-qQTzQnEJJ3oB.jpg" },
  { k: "anime", s: "al", id: "1", t: "Cowboy Bebop", y: 1998, by: "Sunrise", img: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx1-GCsPm7waJ4kS.png" },
  { k: "anime", s: "al", id: "30", t: "Neon Genesis Evangelion", y: 1995, by: "GAINAX", img: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx30-AI1zr74Dh4ye.jpg" },
  { k: "anime", s: "al", id: "199", t: "El viaje de Chihiro", y: 2001, by: "Studio Ghibli", img: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx199-sWefXJvXkDOb.jpg" },
  { k: "book", s: "ol", id: "/works/OL14860424W", t: "Rayuela", y: 1963, by: "Julio Cortázar", img: "https://covers.openlibrary.org/b/id/1047466-M.jpg" },
  { k: "book", s: "ol", id: "/works/OL110971W", t: "Ficciones", y: 1945, by: "Jorge Luis Borges", img: "https://covers.openlibrary.org/b/id/10832290-M.jpg" },
  { k: "book", s: "ol", id: "/works/OL893414W", t: "Dune", y: 1965, by: "Frank Herbert", img: "https://covers.openlibrary.org/b/id/11481354-M.jpg" },
  { k: "book", s: "ol", id: "/works/OL2625431W", t: "Kafka en la orilla", y: 2002, by: "Haruki Murakami", img: "https://covers.openlibrary.org/b/id/4982600-M.jpg" },
];
const SHELF: Shelf = { items: ITEMS };
const HITS: ShelfItem[] = [
  ITEMS[0],
  { k: "game", s: "rawg", id: "hollow-knight-silksong", t: "Hollow Knight: Silksong", y: 2025, by: "PC · Switch", img: ST(1030300) },
  { k: "game", s: "rawg", id: "hollow-knight-voidheart", t: "Hollow Knight: Voidheart Edition", y: 2018, by: "PlayStation · Xbox" },
];

export default function Vitrina() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  const [edits, setEdits] = useState<Partial<ProfileCardData>>({});
  useEffect(() => { setQ(new URLSearchParams(location.search)); _devSetMyPlan("pro", true); }, []);
  const w = useWall(OWNER, true, false);
  if (!q) return null;
  const l = q.get("l") ?? "dock", s = q.get("s") ?? "home";
  const os = l === "dock" ? undefined : { [l]: { ...(q.get("dark") ? { dark: q.get("dark") === "1" } : {}), ...(q.get("c") ? { c: q.get("c") } : {}) } };
  _devShelf(s === "kind" ? { tab: (q.get("tab") ?? "game") as ShelfKind } : s === "add" ? { add: "game", demo: { q: "hollow", hits: HITS }, toast: q.get("toast") ? "Agregado a Juegos" : undefined }
    : s === "pick" ? { pick: true } : s === "edit" ? { edit: true } : s === "card" ? { open: +(q.get("i") ?? 6) } : null);
  const card = {
    id: "c1", handle: "nico", name: "nico", photo: "", x: 0, y: 0, w: 360, h: 560,
    pocket: { l, ...(os ? { os } : {}), ord: ["wall", "shelf", "friends", "board", "mp3"] },
    shelf: s === "empty" ? undefined : SHELF,
    ...edits,
  } as unknown as ProfileCardData;
  if (s === "solo") return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(120% 90% at 30% 20%, #3b4a6b, #141821)", display: "grid", placeItems: "center" }}>
      <div style={{ width: 400, height: 460, borderRadius: 18, overflow: "hidden", boxShadow: "0 20px 50px rgba(0,0,0,.5)" }}>
        <PocketSolo app="shelf" card={card} ownerUserId={OWNER} ownerHandle="nico" ownerPremium />
      </div>
    </div>
  );
  const start = s === "home" ? undefined : "shelf";
  return (
    <div style={{ minHeight: "100vh", background: "#2a2a30", display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", width: 380, height: 600, borderRadius: 28, overflow: "hidden", background: "#151517" }}>
        <PocketOS card={card} ownerUserId={OWNER} ownerHandle="nico" own={s !== "visit"} ownerPremium ownerPlayer={false} w={w} count={0}
          wallInk="#F5F5F7" wallBg="#151517" wallAccent="#c6ff3a" backLight={false}
          resources={[]} onPatch={s === "visit" ? undefined : patch => setEdits(e => ({ ...e, ...patch }))} onFlip={() => {}} startApp={start} />
      </div>
    </div>
  );
}
