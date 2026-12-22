"use client";
/**
 * Vitrina v3 (maqueta 2026-12-22): la app del dorso, su widget del Inicio y el buscador.
 * Hereda la letra, la tinta y el acento del tema (como el resto del dorso); cada categoría suma solo un tono suave en su
 * ícono y en su lugar libre. Nada torcido: portadas derechas sobre repisas. «Favoritos» = el primero de cada categoría.
 * Sumar = elegir qué (lista) y buscar. Animaciones cortas y sobrias; respeta prefers-reduced-motion.
 * Datos y reglas en src/lib/shelf.ts; búsqueda en shelfSearch.ts.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "@/styles/shelf.css";
import { onColor } from "./pocketUi";
import {
  MAX_PER_KIND, SHELF_KINDS, SRC_LABEL, addItem, byKind, itemHref, makeTop, removeItem, sameItem,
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
/** Cada categoría, su sticker: color propio (con tinta oscura encima: se lee en cualquier tema), nombre y su frase. */
const KIND: Record<ShelfKind, { c: string; chip: string; title: string; ask: string; one: string }> = {
  game: { c: "#7BC74D", chip: "Juegos", title: "Juegos", ask: "De cualquier consola o PC", one: "juego" },
  movie: { c: "#E8697D", chip: "Pelis", title: "Películas", ask: "Del cine de siempre o de estreno", one: "peli" },
  show: { c: "#4FA3E0", chip: "Series", title: "Series", ask: "Las que maratoneaste", one: "serie" },
  anime: { c: "#9B7BE8", chip: "Anime", title: "Anime", ask: "Series y películas de anime", one: "anime" },
  book: { c: "#E0A93B", chip: "Libros", title: "Libros", ask: "Novelas, manga, cómics y más", one: "libro" },
};
const G = ({ d, s = 16, w = 1.8 }: { d: string; s?: number; w?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const CROWN = "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z";
const CHEV = "M9 5l7 7-7 7";
const PLUS = "M12 5v14M5 12h14", CLOSE = "M6 6l12 12M18 6L6 18", SEARCH = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", BACK = "M15 5l-7 7 7 7", OUT = "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5", CHECK = "M5 12.5l4.5 4.5L19 7.5";
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

// ── Portada ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export function Cover({ it, fave, className = "" }: { it: ShelfItem; fave?: boolean; className?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <span className={`sh-cover ${className}`} style={!it.img || bad ? { background: `linear-gradient(160deg, hsl(${hue(it.t)} 60% 55%), hsl(${(hue(it.t) + 50) % 360} 65% 32%))` } : undefined}>
      {it.img && !bad
        // eslint-disable-next-line @next/next/no-img-element -- portada de un CDN público (no pasa por Vercel ni Supabase)
        ? <img src={it.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />
        : <span className="sh-cover__ph"><G d={KIND_PATH[it.k]} s={18} w={2} /><span data-no-i18n="">{it.t}</span></span>}
      {fave && <span className="sh-fave" aria-label="Favorito"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={CROWN} /></svg></span>}
    </span>
  );
}

/** El acento del tema y su letra (para «Todo», el foco y lo elegido). */
function useAccentInk() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const acc = getComputedStyle(el).getPropertyValue("--pk-accent").trim();
    if (/^#[0-9a-f]{6}$/i.test(acc)) el.style.setProperty("--sh-on", onColor(acc));
  });
  return ref;
}

/** Banco de prueba (/dev/vitrina): con qué pantalla abre. Nada en producción lo usa. */
let devStart: { tab?: "all" | ShelfKind; pick?: boolean; add?: ShelfKind; demo?: { q: string; hits: Hit[] }; open?: number; edit?: boolean; toast?: string } | null = null;
export const _devShelf = (v: typeof devStart) => { devStart = v; };

