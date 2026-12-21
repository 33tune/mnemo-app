"use client";
/**
 * Posts con fragmento (2026-11-28, aprobado por el usuario con la maqueta).
 * Nothing is uploaded: a post names a resource that already exists — a sticker
 * of my card, a public image of my room, or something I reposted.
 *   - AttachPicker: the sheet with the three tabs (Mi card · Mi sala · Reposteados);
 *   - AttachView: the fragment shown big inside a post (transparent background,
 *     no frame — decided by the user), tap = the resource viewer.
 * MyBoard (2026-12-17): a 4th tab, «Boards» — my boards and the ones I subscribed to (2026-12-21: inside it, «Mis Boards» /
 * «Suscriptos», as the MyBoard albums; the first three tabs came back by the user's call). Same rule: only a reference
 * (key 'bd:<board>-<image>', the image's own URL), never a copy; post_wall_v2 / attach_ok check it
 * (supabase/migrations/20261217120000_board_attach.sql). Loaded only when the tab is opened: my row + one query for
 * the boards I follow.
 */
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { resourcesOf } from "@/lib/resources";
import { animThumbUrl } from "@/lib/thumbImages";
import type { PostAttach } from "@/lib/wall";
import type { CanvasImage, CardSticker } from "@/types";
import { boardPic, loadBoardsOf, loadMyBoardCached, type Board } from "@/lib/myBoard";
import { wallAuthors } from "@/lib/wallAuthors";

export interface AttachChoice { ownerId: string; key: string; src: string; kind: "sticker" | "image"; ownerHandle?: string }
type Tab = "card" | "room" | "reposts" | "boards";
/** A board to pick from: its owner and whether it is mine. */
interface PickBoard { ownerId: string; ownerHandle?: string; mine: boolean; board: Board }
/** The key of a board's image in a post. */
export const boardKey = (boardId: string, imgId: string) => `bd:${boardId}-${imgId}`;
export const isBoardKey = (k: string) => k.startsWith("bd:");

async function loadPickBoards(viewer: string): Promise<PickBoard[]> {
  const mine = await loadMyBoardCached(viewer);
  if (!mine) return [];
  const subs = mine.subs.filter(x => x.u !== viewer);
  const [others, names] = await Promise.all([
    loadBoardsOf(subs.map(x => x.u)),
    subs.length ? wallAuthors(createClient(), subs.map(x => x.u)) : Promise.resolve(new Map()),
  ]);
  const out: PickBoard[] = mine.boards.filter(b => b.imgs.length).map(board => ({ ownerId: viewer, mine: true, board }));
  for (const x of subs) {
    const board = others.get(x.u)?.boards.find(b => b.id === x.b);
    if (board?.imgs.length) out.push({ ownerId: x.u, ownerHandle: names.get(x.u)?.handle, mine: false, board });
  }
  return out;
}

