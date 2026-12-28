"use client";
/**
 * MyBoard (Pocket OS 2, 2026-12-17): boards of images inside the back. The design canvas's BoardApp on real data
 * (src/lib/myBoard.ts). Pro creates boards and uploads; everyone sees them and can subscribe (signed in + verified).
 * Nothing loads until this app opens.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BOARD_COLORS, BOARD_FONTS, BOARD_PATTERNS, EMPTY, MAX_BOARDS, MAX_IMAGES, MAX_SUBS, NAME_MAX, REPOSTS_ID, THINGS_ID, boardGrid, boardPic, cleanMyBoard, coverOf,
  isAuto, isReposts, SAVED_ID, savedBoard, loadBoardsOf, loadMyBoardCached, loadRepostsCached, loadThingsCached, newId, onBoardAdd, saveMyBoard, type Board, type MyBoardData } from "@/lib/myBoard";
import { toggleSaved, useSaved } from "@/lib/savedPics";
import { uploadToStorage } from "@/lib/storage";
import { useMyPro } from "@/lib/pro";
import { openPaywall } from "@/components/pro/Paywall";
import { useViewerId } from "@/lib/viewer";
import { requestVerify, useVerified } from "@/lib/verify";
import { wallAuthors } from "@/lib/wallAuthors";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "./pocketUi";

type Ref = { u: string; b: string };
type View = { k: "list" } | { k: "board"; ref: Ref } | { k: "edit"; id: string | null };

const PAGE = 24;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** My own MyBoard row (owner or a visitor's subscriptions), saved in order. */
function useMine(me: string | null | undefined) {
  const [data, setData] = useState<MyBoardData | null>(null);
  const cur = useRef<MyBoardData>(EMPTY);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const [err, setErr] = useState(false);
  /** My row was read. If it was not, saving would leave only the new thing in it. */
  const read = useRef(false);
  useEffect(() => {
    read.current = false;
    if (!me) { setData(me === null ? EMPTY : null); return; }
    let live = true;
    loadMyBoardCached(me).then(d => { if (!live) return; cur.current = d ?? EMPTY; read.current = !!d; setData(d ?? EMPTY); if (!d) setErr(true); }, () => { if (live) setErr(true); });
    // Added from «Publicar» while this is open.
    const off = onBoardAdd((u, d) => { if (u === me) { cur.current = d; read.current = true; setData(d); } });
    return () => { live = false; off(); };
  }, [me]);
  const update = useCallback((fn: (d: MyBoardData) => MyBoardData): boolean => {
    if (!me || !read.current) return false;
    const next = cleanMyBoard(fn(cur.current));
    cur.current = next; setData(next);
    forgetFirstBoard(me);
    chain.current = chain.current.then(() => saveMyBoard(me, next)).then(ok => { if (!ok) setErr(true); });
    return true;
  }, [me]);
  return { data, update, err };
}

