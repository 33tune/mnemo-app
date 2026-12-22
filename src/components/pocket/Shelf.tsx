"use client";
/**
 * Vitrina v2 (maqueta 2026-12-22, «más divertida»): la app del dorso, su widget del Inicio y el buscador.
 * Look de stickers de myLand: cada categoría con su color y borde de tinta (se leen igual sobre cualquier tema), títulos
 * en Grandstander y notas a mano en Caveat (las letras de ventas, ya declaradas en layout.tsx). Las portadas quedan un
 * poco torcidas, como figuritas pegadas; al pasar o tocar se enderezan. «Mis 5 de siempre» = el favorito de cada
 * categoría en abanico. Sumar = elegir qué (5 botones grandes) y buscar. Todo respeta prefers-reduced-motion.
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
  game: { c: "#C6FF3A", chip: "Juegos", title: "Juegos que me robaron horas", ask: "¿cuál te robó el sueño?", one: "juego" },
  movie: { c: "#FF9EB1", chip: "Pelis", title: "Pelis que vería mil veces", ask: "¿cuál verías otra vez?", one: "peli" },
  show: { c: "#8FD3FF", chip: "Series", title: "Series para maratonear", ask: "¿cuál te comiste en un finde?", one: "serie" },
  anime: { c: "#D9C2FF", chip: "Anime", title: "Anime de mi corazón", ask: "¿cuál te hizo llorar?", one: "anime" },
  book: { c: "#FFE066", chip: "Libros", title: "Libros que me cambiaron", ask: "¿cuál no pudiste soltar?", one: "libro" },
};
const G = ({ d, s = 16, w = 1.8 }: { d: string; s?: number; w?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const CROWN = "M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z";
const PLUS = "M12 5v14M5 12h14", CLOSE = "M6 6l12 12M18 6L6 18", SEARCH = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", BACK = "M15 5l-7 7 7 7", OUT = "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5", CHECK = "M5 12.5l4.5 4.5L19 7.5";
/** Una flechita dibujada a mano (para las notas en Caveat). */
const SQUIGGLE = "M2 14c4-6 8 4 12-2s6-6 8-4M18 4l4 4-5 1";

