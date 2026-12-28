"use client";
/**
 * Posts con fragmento (2026-11-28, aprobado por el usuario con la maqueta).
 * Nothing is uploaded: a post names a resource that already exists — a sticker
 * of my card, a public image of my room, or something I reposted.
 *   - AttachPicker: the sheet with the three tabs (Mi card · Mi sala · Reposteados);
 *   - AttachView: the fragment shown big inside a post (transparent background,
 *     no frame — decided by the user), tap = the resource viewer.
 * MyBoard (2026-12-17): boards of images. 2026-12-21 (user's call): the picker IS MyBoard only — «Mis Boards» (the
 * automatic Reposts album first, then my boards) and «Suscriptos». Mi card / Mi sala are gone from the picker; reposts
 * keep posting their own resource key (st:/im:, of their owner), boards post bd:<board>-<image>. Same rule: only a reference
 * (key 'bd:<board>-<image>', the image's own URL), never a copy; post_wall_v2 / attach_ok check it
 * (supabase/migrations/20261217120000_board_attach.sql). Loaded only when the tab is opened: my row + one query for
 * the boards I follow.
 * Subir (2026-12-27): when writing a post, a picture can be uploaded right there. With Pro it goes to one of my boards and into the post;
 * everybody else's goes only into the post (postImages.ts: Cloudflare R2, checked before it can be used). «Mis cosas»: my stickers and my room's.
 */
import { bench } from "@/lib/devBench";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { animThumbUrl } from "@/lib/thumbImages";
import type { PostAttach } from "@/lib/wall";
import { MAX_BOARDS, MAX_IMAGES, POSTS_BOARD, addToBoard, boardForUpload, boardPic, isAuto, isReposts, loadBoardsOf, loadMyBoardCached, loadRepostsCached, loadSavedBoard, loadThingsCached, type Board } from "@/lib/myBoard";
import { REUSE_ON } from "@/lib/savedPics";
import { POST_IMAGES_ON, POST_TEST, PostImageError, isPostImageKey, postImageAt, refused, uploadPostImage, type Uploaded } from "@/lib/postImages";
import { uploadToStorage } from "@/lib/storage";
import { useMyPro } from "@/lib/pro";
import { wallAuthors } from "@/lib/wallAuthors";
import { myUserId } from "@/lib/boardPick";

export interface AttachChoice { ownerId: string; key: string; src: string; kind: "sticker" | "image"; ownerHandle?: string;
  /** Still going up: what it will be (rejects with a PostImageError). */
  coming?: Promise<Uploaded>;
  /** Up, and being checked: rejects if it cannot be used. */
  checked?: Promise<void> }
/** A board to pick from: its owner and whether it is mine. */
interface PickBoard { ownerId: string; ownerHandle?: string; mine: boolean; board: Board }
/** /dev/feed: goes up in `wait` ms and is checked in 4 s. */
const benchUpload = async (src: string): Promise<Uploaded> => {
  await new Promise(done => setTimeout(done, bench.wait));
  const checked = new Promise<void>((ok, no) => setTimeout(() => (bench.fail ? no(new PostImageError("rejected")) : ok()), 4000));
  checked.catch(() => undefined);
  return { key: "pi:bench", src, checked };
};
/** The key of a board's image in a post. */
export const boardKey = (boardId: string, imgId: string) => `bd:${boardId}-${imgId}`;
export const isBoardKey = (k: string) => k.startsWith("bd:");

async function loadPickBoards(viewer: string, empty: boolean, pics: boolean): Promise<PickBoard[]> {
  if (bench.offline) return [...(await loadSavedBoard(viewer).then(b => (b.imgs.length ? [{ ownerId: viewer, mine: true, board: b }] : []))), { ownerId: viewer, mine: true, board: { id: "bench", name: "De prueba", col: 0, pat: 0, font: 0, lay: "grid", at: 0, imgs: bench.pics.map((src, i) => ({ id: `p${i}`, src, at: i })) } }];
  const [mine, allReposts, things, saved] = await Promise.all([loadMyBoardCached(viewer), loadRepostsCached(viewer), loadThingsCached(viewer), pics ? loadSavedBoard(viewer) : null]);
  // A photo out of somebody's post only goes in another post.
  const reposts = pics ? allReposts : { ...allReposts, imgs: allReposts.imgs.filter(m => /^(st|im):/.test(m.ref?.k ?? "")) };
  const out: PickBoard[] = [...(saved ? [saved] : []), things, reposts].filter(b => b.imgs.length || isReposts(b.id)).map(board => ({ ownerId: viewer, mine: true, board }));
  if (!mine) return out;
  const subs = mine.subs.filter(x => x.u !== viewer);
  const [others, names] = await Promise.all([
    loadBoardsOf(subs.map(x => x.u)),
    subs.length ? wallAuthors(createClient(), subs.map(x => x.u)) : Promise.resolve(new Map()),
  ]);
  out.push(...mine.boards.filter(b => empty || b.imgs.length).map(board => ({ ownerId: viewer, mine: true, board })));
  for (const x of subs) {
    const board = others.get(x.u)?.boards.find(b => b.id === x.b);
    if (board?.imgs.length) out.push({ ownerId: x.u, ownerHandle: names.get(x.u)?.handle, mine: false, board });
  }
  return out;
}

