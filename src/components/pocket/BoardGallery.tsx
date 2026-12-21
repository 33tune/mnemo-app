"use client";
/**
 * MyBoard en la sala (2026-12-21): una galería, no la app entera. Dos pestañas («Mis Boards» = los de la dueña,
 * «Suscriptos» = los que ella sigue), una fila con los boards (tocar uno lo muestra) y sus fotos en grilla; una foto
 * abre el visor de siempre (Viewer de MyBoard). Se adapta al tamaño del widget (container queries en room-apps.css).
 *
 * Lecturas: la fila MyBoard de la dueña (compartida con el menú y el Inicio: loadMyBoardCached, 3 min); «Suscriptos»
 * solo al abrir esa pestaña (una consulta + los @ con caché); la fila de quien mira solo para el botón Suscribirme.
 * Fotos: copias s240 en la grilla (a400 la grande del collage) y a960 en el visor.
 */
import React, { useEffect, useMemo, useState } from "react";
import { MAX_SUBS, boardPic, cleanMyBoard, coverOf, loadBoardsOf, loadMyBoardCached, saveMyBoard, type Board, type BoardSub, type MyBoardData } from "@/lib/myBoard";
import { useViewerId } from "@/lib/viewer";
import { requestVerify, useVerified } from "@/lib/verify";
import { wallAuthors } from "@/lib/wallAuthors";
import { createClient } from "@/lib/supabase/client";
import { SubButton, Viewer } from "./MyBoard";
import { Icon } from "./pocketUi";

type Tab = "mine" | "subs";
interface Item { u: string; who?: string; b: Board }

function useRow(id: string | null | undefined) {
  const [d, setD] = useState<MyBoardData | null | undefined>(undefined);
  useEffect(() => {
    if (!id) { setD(id === null ? null : undefined); return; }
    let live = true;
    loadMyBoardCached(id).then(x => { if (live) setD(x); }, () => { if (live) setD(null); });
    return () => { live = false; };
  }, [id]);
  return [d, setD] as const;
}