/** Inclinación de figurita: siempre la misma para cada portada (no salta al volver a dibujar). */
const tilt = (key: string, max = 3) => { let h = 7; for (const c of key) h = (h * 33 + c.charCodeAt(0)) % 1000; return ((h / 1000) * 2 - 1) * max; };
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
      {fave && <span className="sh-fave" aria-label="Favorito"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={CROWN} /></svg></span>}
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
          if (!on) setToast(`¡Sumado a ${KIND[h.k].chip}!`);
        }} toast={toast} />
    );
  }
  if (owner && pick) {
    return (
      <div className="sh" ref={root}>
        <div className="sh-top"><button type="button" className="sh-round" onClick={() => setPick(false)} aria-label="Volver"><G d={BACK} s={18} w={2.4} /></button>
          <h3 className="sh-h">¿Qué quieres sumar?</h3></div>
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
            <b className="sh-h">{owner ? "Tu vitrina está vacía" : "Todavía no armó su vitrina"}</b>
            <span className="sh-hand">{owner ? "…por ahora. ¿Con qué arrancamos?" : "vuelve pronto"}</span>
            {owner && <KindPicker shelf={shelf} onPick={setAdding} />}
          </div>
        ) : (
          <>
            {tab === "all" && tops.length > 1 && (
              <div className="sh-hero">
                <span className="sh-hand sh-hero__note">mis {tops.length} de siempre <G d={SQUIGGLE} s={22} w={1.8} /></span>
                <div className="sh-fan" style={{ ["--n" as string]: tops.length }}>
                  {tops.map((it, i) => (
                    <button key={it.s + it.id} type="button" className="sh-fan__card" style={{ ["--i" as string]: i - (tops.length - 1) / 2 }} onClick={() => setOpen(it)} aria-label={`${it.t}, ${KIND[it.k].chip}`}>
                      <Cover it={it} />
                    </button>
                  ))}
                </div>
              </div>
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
                  <header className="sh-label" style={{ ["--k" as string]: KIND[k].c, ["--t" as string]: `${tilt(k, 2.2)}deg` }}>
                    <G d={KIND_PATH[k]} s={15} w={2.2} /><span>{KIND[k].title}</span><em>{list.length}</em>
                  </header>
                  <div className={`sh-shelf${tab !== "all" ? " sh-shelf--grid" : ""}${edit ? " sh-shelf--edit" : ""}`}>
                    {list.map((it, i) => (
                      <div key={it.s + it.id} className="sh-item" style={{ ["--t" as string]: `${tilt(it.id + it.t)}deg` }}>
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
                        <button type="button" className="sh-item__btn sh-slot" style={{ ["--k" as string]: KIND[k].c }} onClick={() => setAdding(k)} aria-label={`Sumar ${KIND[k].one}`}>
                          <span className="sh-cover sh-cover--slot"><G d={PLUS} s={22} w={2.6} /></span>
                          <span className="sh-item__t sh-hand">¿y cuál más?</span>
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
          {edit && <span className="sh-hand sh-foot__tip">toca una para hacerla tu favorita</span>}
          <button type="button" className={`sh-btn${edit ? " sh-btn--on" : ""}`} onClick={() => setEdit(e => !e)} aria-pressed={edit}>{edit ? "Listo" : "Ordenar"}</button>
          {!edit && <button type="button" className="sh-btn sh-btn--go" onClick={() => (tab === "all" ? setPick(true) : setAdding(tab))}><G d={PLUS} s={16} w={2.8} />Sumar favorito</button>}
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
          <button key={k} type="button" className="sh-kind" style={{ ["--k" as string]: KIND[k].c, ["--t" as string]: `${tilt(k, 1.6)}deg` }} onClick={() => onPick(k)}>
            <span className="sh-kind__ic"><G d={KIND_PATH[k]} s={26} w={2} /></span>
            <b>{KIND[k].chip}</b>
            <span className="sh-kind__ask">{KIND[k].ask}</span>
            {n > 0 && <span className="sh-kind__n">{n}/{MAX_PER_KIND}</span>}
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
        <div className="sh-card__band"><G d={KIND_PATH[it.k]} s={14} w={2.2} />{KIND[it.k].chip}{fave && <span className="sh-card__fav">mi favorito</span>}</div>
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
    <svg className="sh-empty__art" width="150" height="96" viewBox="0 0 150 96" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 78c40-3 94 2 134-1" /><path d="M14 80l-2 12M136 79l2 12" />
      <rect x="30" y="34" width="22" height="42" rx="3" transform="rotate(-6 41 55)" strokeDasharray="4 5" />
      <rect x="62" y="28" width="24" height="48" rx="3" strokeDasharray="4 5" />
      <rect x="96" y="38" width="20" height="38" rx="3" transform="rotate(7 106 57)" strokeDasharray="4 5" />
      <path d="M118 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM24 10l1.4 3.4 3.4 1.4-3.4 1.4L24 19.6l-1.4-3.4-3.4-1.4 3.4-1.4z" strokeWidth="1.8" />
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
      <div className="sh-meter" aria-label={`${mine.length} de ${MAX_PER_KIND} en tu vitrina`}>
        {Array.from({ length: MAX_PER_KIND }, (_, i) => <span key={i} className={i < mine.length ? "on" : ""} />)}
        <em>{full ? "¡llena! quita una para sumar otra" : `${MAX_PER_KIND - mine.length} lugares libres`}</em>
      </div>
      <div className="sh-scroll">
        {busy && <div className="sh-hint"><span className="sh-dots" aria-hidden="true"><i /><i /><i /></span>Buscando…</div>}
        {err && <div className="sh-hint">Uy, no se pudo buscar. Prueba de nuevo.</div>}
        {!busy && hits && !hits.length && <div className="sh-hint">Nada con ese nombre. ¿Probamos de otra forma?</div>}
        {!hits && !busy && <div className="sh-hint sh-hand">{KIND[kind].ask}</div>}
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
      <div className="sh-attr">Datos de {SOURCE_OF[kind]}</div>
      {toast && <div className="sh-toast" role="status">{toast}</div>}
    </div>
  );
}

// ── Widget del Inicio ───────────────────────────────────────────────────────────────────────────────────────────────
/** El favorito de cada categoría en abanico (como cartas en la mano), del tamaño del lugar. */
export function ShelfWidget({ shelf, w, h, own }: { shelf: Shelf | undefined; w: number; h: number; own?: boolean }) {
  const items = shelf?.items ?? [];
  const tops = SHELF_KINDS.map(k => items.find(i => i.k === k)).filter((x): x is ShelfItem => !!x);
  const list = tops.length >= 2 ? tops : items.slice(0, 5);
  if (!list.length) return (
    <span className="sh-w sh-w--empty"><G d={SHELF_ICON} s={24} w={1.8} /><span className="sh-hand">{own ? "arma tu vitrina" : "vitrina vacía"}</span></span>
  );
  const ch = Math.max(44, Math.min(h - 22, 150)), cw = ch / 1.5;
  const n = Math.max(1, Math.min(list.length, Math.floor((w - 16) / (cw * 0.62)) || 1));
  const shown = list.slice(0, n), step = Math.min(cw * 0.7, (w - 16 - cw) / Math.max(1, n - 1));
  return (
    <span className="sh-w">
      <span className="sh-w__fan" style={{ width: cw + step * (n - 1), height: ch }}>
        {shown.map((it, i) => {
          const mid = (n - 1) / 2, d = i - mid;
          return (
            <span key={it.s + it.id} className="sh-w__it" style={{ width: cw, height: ch, left: i * step, zIndex: 10 - Math.round(Math.abs(d)), transform: `translateY(${Math.abs(d) * 4}px) rotate(${d * 7}deg)` }}>
              <Cover it={it} />
            </span>
          );
        })}
      </span>
    </span>
  );
}