/** A picture of ours at about the size it is shown (keeps GIF / WebP animation). */
export const fragSrc = (src: string, px: number) => (/\/storage\/v1\/object\/public\//.test(src) ? animThumbUrl(src, px) : postImageAt(src, px) ?? src);

export function AttachPicker({ viewer, onPick, onClose, title = "MyBoard", foot = "La imagen no se vuelve a subir", onLocked, forPost }: {
  viewer: string; onPick: (a: AttachChoice) => void; onClose: () => void; title?: string; foot?: string;
  /** Also the photos of other people's posts: they live as long as that post, so they go in a post and never in a card or a room. */
  forPost?: boolean;
  /** Writing a post: also offers to upload one to my boards; this is what happens when the account is not Pro. */
  onLocked?: () => void;
}) {
  const pro = useMyPro(), canUp = !!onLocked, isPro = !!pro?.tier;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  const [boards, setBoards] = useState<PickBoard[] | null>(null);
  const [inBoard, setInBoard] = useState<PickBoard | null>(null);
  const [tab, setTab] = useState<"mine" | "subs">("mine");
  useEffect(() => {
    let on = true;
    loadPickBoards(viewer, canUp, REUSE_ON && !!forPost).then(b => { if (on) setBoards(b); }, () => { if (on) setBoards([]); });
    return () => { on = false; };
  }, [viewer, canUp, forPost]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** What went wrong is that it needs Pro. */
  const [needsPro, setNeedsPro] = useState(false);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  // Where it goes: the open board, or the one I used last with room.
  const inMine = inBoard?.mine && !isAuto(inBoard.board.id) ? inBoard.board : null;
  const to = inMine ? (inMine.imgs.length < MAX_IMAGES ? inMine : false) : boardForUpload((boards ?? []).filter(b => b.mine && !isAuto(b.board.id)).map(b => b.board));
  /** Straight to the post, kept nowhere else: without Pro, and with Pro when every board is full. */
  const direct = POST_IMAGES_ON && !inBoard && (!isPro || POST_TEST || to === false);
  const upload = async (file: File | undefined) => {
    if (!file || busy) return;
    setErr(null); setNeedsPro(false); setBusy(true);
    try {
      if (direct) {
        const why = await refused(file);
        if (why) throw new PostImageError(why);
        if (!here.current) return;
        // Into the post right away: it goes up while the person writes, and publishing never waits for its check.
        const seen = URL.createObjectURL(file), coming = bench.offline ? benchUpload(seen) : uploadPostImage(file);
        coming.catch(() => undefined);
        onPick({ ownerId: viewer, key: "pi:", src: seen, kind: "image", coming });
        return;
      }
      const src = bench.offline ? URL.createObjectURL(file) : (await uploadToStorage(file)).publicUrl;
      const put = bench.offline ? { board: { id: "bench" }, img: { id: "subida" } } : await addToBoard(viewer, to ? to.id : null, src);
      if (!put) throw new Error("No se pudo guardar en tu board. Prueba de nuevo.");
      // Closed while it went up: it stays in the board, for the next time.
      if (here.current) onPick({ ownerId: viewer, key: boardKey(put.board.id, put.img.id), src, kind: "image" });
    } catch (e) {
      if (!here.current) return;
      setErr(e instanceof PostImageError || (e instanceof Error && e.constructor === Error) ? e.message : "No se pudo subir la imagen.");
      setNeedsPro(!isPro && e instanceof PostImageError && e.code === "animated");
    } finally { if (here.current) setBusy(false); }
  };
  const showUp = canUp && pro !== undefined && !!boards && tab === "mine" && (!inBoard || !!inMine);
  const up = showUp && (
    isPro && to === false && !direct
      ? <p className="frag-full">{inMine ? `Este board ya tiene ${MAX_IMAGES} imágenes. Sube a otro o borra alguna desde MyBoard.` : `Tus ${MAX_BOARDS} boards están llenos. Borra alguna imagen desde MyBoard para subir otra.`}</p>
      : isPro || direct ? (
        <label className="frag-up" data-busy={busy || undefined}>
          <UpIcon />
          <span><b>{busy ? "Subiendo…" : "Subir una imagen"}</b><small>{direct ? "De tu galería, directo al post" : to ? <>Se guarda en <span data-no-i18n="">{to.name}</span></> : `Se guarda en un board nuevo: ${POSTS_BOARD}`}</small></span>
          <input type="file" accept="image/*" disabled={busy} aria-label="Subir una imagen" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void upload(f); }} />
        </label>
      ) : (
        <button type="button" className="frag-up" onClick={onLocked}>
          <UpIcon />
          <span><b>Subir una imagen</b><small>Queda en tu board y va directo al post</small></span>
          <em>Pro</em>
        </button>
      ));
  // Reposts: the resource's own key (st:/im:, of its owner), as reposted fragments always were; a board: bd:<board>-<img>.
  const list: AttachChoice[] | null = inBoard
    ? [...inBoard.board.imgs].reverse().map(m => m.ref
      ? { ownerId: m.ref.o, key: m.ref.k, src: m.src, kind: m.ref.k.startsWith("st:") ? "sticker" as const : "image" as const, ...(m.ref.h ? { ownerHandle: m.ref.h } : {}) }
      : { ownerId: inBoard.ownerId, ownerHandle: inBoard.ownerHandle, key: boardKey(inBoard.board.id, m.id), src: m.src, kind: "image" as const })
    : null;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-mnemo-ui="" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 2147483100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(10,12,16,.38)" }}
      onClick={onClose}>
      <section role="dialog" aria-label={title} className="gf-win" onClick={e => e.stopPropagation()}
        style={{ width: "min(560px, 100vw)", maxHeight: "min(78vh, 620px)", display: "flex", flexDirection: "column", borderRadius: "26px 26px 0 0", padding: "10px 14px calc(14px + env(safe-area-inset-bottom, 0px))", boxSizing: "border-box" }}>
        <div aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: "var(--gf-hair)", margin: "0 auto 10px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <h2 className="gf-title gf-title--sm" style={{ flex: 1, margin: 0 }}>{title}</h2>
          <button type="button" className="gf-btn gf-btn--round" aria-label="Cerrar" onClick={onClose}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        {!inBoard && (
          <div role="tablist" aria-label="De qué boards" className="gf-seg" style={{ marginBottom: 12 }}>
            {([["mine", "Mis Boards"], ["subs", "Suscriptos"]] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={{ flex: 1, height: 32, font: "600 13px var(--gf-font)" }}>{l}</button>
            ))}
          </div>
        )}
        <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", minHeight: 180 }}>
          {!inBoard && up}
          {err && !inBoard && <p className="frag-err" role="alert">{err}{needsPro && onLocked && <> <button type="button" onClick={onLocked}>Ver Pro</button></>}</p>}
          {!inBoard && <BoardList boards={boards && boards.filter(b => b.mine === (tab === "mine"))}
            empty={tab === "mine" ? "Todavía no tienes boards con imágenes." : "Todavía no sigues ningún board con imágenes."} onOpen={setInBoard} />}
          {inBoard && (
            <button type="button" className="gf-btn" onClick={() => setInBoard(null)} style={{ marginBottom: 10, height: 30, padding: "0 12px", font: "600 12.5px var(--gf-font)" }}>
              ‹ <span data-no-i18n={isAuto(inBoard.board.id) ? undefined : ""}>{inBoard.board.name}</span>{!inBoard.mine && inBoard.ownerHandle ? <span data-no-i18n=""> · @{inBoard.ownerHandle}</span> : null}
            </button>
          )}
          {inBoard && up}
          {err && inBoard && <p className="frag-err" role="alert">{err}</p>}
          {list && !list.length && <p style={{ color: "var(--gf-ink2)", textAlign: "center", padding: "40px 12px", margin: 0 }}>{isReposts(inBoard!.board.id) ? "Todavía no hay reposts." : "Este board no tiene imágenes."}</p>}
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
        <p style={{ color: "var(--gf-ink3)", fontSize: 12, textAlign: "center", margin: "10px 0 0" }}>{foot}</p>
      </section>
    </div>, document.body);
}