/** A picture of ours at about the size it is shown (keeps GIF / WebP animation). */
export const fragSrc = (src: string, px: number) => (/\/storage\/v1\/object\/public\//.test(src) ? animThumbUrl(src, px) : src);

async function loadMine(viewer: string): Promise<{ card: AttachChoice[]; room: AttachChoice[]; reposts: AttachChoice[] }> {
  const sb = createClient();
  const [{ data: row }, { data: rp }] = await Promise.all([
    sb.from("canvases").select("data").eq("user_id", viewer).eq("type", "space").maybeSingle(),
    sb.rpc("reposts_of", { p_user: viewer, p_before: null, p_limit: 60 }),
  ]);
  const d = (row?.data ?? {}) as { published?: Record<string, unknown> } & Record<string, unknown>;
  const st = (d.published ?? d) as { profiles?: { stickers?: CardSticker[] }[]; images?: CanvasImage[] };
  const all = resourcesOf(st.profiles?.[0]?.stickers, st.images);
  const mine = (r: (typeof all)[number]): AttachChoice => ({ ownerId: viewer, key: r.key, src: r.src, kind: r.kind });
  const reposts = ((rp ?? []) as { owner_id: string; rkey: string; src: string }[])
    .filter(r => r.owner_id !== viewer && /^(st|im):/.test(r.rkey))
    .map(r => ({ ownerId: r.owner_id, key: r.rkey, src: r.src, kind: r.rkey.startsWith("st:") ? "sticker" as const : "image" as const }));
  return { card: all.filter(r => r.kind === "sticker").map(mine), room: all.filter(r => r.kind === "image").map(mine), reposts };
}

export function AttachPicker({ viewer, onPick, onClose }: { viewer: string; onPick: (a: AttachChoice) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("card");
  const [data, setData] = useState<Awaited<ReturnType<typeof loadMine>> | null>(null);
  useEffect(() => { let on = true; loadMine(viewer).then(d => { if (on) setData(d); }).catch(() => on && setData({ card: [], room: [], reposts: [] })); return () => { on = false; }; }, [viewer]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  const [boards, setBoards] = useState<PickBoard[] | null>(null);
  const [inBoard, setInBoard] = useState<PickBoard | null>(null);
  const [bTab, setBTab] = useState<"mine" | "subs">("mine");
  useEffect(() => {
    if (tab !== "boards" || boards) return;
    let on = true;
    loadPickBoards(viewer).then(b => { if (on) setBoards(b); }, () => { if (on) setBoards([]); });
    return () => { on = false; };
  }, [tab, boards, viewer]);
  const boardImgs: AttachChoice[] | null = inBoard
    ? [...inBoard.board.imgs].reverse().map(m => ({ ownerId: inBoard.ownerId, ownerHandle: inBoard.ownerHandle, key: boardKey(inBoard.board.id, m.id), src: m.src, kind: "image" as const }))
    : null;
  const list = tab === "boards" ? boardImgs : data ? data[tab] : null;
  const empty = { card: "Todavía no tienes stickers en tu card.", room: "Todavía no tienes imágenes en tu sala.", reposts: "Todavía no reposteaste nada.", boards: "Este board no tiene imágenes." }[tab];
  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-mnemo-ui="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 2147483100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(10,12,16,.38)" }}
      onClick={onClose}>
      <section role="dialog" aria-label="Adjuntar un fragmento" className="gf-win" onClick={e => e.stopPropagation()}
        style={{ width: "min(560px, 100vw)", maxHeight: "min(78vh, 620px)", display: "flex", flexDirection: "column", borderRadius: "26px 26px 0 0", padding: "10px 14px calc(14px + env(safe-area-inset-bottom, 0px))", boxSizing: "border-box" }}>
        <div aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: "var(--gf-hair)", margin: "0 auto 10px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <h2 className="gf-title gf-title--sm" style={{ flex: 1, margin: 0 }}>Adjuntar un fragmento</h2>
          <button type="button" className="gf-btn gf-btn--round" aria-label="Cerrar" onClick={onClose}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div role="tablist" aria-label="De dónde" className="gf-seg" style={{ marginBottom: 12 }}>
          {([["card", "Mi card"], ["room", "Mi sala"], ["reposts", "Reposteados"], ["boards", "Boards"]] as [Tab, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setInBoard(null); }} style={{ flex: 1, height: 32, font: "600 13px var(--gf-font)" }}>{l}</button>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", minHeight: 180 }}>
          {tab === "boards" && !inBoard && (
            <>
              <div role="tablist" aria-label="De qué boards" className="gf-seg" style={{ marginBottom: 10 }}>
                {([["mine", "Mis Boards"], ["subs", "Suscriptos"]] as const).map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={bTab === k} onClick={() => setBTab(k)} style={{ flex: 1, height: 28, font: "600 12.5px var(--gf-font)" }}>{l}</button>
                ))}
              </div>
              <BoardList boards={boards && boards.filter(b => b.mine === (bTab === "mine"))}
                empty={bTab === "mine" ? "Todavía no tienes boards con imágenes." : "Todavía no sigues ningún board con imágenes."} onOpen={setInBoard} />
            </>
          )}
          {tab === "boards" && inBoard && (
            <button type="button" className="gf-btn" onClick={() => setInBoard(null)} style={{ marginBottom: 10, height: 30, padding: "0 12px", font: "600 12.5px var(--gf-font)" }}>
              ‹ <span data-no-i18n="">{inBoard.board.name}</span>{!inBoard.mine && inBoard.ownerHandle ? <span data-no-i18n=""> · @{inBoard.ownerHandle}</span> : null}
            </button>
          )}
          {!list && tab !== "boards" && <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>{[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="gf-skel" style={{ aspectRatio: "1", borderRadius: 12 }} />)}</div>}
          {list && !list.length && <p style={{ color: "var(--gf-ink2)", textAlign: "center", padding: "40px 12px", margin: 0 }}>{empty}</p>}
          {list && !!list.length && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {list.map(a => (
                <button key={`${a.ownerId}:${a.key}`} type="button" onClick={() => onPick(a)} aria-label={a.kind === "sticker" ? "Sticker" : "Imagen"}
                  className="gf-group" style={{ aspectRatio: "1", borderRadius: 12, border: "none", padding: a.kind === "sticker" ? 10 : 0, cursor: "pointer", overflow: "hidden", display: "grid", placeItems: "center" }}>
                  <img src={fragSrc(a.src, 240)} alt="" loading="lazy" draggable={false}
                    style={a.kind === "sticker" ? { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" } : { width: "100%", height: "100%", objectFit: "cover" }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <p style={{ color: "var(--gf-ink3)", fontSize: 12, textAlign: "center", margin: "10px 0 0" }}>{tab === "boards" ? "Tus boards y los que sigues · la imagen no se vuelve a subir" : "Solo lo que ya está en tu card o reposteaste"}</p>
      </section>
    </div>, document.body);
}

/** «Boards»: my boards and the ones I follow; tap one to see its images. */
function BoardList({ boards, empty, onOpen }: { boards: PickBoard[] | null; empty: string; onOpen: (b: PickBoard) => void }) {
  if (!boards) return <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>{[0, 1, 2, 3].map(i => <div key={i} className="gf-skel" style={{ aspectRatio: "4 / 3", borderRadius: 12 }} />)}</div>;
  if (!boards.length) return <p style={{ color: "var(--gf-ink2)", textAlign: "center", padding: "40px 12px", margin: 0 }}>{empty}</p>;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
      {boards.map(b => {
        const last = b.board.imgs[b.board.imgs.length - 1];
        return (
          <button key={`${b.ownerId}:${b.board.id}`} type="button" onClick={() => onOpen(b)} className="gf-group"
            style={{ position: "relative", aspectRatio: "4 / 3", borderRadius: 12, border: "none", padding: 0, cursor: "pointer", overflow: "hidden", textAlign: "left" }}>
            {last && <img src={boardPic(last.src, 240)} alt="" loading="lazy" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
            <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "18px 9px 7px", background: "linear-gradient(180deg,transparent,rgba(0,0,0,.7))", color: "#fff", display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
              <b style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} data-no-i18n="">{b.board.name}</b>
              <span style={{ fontSize: 11.5, opacity: 0.85 }} data-no-i18n="">{b.mine ? `${b.board.imgs.length}` : `@${b.ownerHandle ?? ""} · ${b.board.imgs.length}`}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The chosen fragment above the text box, with ✕. */
export function AttachChip({ a, onRemove, ink }: { a: AttachChoice; onRemove: () => void; ink: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 6, borderRadius: 12, background: "rgba(127,127,127,.12)" }}>
      <img src={fragSrc(a.src, 120)} alt="" style={{ width: 46, height: 46, borderRadius: 9, objectFit: a.kind === "sticker" ? "contain" : "cover", flex: "none" }} />
      <span style={{ flex: 1, minWidth: 0, color: ink, fontSize: 13, fontWeight: 650 }}>{a.kind === "sticker" ? "Sticker" : "Imagen"}{a.ownerHandle ? ` de @${a.ownerHandle}` : ""}</span>
      <button type="button" onClick={onRemove} aria-label="Sacar el fragmento" style={{ width: 28, height: 28, borderRadius: 14, border: "none", cursor: "pointer", background: "rgba(127,127,127,.18)", color: ink, display: "grid", placeItems: "center", flex: "none" }}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </div>
  );
}

/** The fragment inside a post: big, transparent background, no frame. */
export function AttachView({ a, authorId, onOpen: openRes, ink }: { a: PostAttach; authorId: string; onOpen?: () => void; ink: string }) {
  const sticker = a.kind === "sticker";
  const [big, setBig] = useState(false);
  if (a.gone) return <Gone ink={ink} />;
  const board = isBoardKey(a.key);
  const onOpen = board ? () => setBig(true) : openRes;
  const from = a.ownerId !== authorId && a.ownerHandle ? `de @${a.ownerHandle}` : null;
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={onOpen} disabled={!onOpen} aria-label={`Abrir ${sticker ? "sticker" : "imagen"}${from ? ` ${from}` : ""}`}
        style={{ display: "block", width: "100%", padding: 0, border: "none", background: "transparent", cursor: onOpen ? "pointer" : "default", textAlign: sticker ? "center" : "left" }}>
        <img src={fragSrc(a.src, sticker ? 520 : 720)} alt="" loading="lazy" draggable={false}
          style={sticker
            ? { display: "inline-block", maxWidth: "100%", maxHeight: 260, objectFit: "contain" }
            : { display: "block", width: "100%", maxHeight: 420, objectFit: "cover", borderRadius: 14 }} />
      </button>
      {from && <div data-no-i18n="" style={{ marginTop: 4, fontSize: 11.5, fontWeight: 650, color: ink, opacity: 0.6 }}>{from}{board ? " · MyBoard" : ""}</div>}
      {big && <BoardImageViewer a={a} onClose={() => setBig(false)} />}
    </div>
  );
}

/** A board's image, big (the a960 copy), with a link to its owner. */
function BoardImageViewer({ a, onClose }: { a: PostAttach; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-mnemo-ui="" role="dialog" aria-label="Imagen" onClick={onClose} onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 2147483100, background: "rgba(6,6,10,.86)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 16 }}>
      <img src={boardPic(a.src, 960)} alt="" draggable={false} onClick={e => e.stopPropagation()} style={{ maxWidth: "min(960px, 100%)", maxHeight: "78vh", objectFit: "contain", borderRadius: 14 }} />
      <div style={{ display: "flex", gap: 8 }} onClick={e => e.stopPropagation()}>
        {a.ownerHandle && <a href={`/${a.ownerHandle}`} className="gf-btn" data-no-i18n="" style={{ height: 36, padding: "0 14px", display: "inline-flex", alignItems: "center", textDecoration: "none", font: "650 13px var(--gf-font)" }}>@{a.ownerHandle}</a>}
        <button type="button" className="gf-btn" onClick={onClose} style={{ height: 36, padding: "0 14px", font: "650 13px var(--gf-font)" }}>Cerrar</button>
      </div>
    </div>, document.body);
}

/** A fragment whose owner deleted it (2026-11-28, pedido del usuario). */
export function Gone({ ink, height = 120, style }: { ink: string; height?: number; style?: React.CSSProperties }) {
  return (
    <div role="img" aria-label="Imagen borrada" style={{ marginTop: 8, height, borderRadius: 14, display: "grid", placeItems: "center", gap: 6,
      background: "rgba(127,127,127,.14)", color: ink, opacity: 0.7, font: "600 13px var(--gf-font, system-ui)", ...style }}>
      <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M3 15l5-5 4 4 3-3 6 6" /><path d="M4 4l16 16" /></svg>
        Imagen borrada
      </span>
    </div>
  );
}