export default function MyBoardApp({ ownerUserId, ownerHandle, own, startBoard, solo }: {
  ownerUserId: string; ownerHandle: string; own: boolean;
  /** Widget de la sala: abre directo este board (id) en vez de los álbumes. */
  startBoard?: string;
  /** Widget de la sala: el marco ya pone el título; los álbumes van sin cabecera propia. */
  solo?: boolean;
}) {
  const who = useViewerId(), viewer = own ? ownerUserId : who;
  const ver = useVerified();
  const pro = useMyPro();
  const canCreate = own && !!pro?.tier;
  // The owner's boards (their row) and the viewer's own row (subscriptions). Same row when the owner looks.
  const mine = useMine(viewer);
  const [ownerData, setOwnerData] = useState<MyBoardData | null>(null);
  useEffect(() => {
    if (own) return;
    let live = true;
    loadMyBoardCached(ownerUserId).then(d => { if (live) setOwnerData(d ?? EMPTY); }, () => { if (live) setOwnerData(EMPTY); });
    return () => { live = false; };
  }, [own, ownerUserId]);
  const owner = own ? mine.data : ownerData;
  // «Reposts»: álbum automático (gratis y Pro) con lo que la dueña reposteó. Se lee al mostrar los álbumes.
  const [reposts, setReposts] = useState<Board | null>(null);
  // «Mis cosas»: otro álbum automático, con sus stickers y las imágenes de su sala (sale si hay alguna).
  const [things, setThings] = useState<Board | null>(null);
  useEffect(() => {
    let live = true;
    loadRepostsCached(ownerUserId).then(b => { if (live) setReposts(b); });
    loadThingsCached(ownerUserId).then(b => { if (live) setThings(b); });
    return () => { live = false; };
  }, [ownerUserId]);
  // «Guardados» (2026-12-28): the photos of others I kept. Only its owner sees it.
  const kept = useSaved(own ? viewer : null, own);
  const saved = useMemo(() => (own && kept ? savedBoard(kept) : null), [own, kept]);
  const autoOf = (id: string): Board | null => (isReposts(id) ? reposts : id === SAVED_ID ? saved : things);
  const [tab, setTab] = useState<"mine" | "subs">("mine");
  const [view, setView] = useState<View>(() => (startBoard ? { k: "board", ref: { u: ownerUserId, b: startBoard } } : { k: "list" }));
  useEffect(() => { setView(startBoard ? { k: "board", ref: { u: ownerUserId, b: startBoard } } : { k: "list" }); }, [startBoard, ownerUserId]);
  const subs = mine.data?.subs ?? [];
  // «Suscriptos» = los boards que sigue la DUEÑA (su fila). Se leen al abrir esa pestaña: una consulta.
  const ownerSubs = owner?.subs ?? [];
  const [others, setOthers] = useState<{ map: Map<string, MyBoardData>; who: Map<string, string> } | null>(null);
  const needOthers = tab === "subs" || (view.k === "board" && view.ref.u !== ownerUserId && view.ref.u !== viewer);
  useEffect(() => {
    if (!needOthers || others || !owner) return;
    let live = true;
    const ids = [...new Set(owner.subs.map(s => s.u))];
    Promise.all([loadBoardsOf(ids), ids.length ? wallAuthors(createClient(), ids) : Promise.resolve(new Map())]).then(([map, a]) => {
      if (!live) return;
      setOthers({ map, who: new Map([...a].map(([id, x]) => [id, x.handle])) });
    }, () => { if (live) setOthers({ map: new Map(), who: new Map() }); });
    return () => { live = false; };
  }, [needOthers, others, owner]);

  const subscribed = (r: Ref) => subs.some(s => s.u === r.u && s.b === r.b);
  const canSub = (r: Ref) => !isAuto(r.b) && r.u !== viewer;
  const toggleSub = (r: Ref) => {
    if (viewer === null) { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; return; }
    if (ver.verified === false) { requestVerify(); return; }
    if (!viewer || !canSub(r)) return;
    const on = subscribed(r);
    if (!on && subs.length >= MAX_SUBS) return;
    mine.update(d => ({ ...d, subs: on ? d.subs.filter(s => !(s.u === r.u && s.b === r.b)) : [...d.subs, r] }));
  };

  const boardOf = (r: Ref): Board | undefined =>
    isAuto(r.b) && r.u === ownerUserId ? autoOf(r.b) ?? undefined
      : (r.u === ownerUserId ? owner : r.u === viewer ? mine.data : others?.map.get(r.u))?.boards.find(b => b.id === r.b);
  const whoOf = (u: string) => (u === ownerUserId ? ownerHandle : others?.who.get(u) ?? "");

  if (view.k === "edit") {
    const b = view.id ? mine.data?.boards.find(x => x.id === view.id) : undefined;
    return <BoardEditor board={b} count={mine.data?.boards.length ?? 0}
      onBack={() => setView(view.id ? { k: "board", ref: { u: ownerUserId, b: view.id } } : { k: "list" })}
      onSave={nb => {
        const ok = mine.update(d => ({ ...d, boards: d.boards.some(x => x.id === nb.id) ? d.boards.map(x => (x.id === nb.id ? nb : x)) : [...d.boards, nb] }));
        setView(ok ? { k: "board", ref: { u: ownerUserId, b: nb.id } } : { k: "list" });
      }}
      onDelete={b ? () => { mine.update(d => ({ ...d, boards: d.boards.filter(x => x.id !== b.id) })); setView({ k: "list" }); } : undefined} />;
  }
  if (view.k === "board") {
    const b = boardOf(view.ref);
    const waiting = !b && (!owner || (isAuto(view.ref.b) && !autoOf(view.ref.b)) || (view.ref.u !== ownerUserId && view.ref.u !== viewer && !others));
    if (waiting) return <Shell head="MyBoard"><div className="mb-scroll" aria-busy="true" /></Shell>;
    if (!b) return <Shell head="MyBoard" onBack={() => setView({ k: "list" })}><p className="mb-empty">Este board ya no está.</p></Shell>;
    const mineBoard = own && view.ref.u === ownerUserId && !isAuto(b.id);
    return <BoardView board={b} who={isAuto(b.id) ? "" : whoOf(view.ref.u)} owner={mineBoard} canUpload={mineBoard && canCreate}
      note={isReposts(b.id) ? (own ? "Lo que reposteas aparece acá solo." : `Lo que @${ownerHandle} reposteó.`)
        : b.id === SAVED_ID ? "Las fotos que guardas de otros. Solo las ves tú."
        : isAuto(b.id) ? (own ? "Tus stickers y las imágenes de tu sala, listos para tus posts." : `Los stickers y las imágenes de la sala de @${ownerHandle}.`) : undefined}
      empty={b.id === SAVED_ID ? "Toca «Guardar» en una foto del Feed y queda aquí." : undefined}
      onDrop={b.id === SAVED_ID && viewer ? m => { if (m.ref) void toggleSaved(viewer, { ownerId: m.ref.o, key: m.ref.k, src: m.src }); } : undefined}
      sub={canSub(view.ref) && !mineBoard ? { on: subscribed(view.ref), toggle: () => toggleSub(view.ref) } : undefined}
      onBack={() => setView({ k: "list" })} onEdit={() => setView({ k: "edit", id: b.id })}
      others={mineBoard ? (mine.data?.boards ?? []).filter(x => x.id !== b.id) : []}
      onChange={fn => mine.update(d => ({ ...d, boards: d.boards.map(x => (x.id === b.id ? fn(x) : x)) }))}
      onMove={(imgId, to) => mine.update(d => {
        const img = d.boards.find(x => x.id === b.id)?.imgs.find(m => m.id === imgId);
        if (!img) return d;
        return { ...d, boards: d.boards.map(x => x.id === b.id ? { ...x, imgs: x.imgs.filter(m => m.id !== imgId) }
          : x.id === to && x.imgs.length < MAX_IMAGES ? { ...x, imgs: [...x.imgs, img] } : x) };
      })} />;
  }

  // ── Álbumes ──
  const loading = !owner;
  const ownList = owner?.boards ?? [];
  const mineCovers: { ref: Ref; b: Board }[] = [
    ...(saved ? [{ ref: { u: ownerUserId, b: SAVED_ID }, b: saved }] : []),
    ...(things?.imgs.length ? [{ ref: { u: ownerUserId, b: THINGS_ID }, b: things }] : []),
    ...(reposts ? [{ ref: { u: ownerUserId, b: REPOSTS_ID }, b: reposts }] : []),
    ...ownList.map(b => ({ ref: { u: ownerUserId, b: b.id }, b })),
  ];
  const subList = others ? ownerSubs.map(s => ({ ref: s, b: others.map.get(s.u)?.boards.find(x => x.id === s.b) })).filter((x): x is { ref: Ref; b: Board } => !!x.b) : [];
  const covers = tab === "subs" ? subList : mineCovers;
  const body = (
    <div className="mb-scroll">
      <div role="tablist" aria-label="Boards" className="mb-tabs">
        <button type="button" role="tab" aria-selected={tab === "mine"} onClick={() => setTab("mine")}>Mis Boards</button>
        <button type="button" role="tab" aria-selected={tab === "subs"} onClick={() => setTab("subs")}>Suscriptos{ownerSubs.length ? ` · ${ownerSubs.length}` : ""}</button>
      </div>
      {(loading || (tab === "subs" && !others && ownerSubs.length > 0)) && (
        <div className="mb-covers" aria-busy="true">{[0, 1].map(i => <i key={i} className="mb-cover mb-cover--skel" />)}</div>
      )}
      {!loading && (tab === "mine" || others || !ownerSubs.length) && (
        <div className="mb-covers">
          {covers.map(({ ref, b }) => (
            <div key={`${ref.u}-${b.id}`} className="mb-cover-wrap">
              <Cover b={b} who={ref.u !== ownerUserId ? whoOf(ref.u) : undefined} auto={isAuto(b.id) ? (isReposts(b.id) ? "repost" : "board") : undefined} only={b.id === SAVED_ID} onOpen={() => setView({ k: "board", ref })} />
              {canSub(ref) && !(own && ref.u === ownerUserId) && <SubButton on={subscribed(ref)} onClick={() => toggleSub(ref)} />}
            </div>
          ))}
          {own && tab === "mine" && canCreate && ownList.length < MAX_BOARDS && (
            <button type="button" className="mb-new" onClick={() => setView({ k: "edit", id: null })}>
              <Icon n="plus" s={26} w={2} />Nuevo board<em>{ownList.length} de {MAX_BOARDS}</em>
            </button>
          )}
        </div>
      )}
      {!loading && own && tab === "mine" && !ownList.length && !canCreate && (
        <div className="mb-invite">
          <div className="mb-invite__art" aria-hidden="true"><span style={{ background: "#E2367F", transform: "rotate(-8deg)" }} /><span style={{ background: "#2A7FD1" }} /><span style={{ background: "#E8963A", transform: "rotate(8deg)" }} /></div>
          <b>Arma tus boards</b>
          <p>Junta tus imágenes en boards con nombre y estilo. Los demás los ven en tu dorso y se pueden suscribir.</p>
          <button type="button" className="mb-gold" onClick={() => openPaywall("myboard")}>Crear boards con Pro</button>
        </div>
      )}
      {!loading && tab === "subs" && !ownerSubs.length && (
        <p className="mb-empty">{own ? "Cuando te suscribas a un board de otra persona, aparece acá." : `@${ownerHandle} todavía no sigue ningún board.`}</p>
      )}
      {mine.err && <p className="mb-empty" role="alert">No se pudo guardar. Revisa tu conexión.</p>}
    </div>
  );
  if (solo) return <div className="mb-app mb-app--solo">{body}</div>;
  return <Shell head={own ? "MyBoard" : `MyBoard de @${ownerHandle}`}>{body}</Shell>;
}