// ── La app ──────────────────────────────────────────────────────────────────────────────────────────────────────────
type Tab = "all" | ShelfKind;
export function ShelfApp({ shelf, owner, onSave }: { shelf: Shelf | undefined; owner: boolean; onSave?: (s: Shelf | undefined) => void }) {
  const [tab, setTab] = useState<Tab>(devStart?.tab ?? "all");
  const [pick, setPick] = useState(!!devStart?.pick);
  const [adding, setAdding] = useState<ShelfKind | null>(devStart?.add ?? null);
  const [open, setOpen] = useState<ShelfItem | null>(devStart?.open !== undefined ? shelf?.items[devStart.open] ?? null : null);
  const [edit, setEdit] = useState(!!devStart?.edit);
  const [toast, setToast] = useState<string | null>(devStart?.toast ?? null);
  const root = useAccentInk();
  useEffect(() => { if (!toast || devStart?.toast) return; const t = setTimeout(() => setToast(null), 1800); return () => clearTimeout(t); }, [toast]);
  const save = (s: Shelf | undefined | null) => { if (s !== null) onSave?.(s); };
  const items = shelf?.items ?? [];
  const kinds = SHELF_KINDS.filter(k => owner || byKind(shelf, k).length);
  const tops = SHELF_KINDS.map(k => items.find(i => i.k === k)).filter((x): x is ShelfItem => !!x);

  if (owner && adding) {
    return (
      <ShelfAdd kind={adding} shelf={shelf} onKind={setAdding} onBack={() => { setAdding(null); setPick(false); }} demo={devStart?.demo}
        onToggle={h => {
          const on = byKind(shelf, h.k).some(x => sameItem(x, h));
          save(on ? removeItem(shelf, h) : addItem(shelf, h));
          if (!on) setToast(`Agregado a ${KIND[h.k].title}`);
        }} toast={toast} />
    );
  }
  if (owner && pick) {
    return (
      <div className="sh" ref={root}>
        <div className="sh-top"><button type="button" className="sh-round" onClick={() => setPick(false)} aria-label="Volver"><G d={BACK} s={18} w={2.4} /></button>
          <h3 className="sh-h">¿Qué quieres agregar?</h3></div>
        <div className="sh-scroll"><KindPicker shelf={shelf} onPick={k => { setAdding(k); setPick(false); }} /></div>
      </div>
    );
  }

  const empty = !items.length;
  return (
    <div className="sh" ref={root}>
      <div className="sh-scroll">
        {empty ? (
          <div className="sh-empty">
            <EmptyShelfArt />
            <b className="sh-h">{owner ? "Muestra tus intereses" : "Todavía no sumó sus intereses"}</b>
            <span className="sh-sub">{owner ? "Tus juegos, películas, series, anime y libros favoritos, para que te conozcan de un vistazo." : "Vuelve más adelante."}</span>
            {owner && <KindPicker shelf={shelf} onPick={setAdding} />}
          </div>
        ) : (
          <>
            {tab === "all" && tops.length > 1 && (
              <section className="sh-hero" aria-label="Favoritos">
                <div className="sh-hero__head"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={CROWN} /></svg>Favoritos</div>
                <div className="sh-top5" style={{ ["--n" as string]: tops.length }}>
                  {tops.map(it => (
                    <button key={it.s + it.id} type="button" className="sh-top5__it" onClick={() => setOpen(it)} aria-label={`${it.t}, ${KIND[it.k].chip}`}>
                      <Cover it={it} />
                      <span className="sh-top5__k" style={{ ["--k" as string]: KIND[it.k].c }}><i />{KIND[it.k].chip}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {kinds.length > 1 && (
              <div className="sh-chips" role="tablist" aria-label="Categorías">
                <button type="button" role="tab" aria-selected={tab === "all"} className="sh-chip sh-chip--all" onClick={() => setTab("all")}>Todo</button>
                {kinds.map(k => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} className="sh-chip" style={{ ["--k" as string]: KIND[k].c }} onClick={() => setTab(k)}>
                    <G d={KIND_PATH[k]} s={14} w={2.2} />{KIND[k].chip}
                  </button>
                ))}
              </div>
            )}
            {(tab === "all" ? kinds : [tab]).map(k => {
              const list = byKind(shelf, k);
              if (!list.length && !owner) return null;
              return (
                <section key={k} className={`sh-row${tab !== "all" ? " sh-row--one" : ""}`}>
                  <header className="sh-label" style={{ ["--k" as string]: KIND[k].c }}>
                    <span className="sh-label__ic"><G d={KIND_PATH[k]} s={14} w={2} /></span>
                    <span className="sh-label__t">{KIND[k].title}</span><em>{list.length}/{MAX_PER_KIND}</em>
                    {tab === "all" && list.length > 0 && <button type="button" className="sh-more" onClick={() => setTab(k)} aria-label={`Ver todo: ${KIND[k].title}`}>Ver todo<G d={CHEV} s={13} w={2.4} /></button>}
                  </header>
                  <div className={`sh-shelf${tab !== "all" ? " sh-shelf--grid" : ""}${edit ? " sh-shelf--edit" : ""}`}>
                    {list.map((it, i) => (
                      <div key={it.s + it.id} className="sh-item">
                        <button type="button" className="sh-item__btn" onClick={() => (edit ? save(makeTop(shelf, it)) : setOpen(it))}
                          aria-label={edit ? `${it.t}: hacerlo mi favorito` : it.t}>
                          <Cover it={it} fave={i === 0} />
                          <span className="sh-item__t" data-no-i18n="">{it.t}</span>
                        </button>
                        {edit && <button type="button" className="sh-x" aria-label={`Quitar ${it.t}`} onClick={() => save(removeItem(shelf, it))}><G d={CLOSE} s={12} w={3} /></button>}
                      </div>
                    ))}
                    {owner && !edit && list.length < MAX_PER_KIND && (
                      <div className="sh-item">
                        <button type="button" className="sh-item__btn sh-slot" style={{ ["--k" as string]: KIND[k].c }} onClick={() => setAdding(k)} aria-label={`Agregar ${KIND[k].one}`}>
                          <span className="sh-cover sh-cover--slot"><G d={PLUS} s={20} w={2.2} /></span>
                          <span className="sh-item__t sh-item__t--dim">Agregar</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {tab === "all" && <div className="sh-plank" aria-hidden="true" />}
                </section>
              );
            })}
          </>
        )}
      </div>
      {owner && !empty && (
        <div className="sh-foot">
          {edit && <span className="sh-foot__tip">Toca una portada para que sea la primera de su repisa</span>}
          <button type="button" className={`sh-btn${edit ? " sh-btn--on" : ""}`} onClick={() => setEdit(e => !e)} aria-pressed={edit}>{edit ? "Listo" : "Ordenar"}</button>
          {!edit && <button type="button" className="sh-btn sh-btn--go" onClick={() => (tab === "all" ? setPick(true) : setAdding(tab))}><G d={PLUS} s={16} w={2.4} />Agregar</button>}
        </div>
      )}
      {open && <TradingCard it={open} owner={owner} fave={byKind(shelf, open.k)[0] && sameItem(byKind(shelf, open.k)[0], open)}
        onClose={() => setOpen(null)} onFave={() => { save(makeTop(shelf, open)); setOpen(null); }} onRemove={() => { save(removeItem(shelf, open)); setOpen(null); }} />}
      {toast && <div className="sh-toast" role="status">{toast}</div>}
    </div>
  );
}

/** «¿Qué quieres sumar?»: 5 stickers grandes. */
function KindPicker({ shelf, onPick }: { shelf: Shelf | undefined; onPick: (k: ShelfKind) => void }) {
  return (
    <div className="sh-kinds">
      {SHELF_KINDS.map(k => {
        const n = byKind(shelf, k).length;
        return (
          <button key={k} type="button" className="sh-kind" style={{ ["--k" as string]: KIND[k].c }} onClick={() => onPick(k)}>
            <span className="sh-kind__ic"><G d={KIND_PATH[k]} s={20} w={2} /></span>
            <span className="sh-kind__txt"><b>{KIND[k].title}</b><span>{KIND[k].ask}</span></span>
            <span className="sh-kind__n">{n}/{MAX_PER_KIND}</span>
            <G d={CHEV} s={16} w={2.2} />
          </button>
        );
      })}
    </div>
  );
}

/** La ficha: una carta coleccionable con la banda de color de su categoría. */
function TradingCard({ it, owner, fave, onClose, onFave, onRemove }: { it: ShelfItem; owner: boolean; fave: boolean; onClose: () => void; onFave: () => void; onRemove: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { close.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="sh-detail" role="dialog" aria-modal="true" aria-label={it.t} onClick={onClose}>
      <div className="sh-card" style={{ ["--k" as string]: KIND[it.k].c }} onClick={e => e.stopPropagation()}>
        <button ref={close} type="button" className="sh-round sh-card__close" aria-label="Cerrar" onClick={onClose}><G d={CLOSE} s={14} w={2.8} /></button>
        <div className="sh-card__art"><Cover it={it} fave={fave} /></div>
        <div className="sh-card__band"><G d={KIND_PATH[it.k]} s={14} w={2.2} />{KIND[it.k].chip}{fave && <span className="sh-card__fav">Favorito</span>}</div>
        <b className="sh-card__t" data-no-i18n="">{it.t}</b>
        <span className="sh-card__m" data-no-i18n="">{[it.y, it.by].filter(Boolean).join(" · ")}</span>
        <div className="sh-card__row">
          <a className="sh-btn sh-btn--ink" href={itemHref(it)} target="_blank" rel="noopener noreferrer" aria-label={`Ver en ${SRC_LABEL[it.s]}`}><G d={OUT} s={14} w={2.4} />{owner ? "Ver" : `Ver en ${SRC_LABEL[it.s]}`}</a>
          {owner && !fave && <button type="button" className="sh-btn sh-btn--ink" onClick={onFave} aria-label="Hacerlo mi favorito"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={CROWN} /></svg>Favorito</button>}
          {owner && <button type="button" className="sh-btn sh-btn--ink" onClick={onRemove}>Quitar</button>}
        </div>
      </div>
    </div>
  );
}

/** Una repisa vacía dibujada a mano. */
function EmptyShelfArt() {
  return (
    <svg className="sh-empty__art" width="150" height="96" viewBox="0 0 150 96" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 80h130" /><path d="M18 80v8M132 80v8" strokeWidth="2" />
      <rect x="30" y="36" width="24" height="40" rx="3" strokeDasharray="3 4" strokeWidth="1.6" />
      <rect x="63" y="30" width="24" height="46" rx="3" strokeWidth="1.6" />
      <rect x="96" y="36" width="24" height="40" rx="3" strokeDasharray="3 4" strokeWidth="1.6" />
      <path d="M75 47v12M69 53h12" strokeWidth="1.8" />
    </svg>
  );
}

// ── Buscador ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function ShelfAdd({ kind, shelf, onKind, onBack, onToggle, demo, toast }: {
  kind: ShelfKind; shelf: Shelf | undefined; onKind: (k: ShelfKind) => void; onBack: () => void; onToggle: (h: Hit) => void;
  /** Banco de prueba: búsqueda y resultados fijos (sin red). */
  demo?: { q: string; hits: Hit[] }; toast?: string | null;
}) {
  const [q, setQ] = useState(demo?.q ?? "");
  const [hits, setHits] = useState<Hit[] | null>(demo?.hits ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [popped, setPopped] = useState<string | null>(null);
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
    <div className="sh sh--add" ref={root} style={{ ["--k" as string]: KIND[kind].c }}>
      <div className="sh-top">
        <button type="button" className="sh-round" onClick={onBack} aria-label="Volver"><G d={BACK} s={18} w={2.4} /></button>
        <div className="sh-chips sh-chips--tight" role="tablist" aria-label="Qué buscas">
          {SHELF_KINDS.map(k => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className="sh-chip" style={{ ["--k" as string]: KIND[k].c }} onClick={() => onKind(k)} aria-label={KIND[k].chip}>
              <G d={KIND_PATH[k]} s={14} w={2.2} /><span className="sh-chip__txt">{KIND[k].chip}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="sh-search">
        <G d={SEARCH} s={18} w={2.4} />
        <input ref={inp} value={q} onChange={e => setQ(e.target.value)} placeholder={`Escribe el nombre de tu ${KIND[kind].one}`} aria-label={`Buscar ${KIND[kind].one}`} enterKeyHint="search" />
        {q && <button type="button" className="sh-round sh-round--sm" onClick={() => setQ("")} aria-label="Borrar"><G d={CLOSE} s={12} w={2.8} /></button>}
      </label>
      <div className="sh-meter">
        <span className="sh-meter__bar" aria-hidden="true"><i style={{ width: `${(mine.length / MAX_PER_KIND) * 100}%` }} /></span>
        <em>{full ? `Repisa llena (${MAX_PER_KIND}/${MAX_PER_KIND}): quita una para sumar otra` : `${mine.length} de ${MAX_PER_KIND} en tu repisa`}</em>
      </div>
      <div className="sh-scroll">
        {busy && <div className="sh-hint"><span className="sh-spin" aria-hidden="true" />Buscando…</div>}
        {err && <div className="sh-hint">No se pudo buscar. Prueba de nuevo.</div>}
        {!busy && hits && !hits.length && <div className="sh-hint">Sin resultados. Prueba con otro nombre.</div>}
        {!hits && !busy && <div className="sh-hint">Escribe al menos 2 letras para buscar.</div>}
        {hits && hits.map(h => {
          const key = h.s + h.id, on = has.has(key);
          return (
            <button key={key} type="button" className={`sh-hit${on ? " sh-hit--on" : ""}${popped === key ? " sh-hit--pop" : ""}`} disabled={!on && full}
              aria-pressed={on} onClick={() => { if (!on) setPopped(key); onToggle(h); }}>
              <Cover it={h} />
              <span className="sh-hit__txt"><b data-no-i18n="">{h.t}</b><span data-no-i18n="">{[h.y, h.by].filter(Boolean).join(" · ")}</span></span>
              <span className="sh-hit__btn" aria-hidden="true"><G d={on ? CHECK : PLUS} s={18} w={3} /></span>
            </button>
          );
        })}
      </div>
      <div className="sh-attr">{`Datos de ${SOURCE_OF[kind]}`}</div>
      {toast && <div className="sh-toast" role="status">{toast}</div>}
    </div>
  );
}

// ── Widget del Inicio ───────────────────────────────────────────────────────────────────────────────────────────────
/** El favorito de cada categoría en fila, sobre una repisa, del tamaño del lugar. */
export function ShelfWidget({ shelf, w, h, own }: { shelf: Shelf | undefined; w: number; h: number; own?: boolean }) {
  const items = shelf?.items ?? [];
  const tops = SHELF_KINDS.map(k => items.find(i => i.k === k)).filter((x): x is ShelfItem => !!x);
  const list = tops.length >= 2 ? tops : items.slice(0, 5);
  if (!list.length) return (
    <span className="sh-w sh-w--empty"><G d={SHELF_ICON} s={24} w={1.8} /><span>{own ? "Suma tus intereses" : "Sin intereses"}</span></span>
  );
  const gap = 6, ch = Math.max(40, Math.min(h * 0.62, 140)), cw = ch / 1.5;
  const n = Math.max(1, Math.min(list.length, Math.floor((w - 32 + gap) / (cw + gap)) || 1));
  return (
    <span className="sh-w">
      <span className="sh-w__row" style={{ gap, height: ch }}>
        {list.slice(0, n).map(it => <span key={it.s + it.id} className="sh-w__it" style={{ width: cw, height: ch }}><Cover it={it} /></span>)}
      </span>
      <span className="sh-w__plank" style={{ width: n * cw + (n - 1) * gap + 12 }} />
    </span>
  );
}
