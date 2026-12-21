"use client";
/**
 * PROTOTIPO: el Top 10 de cards para la landing, con lo mismo que Explorar: la lista de /api/explore (Más visitadas o
 * Con holo, ya rankeada y guardada 2 min en el caché de Next) y la celda ExploreThumb (la foto de la card, marco Pro e
 * insignia). Cuidado de Storage: son las fotos chicas de Explorar (~36 KB cada una, lazy) y no pide nada hasta que la
 * sección está cerca de la pantalla.
 */
import React, { useEffect, useRef, useState } from "react";
import ExploreThumb, { type ExploreItem } from "@/components/explore/ExploreThumb";
import { proList } from "@/lib/pro";

type Tab = "visitadas" | "holo";
const TABS: { id: Tab; label: string }[] = [{ id: "visitadas", label: "Más visitadas" }, { id: "holo", label: "Con holo" }];

export function TopCards({ onClaim }: { onClaim: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [tab, setTab] = useState<Tab>("visitadas");
  const [items, setItems] = useState<ExploreItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let live = true;
    setItems(null); setFailed(false);
    Promise.all([fetch(`/api/explore?tab=${tab}&limit=10&seed=landing`).then(r => (r.ok ? r.json() : Promise.reject(r.status))), proList().catch(() => new Map())])
      .then(([j, pros]: [{ items?: ExploreItem[] }, Map<string, { tier: "pro" | "founder" }>]) => {
        if (!live) return;
        setItems((j.items ?? []).slice(0, 10).map(x => (pros.has(x.userId) ? { ...x, pro: pros.get(x.userId)!.tier } : x)));
      })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [near, tab]);

  return (
    <section ref={ref} className="px-top" aria-labelledby="px-top-h" data-no-i18n="">
      <div className="px-top__head">
        <div>
          <p className="px-kicker">Hecho en myLand</p>
          <h2 id="px-top-h" className="px-h2">Las cards más destacadas</h2>
          <p className="px-lead">Efectos, stickers y salas de gente real. Toca una para ver su perfil.</p>
        </div>
        <div className="px-seg" role="tablist" aria-label="Orden">
          {TABS.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div className="px-top__grid">
        {items === null && !failed && Array.from({ length: 10 }, (_, i) => <span key={i} className="px-top__skel ml-skel" aria-hidden />)}
        {items?.map((it, i) => (
          <div key={it.userId} className="px-top__cell">
            <span className="px-top__rank" aria-hidden>{i + 1}</span>
            <ExploreThumb item={it} canFavorite={false} onFavorite={() => {}} />
          </div>
        ))}
      </div>
      {failed && <p className="px-lead">No se pudieron cargar las cards (en local hace falta la conexión a Supabase).</p>}
      <div className="px-top__cta">
        <button type="button" className="px-btn px-btn--pink" onClick={onClaim}>Crear la mía gratis</button>
      </div>
    </section>
  );
}