function Shell({ head, onBack, right, children }: { head: string; onBack?: () => void; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-app">
      <div className="mb-head">
        {onBack ? <button type="button" className="mb-back" onClick={onBack}><Icon n="back" s={18} w={2.2} />Boards</button> : <span className="mb-back mb-back--ghost" />}
        <span className="mb-head__t" data-no-i18n="">{head}</span>
        {right ?? <span className="mb-head__ic" aria-hidden="true"><Icon n="board" s={20} w={2.2} /></span>}
      </div>
      {children}
    </div>
  );
}

const patOf = (b: Board) => `${BOARD_PATTERNS[b.pat].css},${BOARD_COLORS[b.col]}`;
function Cover({ b, who, auto, only, onOpen }: { b: Board; who?: string; auto?: "repost" | "board"; /** Nobody else sees it. */ only?: boolean; onOpen: () => void }) {
  const c = coverOf(b);
  return (
    <button type="button" className={`mb-cover${auto ? " mb-cover--auto" : ""}`} onClick={onOpen} aria-label={`Abrir el board ${b.name}`} style={{ background: BOARD_COLORS[b.col] }}>
      <span className="mb-cover__pics">
        {[0, 1, 2].map(k => c[k] ? <img key={k} src={boardPic(c[k].src, k ? 240 : 400)} alt="" loading="lazy" onError={c[k].ref ? e => { e.currentTarget.style.visibility = "hidden"; } : undefined} /> : <i key={k} />)}
      </span>
      <span className="mb-cover__band" style={{ background: patOf(b) }}>
        <span style={{ font: BOARD_FONTS[b.font].small }} data-no-i18n={isAuto(b.id) ? undefined : ""}>{b.name}</span>
        <span className="mb-cover__meta">{auto ? <><Icon n={auto} s={11} w={2.4} /> {only ? "Solo tú" : "Automático"} · </> : who ? `@${who} · ` : ""}{plural(b.imgs.length, "imagen", "imágenes")}</span>
      </span>
    </button>
  );
}
export function SubButton({ on, onClick, big }: { on: boolean; onClick: () => void; big?: boolean }) {
  return <button type="button" className={`mb-sub${on ? " mb-sub--on" : ""}${big ? " mb-sub--big" : ""}`} aria-pressed={on} onClick={onClick}>{on ? "Suscripto" : "Suscribirme"}</button>;
}