export default function BoardGallery({ ownerUserId, ownerHandle, start }: { ownerUserId: string; ownerHandle: string; start?: string }) {
  const [owner] = useRow(ownerUserId);
  const viewer = useViewerId();
  const ver = useVerified();
  const [mine, setMine] = useRow(viewer && viewer !== ownerUserId ? viewer : null);
  const [tab, setTab] = useState<Tab>("mine");
  const [subs, setSubs] = useState<Item[] | null>(null);
  useEffect(() => {
    if (tab !== "subs" || subs || !owner) return;
    let live = true;
    const list = owner.subs.filter(s => s.u !== ownerUserId);
    const ids = [...new Set(list.map(s => s.u))];
    Promise.all([loadBoardsOf(ids), ids.length ? wallAuthors(createClient(), ids) : Promise.resolve(new Map())]).then(([map, names]) => {
      if (!live) return;
      setSubs(list.flatMap(s => { const b = map.get(s.u)?.boards.find(x => x.id === s.b); return b ? [{ u: s.u, who: names.get(s.u)?.handle, b }] : []; }));
    }, () => { if (live) setSubs([]); });
    return () => { live = false; };
  }, [tab, subs, owner, ownerUserId]);

  const own: Item[] = useMemo(() => (owner?.boards ?? []).map(b => ({ u: ownerUserId, b })), [owner, ownerUserId]);
  const items = tab === "mine" ? own : subs ?? [];
  const [pick, setPick] = useState<string | undefined>(start);
  useEffect(() => { setPick(start); }, [start]);
  const cur = items.find(x => `${x.u}-${x.b.id}` === pick || x.b.id === pick) ?? items.find(x => x.b.imgs.length) ?? items[0];
  const imgs = useMemo(() => (cur ? cur.b.imgs.slice().reverse() : []), [cur]);
  const [open, setOpen] = useState<number | null>(null);

  const subOn = (u: string, b: string) => !!mine?.subs.some(s => s.u === u && s.b === b);
  const toggleSub = (u: string, b: string) => {
    if (viewer === null) { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; return; }
    if (ver.verified === false) { requestVerify(); return; }
    if (!viewer || u === viewer || !mine) return;
    const on = subOn(u, b);
    if (!on && mine.subs.length >= MAX_SUBS) return;
    const next = cleanMyBoard({ ...mine, subs: on ? mine.subs.filter((s: BoardSub) => !(s.u === u && s.b === b)) : [...mine.subs, { u, b }] });
    setMine(next);
    saveMyBoard(viewer, next).then(ok => { if (!ok) setMine(mine); });
  };

  const loading = owner === undefined || (tab === "subs" && !subs);
  const collage = cur?.b.lay === "collage" && imgs.length >= 3;
  return (
    <div className="bg-app">
      <div className="bg-bar">
        <div role="tablist" aria-label="Boards" className="bg-tabs">
          <button type="button" role="tab" aria-selected={tab === "mine"} onClick={() => { setTab("mine"); setPick(undefined); setOpen(null); }}>Mis Boards</button>
          <button type="button" role="tab" aria-selected={tab === "subs"} onClick={() => { setTab("subs"); setPick(undefined); setOpen(null); }}>Suscriptos</button>
        </div>
        {cur && cur.u !== viewer && viewer !== ownerUserId && <SubButton on={subOn(cur.u, cur.b.id)} onClick={() => toggleSub(cur.u, cur.b.id)} />}
      </div>
      {!loading && items.length > 1 && (
        <div className="bg-strip" role="listbox" aria-label="Qué board">
          {items.map(x => {
            const c = coverOf(x.b)[0];
            const on = x === cur;
            return (
              <button key={`${x.u}-${x.b.id}`} type="button" role="option" aria-selected={on} className="bg-chip" onClick={() => { setPick(`${x.u}-${x.b.id}`); setOpen(null); }}>
                <span className="bg-chip__pic">{c ? <img src={boardPic(c.src, 240)} alt="" loading="lazy" draggable={false} /> : <Icon n="board" s={14} w={2.2} />}</span>
                <span className="bg-chip__t" data-no-i18n="">{x.b.name}</span>
              </button>
            );
          })}
        </div>
      )}
      {cur && (
        <div className="bg-meta" data-no-i18n="">
          <b>{cur.b.name}</b><span>{imgs.length}{cur.who ? ` · @${cur.who}` : ""}</span>
        </div>
      )}
      <div className="bg-scroll">
        {loading && <div className="bg-grid" aria-busy="true">{[0, 1, 2, 3, 4, 5].map(i => <i key={i} className="bg-skel" />)}</div>}
        {!loading && !items.length && (
          <p className="bg-empty">{tab === "mine" ? `@${ownerHandle} todavía no armó boards.` : `@${ownerHandle} todavía no sigue ningún board.`}</p>
        )}
        {!loading && cur && !imgs.length && <p className="bg-empty">Este board todavía no tiene imágenes.</p>}
        {!loading && !!imgs.length && (
          <div className={`bg-grid${collage ? " bg-grid--collage" : ""}`}>
            {imgs.map((m, i) => (
              <button key={m.id} type="button" className="bg-pic" onClick={() => setOpen(i)} aria-label={`Imagen ${i + 1} de ${imgs.length}`}>
                <img src={boardPic(m.src, collage && i === 0 ? 400 : 240)} alt="" loading="lazy" draggable={false} />
              </button>
            ))}
          </div>
        )}
      </div>
      {open !== null && cur && imgs[open] && (
        <Viewer list={imgs} i={open} name={cur.b.name} owner={false} others={[]} onGo={setOpen} onClose={() => setOpen(null)} onDelete={() => {}} onMove={() => {}} />
      )}
    </div>
  );
}
