"use client";
/**
 * v6 Fase 3 (2026-12-07) — el aviso estilo Messenger de la compu: abajo a la
 * derecha, "@x acaba de conectarse · Visitar su sala" cuando un favorito se
 * conecta. Entra en 360 ms, queda 4 s, se pausa con el mouse encima. Mira
 * `live_now` cada 2 min (la primera vez solo toma nota de quién ya estaba).
 */
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useShortcuts } from "@/hooks/useShortcuts";
import type { Shortcut } from "@/lib/shortcuts";

export default function OnlineToast() {
  const sc = useShortcuts(true);
  const favRef = useRef<Map<string, Shortcut>>(new Map());
  favRef.current = new Map((sc.list ?? []).filter(s => !s.hidden).map(s => [s.userId, s]));
  const known = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<Shortcut[]>([]);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    let dead = false;
    const read = () => {
      if (document.hidden || !favRef.current.size) return;
      createClient().rpc("live_now", { p_limit: 300 }).then(({ data }) => {
        if (dead || !data) return;
        const now = new Set((data as { user_id: string }[]).map(r => r.user_id).filter(id => favRef.current.has(id)));
        const before = known.current;
        known.current = now;
        if (!before) return;
        const fresh = [...now].filter(id => !before.has(id)).map(id => favRef.current.get(id)!).filter(Boolean);
        if (fresh.length) setQueue(q => [...q, ...fresh].slice(-3));
      }, () => undefined);
    };
    const first = window.setTimeout(read, 4000);
    const iv = window.setInterval(read, 120_000);
    return () => { dead = true; window.clearTimeout(first); window.clearInterval(iv); };
  }, []);

  const cur = queue[0];
  useEffect(() => {
    if (!cur || hover) return;
    const t = window.setTimeout(() => setQueue(q => q.slice(1)), 4360);
    return () => window.clearTimeout(t);
  }, [cur, hover]);

  if (!cur) return null;
  return (
    <div key={cur.userId} className="v6-toast" data-mnemo-ui="" data-export-skip="" role="status"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="v6-toast__bar">
        <span>myLand</span>
        <button type="button" className="v6-aero__close" aria-label="Cerrar" onClick={() => setQueue(q => q.slice(1))} />
      </div>
      <div className="v6-toast__body">
        <span className="v6-toast__av" style={{ borderRadius: cur.pfpRadius, background: cur.bg, color: cur.nameColor }}>
          {cur.photo ? <img src={cur.photo} alt="" /> : (cur.name || cur.handle).slice(0, 1).toUpperCase()}
        </span>
        <div className="v6-toast__txt">
          <b data-no-i18n="">@{cur.handle}</b>
          <span>acaba de conectarse</span>
          <a href={`/${cur.handle}`} target="_blank" rel="noopener noreferrer">Visitar su sala</a>
        </div>
      </div>
    </div>
  );
}