function BoardView({ board: b, who, owner, canUpload, sub, note, empty, onDrop, onBack, onEdit, onChange, others, onMove }: {
  board: Board; who: string; owner: boolean; canUpload: boolean; sub?: { on: boolean; toggle: () => void }; note?: string; empty?: string; onDrop?: (m: Board["imgs"][number]) => void;
  onBack: () => void; onEdit: () => void; onChange: (fn: (b: Board) => Board) => void; others: Board[]; onMove: (imgId: string, to: string) => void;
}) {
  const [shown, setShown] = useState(PAGE);
  const [img, setImg] = useState<number | null>(null);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ b: Board; t: number } | null>(null);
  // Newest first.
  const imgs = useMemo(() => b.imgs.slice().reverse(), [b.imgs]);
  const collage = b.lay === "collage";
  const grid = boardGrid(imgs.length, collage);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    if (!canUpload) { openPaywall("myboard"); return; }
    setErr(null);
    const list = [...files].slice(0, Math.max(0, MAX_IMAGES - b.imgs.length));
    if (!list.length) { setErr(`Un board tiene hasta ${MAX_IMAGES} imágenes.`); return; }
    if (list.length < files.length) setErr(`Un board tiene hasta ${MAX_IMAGES} imágenes: se suben las primeras ${list.length}.`);
    setBusy(list.length);
    for (const f of list) {
      try {
        const { publicUrl } = await uploadToStorage(f);
        onChange(x => ({ ...x, imgs: [...x.imgs, { id: newId(), src: publicUrl, at: Date.now() }].slice(-MAX_IMAGES) }));
      } catch (e) { setErr(e instanceof Error ? e.message : "No se pudo subir la imagen."); }
      setBusy(n => n - 1);
    }
  };
  const remove = (id: string) => {
    const before = b;
    onChange(x => ({ ...x, imgs: x.imgs.filter(m => m.id !== id) }));
    setImg(null);
    const t = window.setTimeout(() => setUndo(null), 5000);
    setUndo(u => { if (u) window.clearTimeout(u.t); return { b: before, t }; });
  };
  return (
    <Shell head={b.name} onBack={onBack}>
      <div className="mb-scroll mb-scroll--flush">
        <div className="mb-board__head" style={{ background: patOf(b) }}>
          <div className="mb-board__row">
            <div className="mb-board__name"><div style={{ font: BOARD_FONTS[b.font].big }} data-no-i18n={isAuto(b.id) ? undefined : ""}>{b.name}</div>
              <div className="mb-board__meta">{plural(b.imgs.length, "imagen", "imágenes")}{who ? ` · de @${who}` : ""}</div></div>
            {owner && (
              <label className={`mb-white${busy ? " is-busy" : ""}`}>
                <Icon n="plus" s={14} w={2.6} />{busy ? "Subiendo…" : "Subir"}
                <input type="file" accept="image/*" multiple disabled={!!busy} hidden={!canUpload}
                  onClick={e => { if (!canUpload) { e.preventDefault(); openPaywall("myboard"); } }}
                  onChange={e => { void upload(e.target.files); e.target.value = ""; }} aria-label="Subir imágenes al board" />
              </label>
            )}
            {sub && <SubButton on={sub.on} onClick={sub.toggle} big />}
          </div>
          <div className="mb-board__row2">
            <span>{note ?? (collage ? "Collage: algunas imágenes van grandes" : "Grilla: todas del mismo tamaño")}</span>
            {owner && <button type="button" className="mb-dark" onClick={onEdit}>Editar board</button>}
          </div>
        </div>
        {err && <p className="mb-empty" role="alert">{err}</p>}
        {!imgs.length && <p className="mb-empty">{empty ?? (note ? "Todavía no hay reposts." : owner ? (canUpload ? "Sube tus primeras imágenes con «Subir»." : "Con Pro subes imágenes a tus boards.") : "Este board todavía no tiene imágenes.")}</p>}
        <div className="mb-grid" style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))` }}>
          {imgs.slice(0, shown).map((m, i) => {
            const big = grid.big(i);
            return (
              <button key={m.id} type="button" className="mb-pic" style={big ? { gridColumn: "span 2", gridRow: "span 2" } : undefined}
                onClick={() => setImg(i)} aria-label={`Imagen ${i + 1}`}>
                <img src={boardPic(m.src, big ? 400 : 240)} alt="" loading="lazy" onError={m.ref ? e => { e.currentTarget.style.visibility = "hidden"; } : undefined} />
              </button>
            );
          })}
        </div>
        {imgs.length > shown && <button type="button" className="mb-more" onClick={() => setShown(n => n + PAGE)}>Ver más</button>}
      </div>
      {img !== null && imgs[img] && (
        <Viewer list={imgs} i={img} name={b.name} owner={owner} others={others} onDrop={onDrop && (m => { setImg(null); onDrop(m); })} onGo={setImg} onClose={() => setImg(null)}
          onDelete={remove} onMove={(id, to) => { onMove(id, to); setImg(null); }} />
      )}
      {undo && (
        <div className="mb-toast" role="status">Imagen borrada
          <button type="button" onClick={() => { const old = undo.b; window.clearTimeout(undo.t); setUndo(null); onChange(() => old); }}>Deshacer</button>
        </div>
      )}
    </Shell>
  );
}

export function Viewer({ list, i, name, owner, others, onDrop, onGo, onClose, onDelete, onMove }: {
  list: Board["imgs"]; i: number; name: string; owner: boolean; others: Board[];
  /** A photo I keep: it can go. */
  onDrop?: (m: Board["imgs"][number]) => void;
  onGo: (i: number) => void; onClose: () => void; onDelete: (id: string) => void; onMove: (id: string, to: string) => void;
}) {
  const m = list[i];
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const go = (d: number) => onGo(Math.max(0, Math.min(list.length - 1, i + d)));
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowLeft") { e.stopPropagation(); onGo(Math.max(0, i - 1)); }
      else if (e.key === "ArrowRight") { e.stopPropagation(); onGo(Math.min(list.length - 1, i + 1)); }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [i, list.length, onGo, onClose]);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ url: m.src });
      else { await navigator.clipboard.writeText(m.src); setNote("Link copiado"); }
    } catch { /* cancelled */ }
  };
  return (
    <div className="mb-viewer" role="dialog" aria-label="Imagen del board"
      onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={e => {
        const t = touch.current; touch.current = null; if (!t) return;
        const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
        if (dy > 80 && Math.abs(dy) > Math.abs(dx)) onClose(); else if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}>
      <div className="mb-viewer__top">
        <button type="button" className="mb-round" onClick={onClose} aria-label="Cerrar la imagen"><Icon n="close" s={18} w={2.4} /></button>
        <span data-no-i18n="">{i + 1} de {list.length} · {name}</span>
        {owner ? <button type="button" className="mb-round" onClick={() => setMenu(v => !v)} aria-label="Más opciones" aria-expanded={menu}><Icon n="dots" s={20} w={3} /></button> : <span className="mb-round mb-round--ghost" />}
      </div>
      <div className="mb-viewer__stage">
        <img key={m.id} src={boardPic(m.src, 960)} alt="Imagen del board" />
        {i > 0 && <button type="button" className="mb-round mb-nav mb-nav--l" onClick={() => go(-1)} aria-label="Anterior"><Icon n="back" s={18} w={2.4} /></button>}
        {i < list.length - 1 && <button type="button" className="mb-round mb-nav mb-nav--r" onClick={() => go(1)} aria-label="Siguiente"><Icon n="next" s={18} w={2.4} /></button>}
      </div>
      <div className="mb-viewer__bar">
        <button type="button" className="mb-white mb-white--wide" onClick={share}><Icon n="share" s={18} w={2} />Compartir</button>
        {m.ref?.h && <a className="mb-dark mb-from" href={`/${m.ref.h}`} target="_blank" rel="noreferrer">Foto de <span data-no-i18n="">@{m.ref.h}</span></a>}
        {onDrop && <button type="button" className="mb-dark mb-from" onClick={() => onDrop(m)}>Quitar de Guardados</button>}
      </div>
      {note && <div className="mb-toast" role="status">{note}</div>}
      {menu && owner && (
        <div className="mb-menu" role="menu">
          {others.length > 0 && <div className="mb-menu__t">Mover a otro board</div>}
          {others.map(o => <button key={o.id} type="button" role="menuitem" onClick={() => onMove(m.id, o.id)} data-no-i18n="">{o.name}</button>)}
          <button type="button" role="menuitem" className="mb-menu__del" onClick={() => onDelete(m.id)}><Icon n="trash" s={15} w={2} />Borrar</button>
        </div>
      )}
    </div>
  );
}

function BoardEditor({ board, count, onBack, onSave, onDelete }: { board?: Board; count: number; onBack: () => void; onSave: (b: Board) => void; onDelete?: () => void }) {
  const [d, setD] = useState<Board>(() => board ?? { id: newId(), name: "", col: count % BOARD_COLORS.length, pat: 0, font: 0, lay: "grid", imgs: [], at: Date.now() });
  const [sure, setSure] = useState(false);
  const preview: Board = { ...d, name: d.name.trim() || "Mi board" };
  return (
    <Shell head={board ? "Editar board" : "Nuevo board"} onBack={onBack}>
      <div className="mb-scroll">
        <div className="mb-board__head mb-board__head--card" style={{ background: patOf(preview) }}>
          <div style={{ font: BOARD_FONTS[d.font].big }} data-no-i18n="">{preview.name}</div>
        </div>
        <label className="mb-field"><span>Nombre</span>
          <input value={d.name} maxLength={NAME_MAX} placeholder="Ej.: noche" onChange={e => setD({ ...d, name: e.target.value })} />
        </label>
        <div className="mb-label">Color</div>
        <div className="mb-swatches" role="radiogroup" aria-label="Color">
          {BOARD_COLORS.map((c, k) => <button key={c} type="button" role="radio" aria-checked={d.col === k} aria-label={`Color ${k + 1}`} style={{ background: c }} onClick={() => setD({ ...d, col: k })} />)}
        </div>
        <div className="mb-label">Patrón</div>
        <div className="mb-pats" role="radiogroup" aria-label="Patrón">
          {BOARD_PATTERNS.map((p, k) => <button key={p.label} type="button" role="radio" aria-checked={d.pat === k} onClick={() => setD({ ...d, pat: k })}>
            <span style={{ background: `${p.css},${BOARD_COLORS[d.col]}` }} />{p.label}</button>)}
        </div>
        <div className="mb-label">Letra</div>
        <Seg value={d.font} opts={BOARD_FONTS.map(f => f.label)} onPick={k => setD({ ...d, font: k })} />
        <div className="mb-label">Composición</div>
        <Seg value={d.lay === "collage" ? 1 : 0} opts={["Grilla", "Collage"]} onPick={k => setD({ ...d, lay: k ? "collage" : "grid" })} />
        <button type="button" className="mb-white mb-white--wide mb-save" onClick={() => onSave({ ...d, name: d.name.trim() || "Mi board" })}>{board ? "Guardar" : "Crear board"}</button>
        {onDelete && (sure
          ? <div className="mb-sure"><span>¿Borrar «{board?.name}» y sus {board?.imgs.length ?? 0} imágenes?</span><button type="button" onClick={onDelete}>Sí, borrar</button><button type="button" onClick={() => setSure(false)}>No</button></div>
          : <button type="button" className="mb-linkdel" onClick={() => setSure(true)}>Borrar este board</button>)}
      </div>
    </Shell>
  );
}

function Seg({ value, opts, onPick }: { value: number; opts: string[]; onPick: (k: number) => void }) {
  return (
    <div className="mb-seg" role="radiogroup">
      {opts.map((o, k) => <button key={o} type="button" role="radio" aria-checked={value === k} onClick={() => onPick(k)}>{o}</button>)}
    </div>
  );
}

/** The cover of the owner's first board (for the Inicio's MyBoard widget): one read, only when the widget is drawn,
 * kept 3 min in this tab (flipping the card again asks nothing). */
const firstCache = new Map<string, { at: number; b: Board | null }>();
export function useFirstBoard(ownerUserId: string, on: boolean) {
  const hit = firstCache.get(ownerUserId);
  const [b, setB] = useState<Board | null | undefined>(hit && Date.now() - hit.at < 180_000 ? hit.b : undefined);
  useEffect(() => {
    if (!on) return;
    const c = firstCache.get(ownerUserId);
    if (c && Date.now() - c.at < 180_000) { setB(c.b); return; }
    let live = true;
    loadMyBoardCached(ownerUserId).then(d => {
      const v = d?.boards.find(x => x.imgs.length) ?? d?.boards[0] ?? null;
      if (d) firstCache.set(ownerUserId, { at: Date.now(), b: v });
      if (live) setB(v);
    }, () => { if (live) setB(null); });
    return () => { live = false; };
  }, [ownerUserId, on]);
  return b;
}
/** After the owner changes their boards, the Inicio's widget reads again. */
export const forgetFirstBoard = (ownerUserId: string) => { firstCache.delete(ownerUserId); };
onBoardAdd(forgetFirstBoard);