/**
 * Stickers e imágenes desde MyBoard (2026-12-21): the same sheet, for the editor. It finds the signed-in user itself and
 * gives back the picture's URL (src/lib/boardPick.ts decides whether to use it as is or upload a copy).
 */
export function BoardPickSheet({ title, onPick, onClose }: { title: string; onPick: (src: string) => void; onClose: () => void }) {
  const [me, setMe] = useState<string | null | undefined>(undefined);
  useEffect(() => { let on = true; myUserId().then(id => { if (on) setMe(id); }); return () => { on = false; }; }, []);
  useEffect(() => { if (me === null) onClose(); }, [me, onClose]);
  if (!me) return null;
  return <AttachPicker viewer={me} title={title} onClose={onClose} onPick={a => onPick(a.src)}
    foot="Lo que es de otra persona se guarda como copia tuya" />;
}

const UpIcon = () => (
  <i aria-hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V5M7 9.500 12 4.500l5 5M5 19.500h14" /></svg></i>
);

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
              <b style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} data-no-i18n={isAuto(b.board.id) ? undefined : ""}>{b.board.name}</b>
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
  // Not a resource of a card: it opens big, nothing else.
  const board = isBoardKey(a.key), plain = board || isPostImageKey(a.key);
  const onOpen = plain ? () => setBig(true) : openRes;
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
export function BoardImageViewer({ a, onClose }: { a: PostAttach; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-mnemo-ui="" role="dialog" aria-label="Imagen" onClick={onClose} onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 2147483100, background: "rgba(6,6,10,.86)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 16 }}>
      <img src={isPostImageKey(a.key) ? a.src : boardPic(a.src, 960)} alt="" draggable={false} onClick={e => e.stopPropagation()} style={{ maxWidth: "min(960px, 100%)", maxHeight: "78vh", objectFit: "contain", borderRadius: 14 }} />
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
