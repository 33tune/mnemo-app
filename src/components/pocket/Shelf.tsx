"use client";
/**
 * Vitrina (maqueta 2026-12-22): la app del dorso, su widget del Inicio y el buscador. Todo en currentColor y las
 * variables del dorso (--pk-accent, --pk-r, --pk-font): toma la letra y el acento del tema donde se dibuja (Dock o el
 * marco de Mosaico, Kawaii, Grilla, Fotoblog, Aero). Datos y reglas en src/lib/shelf.ts; búsqueda en shelfSearch.ts.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { onColor } from "./pocketUi";
import "@/styles/shelf.css";
import {
  KIND_LABEL, KIND_ONE, MAX_PER_KIND, SHELF_KINDS, SRC_LABEL, addItem, byKind, highlights, itemHref, makeTop, removeItem, sameItem,
  type Shelf, type ShelfItem, type ShelfKind,
} from "@/lib/shelf";
import { SOURCE_OF, searchShelf, type Hit } from "@/lib/shelfSearch";

// ── Íconos propios (sin emojis) ─────────────────────────────────────────────────────────────────────────────────────
export const SHELF_ICON = "M4 3h16v18H4zM4 10.5h16M4 16.5h16M7 10.5V6h2.5v4.5M11.5 10.5V7.5h3v3M8 16.5v-3h3v3M14 16.5v-4.5h2.5v4.5";
const KIND_PATH: Record<ShelfKind, string> = {
  game: "M7 8h10a4 4 0 0 1 4 4v1.5a3 3 0 0 1-5.4 1.8L14.5 14h-5l-1.1 1.3A3 3 0 0 1 3 13.5V12a4 4 0 0 1 4-4zM8 10.5v3M6.5 12h3M15.5 11.5h.01M17.5 13h.01",
  movie: "M4 9h16v11H4zM4 9l2.5-5 13.5 1.5L18 9M9 4.6L8 9M14 5.2L13 9",
  show: "M3 7h18v12H3zM8 3l4 4 4-4M7 21h10",
  anime: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
  book: "M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7h6",
};
const G = ({ d, s = 16, w = 1.8 }: { d: string; s?: number; w?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z";
const PLUS = "M12 5v14M5 12h14", CLOSE = "M6 6l12 12M18 6L6 18", SEARCH = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", BACK = "M15 5l-7 7 7 7", OUT = "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5", CHECK = "M5 12.5l4.5 4.5L19 7.5";

// ── Portada ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
export function Cover({ it, top, className = "" }: { it: ShelfItem; top?: boolean; className?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <span className={`sh-cover ${className}`} style={!it.img || bad ? { background: `linear-gradient(160deg, hsl(${hue(it.t)} 55% 46%), hsl(${(hue(it.t) + 40) % 360} 60% 26%))` } : undefined}>
      {it.img && !bad
        // eslint-disable-next-line @next/next/no-img-element -- portada de un CDN público (no pasa por Vercel ni Supabase)
        ? <img src={it.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />
        : <span className="sh-cover__ph"><G d={KIND_PATH[it.k]} s={18} /><span data-no-i18n="">{it.t}</span></span>}
      {top && <span className="sh-cover__star" aria-label="Favorito"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={STAR} /></svg></span>}
    </span>
  );
}

/** La letra sobre el acento del tema (pestaña elegida, «Listo», el + del buscador): negra o blanca según el acento. */
function useAccentInk() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const acc = getComputedStyle(el).getPropertyValue("--pk-accent").trim();
    if (/^#[0-9a-f]{6}$/i.test(acc)) el.style.setProperty("--sh-on", onColor(acc));
  });
  return ref;
}

/** Banco de prueba (/dev/vitrina): con qué pestaña / buscador abre y resultados fijos. Nada en producción lo usa. */
let devStart: { tab?: "all" | ShelfKind; add?: ShelfKind; demo?: { q: string; hits: Hit[] } } | null = null;
export const _devShelf = (v: typeof devStart) => { devStart = v; };

// ── La app ──────────────────────────────────────────────────────────────────────────────────────────────────────────
type Tab = "all" | ShelfKind;
export function ShelfApp({ shelf, owner, onSave, startAdd }: { shelf: Shelf | undefined; owner: boolean; onSave?: (s: Shelf | undefined) => void; startAdd?: ShelfKind }) {
  const [tab, setTab] = useState<Tab>(devStart?.tab ?? "all");
  const [adding, setAdding] = useState<ShelfKind | null>(startAdd ?? devStart?.add ?? null);
  const [open, setOpen] = useState<ShelfItem | null>(null);
  const [edit, setEdit] = useState(false);
  const kinds = SHELF_KINDS.filter(k => owner || byKind(shelf, k).length);
  const save = (s: Shelf | undefined | null) => { if (s !== null) onSave?.(s); };
  const root = useAccentInk();

  if (owner && adding) return <ShelfAdd kind={adding} shelf={shelf} onKind={setAdding} onBack={() => setAdding(null)} demo={devStart?.demo} onToggle={h => save(byKind(shelf, h.k).some(x => sameItem(x, h)) ? removeItem(shelf, h) : addItem(shelf, h))} />;

  const empty = !(shelf?.items.length);
  return (
    <div className="sh" ref={root}>
      {!empty && kinds.length > 1 && (
        <div className="sh-tabs" role="tablist" aria-label="Categorías">
          <button type="button" role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>Todo</button>
          {kinds.map(k => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              <G d={KIND_PATH[k]} s={13} w={2} />{KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}
      <div className="sh-scroll">
        {empty && (
          <div className="sh-empty">
            <span className="sh-empty__icon"><G d={SHELF_ICON} s={30} w={1.6} /></span>
            <b>{owner ? "Arma tu vitrina" : "Todavía no armó su vitrina"}</b>
            {owner && <span>Tus juegos, películas, series, anime y libros favoritos. Busca y toca para agregar.</span>}
            {owner && <div className="sh-empty__kinds">{SHELF_KINDS.map(k => <button key={k} type="button" onClick={() => setAdding(k)}><G d={KIND_PATH[k]} s={15} w={2} />{KIND_LABEL[k]}</button>)}</div>}
          </div>
        )}
        {!empty && tab === "all" && kinds.map(k => {
          const list = byKind(shelf, k);
          if (!list.length && !owner) return null;
          return (
            <section key={k} className="sh-row">
              <header className="sh-row__head">
                <G d={KIND_PATH[k]} s={14} w={2} /><span>{KIND_LABEL[k]}</span>
                <em>{list.length}{owner ? `/${MAX_PER_KIND}` : ""}</em>
                {list.length > 3 && <button type="button" className="sh-link" onClick={() => setTab(k)}>Ver todo</button>}
              </header>
              <div className="sh-shelf">
                {list.map((it, i) => (
                  <button key={it.s + it.id} type="button" className="sh-item" onClick={() => (edit ? undefined : setOpen(it))} aria-label={it.t}>
                    <Cover it={it} top={i === 0} />
                    <span className="sh-item__t" data-no-i18n="">{it.t}</span>
                    {edit && <span className="sh-x" role="button" aria-label="Quitar" onClick={e => { e.stopPropagation(); save(removeItem(shelf, it)); }}><G d={CLOSE} s={11} w={2.6} /></span>}
                  </button>
                ))}
                {owner && list.length < MAX_PER_KIND && (
                  <button type="button" className="sh-item sh-add" onClick={() => setAdding(k)} aria-label={`Agregar ${KIND_ONE[k]}`}>
                    <span className="sh-cover sh-cover--add"><G d={PLUS} s={20} w={2} /></span>
                    <span className="sh-item__t">Agregar</span>
                  </button>
                )}
              </div>
              <div className="sh-plank" aria-hidden="true" />
            </section>
          );
        })}
        {!empty && tab !== "all" && (
          <div className="sh-grid">
            {byKind(shelf, tab).map((it, i) => (
              <button key={it.s + it.id} type="button" className="sh-card" onClick={() => setOpen(it)}>
                <Cover it={it} top={i === 0} />
                <span className="sh-card__t" data-no-i18n="">{it.t}</span>
                <span className="sh-card__m" data-no-i18n="">{[it.y, it.by].filter(Boolean).join(" · ")}</span>
              </button>
            ))}
            {owner && byKind(shelf, tab).length < MAX_PER_KIND && (
              <button type="button" className="sh-card sh-add" onClick={() => setAdding(tab)}><span className="sh-cover sh-cover--add"><G d={PLUS} s={22} w={2} /></span><span className="sh-card__t">Agregar</span></button>
            )}
          </div>
        )}
      </div>
      {owner && !empty && (
        <div className="sh-foot">
          <button type="button" className={`sh-btn${edit ? " sh-btn--on" : ""}`} onClick={() => setEdit(e => !e)}>{edit ? "Listo" : "Editar"}</button>
          <button type="button" className="sh-btn sh-btn--acc" onClick={() => setAdding(tab === "all" ? "game" : tab)}><G d={PLUS} s={14} w={2.4} />Agregar</button>
        </div>
      )}
      {open && (
        <div className="sh-detail" role="dialog" aria-label={open.t} onClick={() => setOpen(null)}>
          <div className="sh-detail__box" onClick={e => e.stopPropagation()}>
            <button type="button" className="sh-detail__close" aria-label="Cerrar" onClick={() => setOpen(null)}><G d={CLOSE} s={14} w={2.4} /></button>
            <Cover it={open} className="sh-cover--big" />
            <div className="sh-detail__kind"><G d={KIND_PATH[open.k]} s={13} w={2} />{KIND_LABEL[open.k]}</div>
            <b className="sh-detail__t" data-no-i18n="">{open.t}</b>
            <span className="sh-detail__m" data-no-i18n="">{[open.y, open.by].filter(Boolean).join(" · ")}</span>
            <a className="sh-btn" href={itemHref(open)} target="_blank" rel="noopener noreferrer"><G d={OUT} s={13} w={2.2} />Ver en {SRC_LABEL[open.s]}</a>
            {owner && (
              <div className="sh-detail__row">
                <button type="button" className="sh-btn" onClick={() => { save(makeTop(shelf, open)); setOpen(null); }}><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>Mi favorito</button>
                <button type="button" className="sh-btn" onClick={() => { save(removeItem(shelf, open)); setOpen(null); }}>Quitar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Buscador ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function ShelfAdd({ kind, shelf, onKind, onBack, onToggle, demo }: {
  kind: ShelfKind; shelf: Shelf | undefined; onKind: (k: ShelfKind) => void; onBack: () => void; onToggle: (h: Hit) => void;
  /** Banco de prueba: búsqueda y resultados fijos (sin red). */
  demo?: { q: string; hits: Hit[] };
}) {
  const [q, setQ] = useState(demo?.q ?? "");
  const [hits, setHits] = useState<Hit[] | null>(demo?.hits ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  const root = useAccentInk();
  useEffect(() => { if (!demo) inp.current?.focus(); }, [kind, demo]);
  useEffect(() => {
    if (demo) return;
    const term = q.trim();
    if (term.length < 2) { setHits(null); setBusy(false); return; }
    const ac = new AbortController();
    setBusy(true); setErr(false);
    const t = setTimeout(() => {
      searchShelf(kind, term, ac.signal).then(h => { setHits(h); setBusy(false); }, e => { if ((e as Error).name !== "AbortError") { setErr(true); setBusy(false); } });
    }, 350);
    return () => { clearTimeout(t); ac.abort(); };
  }, [q, kind, demo]);
  const mine = byKind(shelf, kind);
  const full = mine.length >= MAX_PER_KIND;
  const has = useMemo(() => new Set(mine.map(x => x.s + x.id)), [mine]);
  return (
    <div className="sh sh--add" ref={root}>
      <div className="sh-addbar">
        <button type="button" className="sh-icon" onClick={onBack} aria-label="Volver"><G d={BACK} s={16} w={2.2} /></button>
        <label className="sh-search">
          <G d={SEARCH} s={15} w={2.2} />
          <input ref={inp} value={q} onChange={e => setQ(e.target.value)} placeholder={`Busca un ${KIND_ONE[kind]}`} aria-label={`Buscar ${KIND_ONE[kind]}`} enterKeyHint="search" />
          {q && <button type="button" className="sh-icon" onClick={() => setQ("")} aria-label="Borrar"><G d={CLOSE} s={12} w={2.4} /></button>}
        </label>
      </div>
      <div className="sh-tabs" role="tablist" aria-label="Qué buscas">
        {SHELF_KINDS.map(k => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => onKind(k)}><G d={KIND_PATH[k]} s={13} w={2} />{KIND_LABEL[k]}</button>
        ))}
      </div>
      <div className="sh-scroll">
        <div className="sh-mine">{mine.length}/{MAX_PER_KIND} en tu vitrina{full ? " · quita uno para sumar otro" : ""}</div>
        {busy && <div className="sh-hint">Buscando…</div>}
        {err && <div className="sh-hint">No se pudo buscar. Prueba de nuevo.</div>}
        {!busy && hits && !hits.length && <div className="sh-hint">No encontramos nada con ese nombre.</div>}
        {!hits && !busy && <div className="sh-hint">Escribe al menos 2 letras.</div>}
        {hits && hits.map(h => {
          const on = has.has(h.s + h.id);
          return (
            <button key={h.s + h.id} type="button" className={`sh-hit${on ? " sh-hit--on" : ""}`} disabled={!on && full} onClick={() => onToggle(h)}>
              <Cover it={h} />
              <span className="sh-hit__txt"><b data-no-i18n="">{h.t}</b><span data-no-i18n="">{[h.y, h.by].filter(Boolean).join(" · ")}</span></span>
              <span className="sh-hit__btn" aria-label={on ? "Quitar" : "Agregar"}><G d={on ? CHECK : PLUS} s={15} w={2.4} /></span>
            </button>
          );
        })}
      </div>
      <div className="sh-attr">Datos de {SOURCE_OF[kind]}</div>
    </div>
  );
}

// ── Widget del Inicio ───────────────────────────────────────────────────────────────────────────────────────────────
/** Las portadas que entran en la caja `w` × `h` (el favorito de cada categoría primero), apoyadas en su repisa. */
export function ShelfWidget({ shelf, w, h, own }: { shelf: Shelf | undefined; w: number; h: number; own?: boolean }) {
  const pad = 8, gap = 6;
  const ch = Math.max(40, h - 2 * pad - (h >= 120 ? 16 : 0));
  const cw = Math.min(ch / 1.5, 92);
  const n = Math.max(1, Math.floor((w - 2 * pad + gap) / (cw + gap)));
  const list = highlights(shelf, n);
  if (!list.length) return (
    <span className="sh-w sh-w--empty"><G d={SHELF_ICON} s={22} w={1.6} /><span>{own ? "Arma tu vitrina" : "Vitrina vacía"}</span></span>
  );
  return (
    <span className="sh-w" style={{ padding: pad }}>
      <span className="sh-w__row" style={{ gap }}>
        {list.map((it, i) => <span key={it.s + it.id} style={{ width: cw, height: cw * 1.5 }} className="sh-w__it"><Cover it={it} top={i === 0} /></span>)}
      </span>
      {h >= 120 && <span className="sh-w__plank" aria-hidden="true" />}
    </span>
  );
}
