"use client";
/**
 * Comunidad (2026-11-28, pedido del usuario: "métricas sobre lo que repostea la
 * gente y cómo usan estas funciones"): Fragmentos / reposts / descargas, the
 * Feed and En vivo — from admin_community_stats().
 */
import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { C, Box, Stat, Loading, grid, fmtN, chip, ago } from "./adminUi";

type Stats = {
  reposts_resource_24h: number; reposts_resource_7d: number; reposts_post_24h: number; reposts_post_7d: number; reposters_7d: number; reposts_total: number;
  rlikes_7d: number; rcomments_7d: number; downloads_total: number; locked_owners: number; hidden_owners: number; presence_hidden: number; live_now: number;
  events_7d: Record<string, number>; users_7d: Record<string, number>;
  by_day: { day: string; reposts: number; opens: number; feed: number; downloads: number }[];
  top_resources: { handle: string | null; src: string | null; reposts: number }[];
  top_reposters: { handle: string | null; reposts: number }[];
};

export default function AdminCommunity() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => createClient().rpc("admin_community_stats").then(({ data, error }) => { if (error) setErr(error.message); else setS(data as Stats); });
  useEffect(() => { load(); }, []);
  if (!s) return <Loading err={err} />;
  const ev = (k: string) => s.events_7d?.[k] ?? 0;
  const us = (k: string) => s.users_7d?.[k] ?? 0;
  const max = Math.max(1, ...s.by_day.map(d => Math.max(d.reposts, d.opens, d.feed, d.downloads)));
  const bars: [keyof Stats["by_day"][number], string, string][] = [["opens", "Recursos abiertos", "#7aa7ff"], ["reposts", "Reposts", "#ff4f94"], ["downloads", "Descargas", "#5fe39a"], ["feed", "Feed abierto", "#ffd60a"]];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={grid(170)}>
        <Stat label="En vivo ahora" value={s.live_now} hint={`${fmtN(s.presence_hidden)} ocultan su conexión`} />
        <Stat label="Reposts de recursos" value={s.reposts_resource_7d} hint={`7 días · ${fmtN(s.reposts_resource_24h)} en 24 h`} />
        <Stat label="Reposts de posts" value={s.reposts_post_7d} hint={`7 días · ${fmtN(s.reposts_post_24h)} en 24 h`} />
        <Stat label="Personas que repostean" value={s.reposters_7d} hint={`7 días · ${fmtN(s.reposts_total)} reposts en total`} />
        <Stat label="Descargas" value={s.downloads_total} hint={`en total · ${fmtN(ev("resource_download"))} en 7 días (${fmtN(us("resource_download"))} personas)`} />
        <Stat label="Recursos abiertos" value={ev("resource_open")} hint={`7 días · ${fmtN(us("resource_open"))} personas`} />
        <Stat label="Me gusta / comentarios en recursos" value={`${fmtN(s.rlikes_7d)} / ${fmtN(s.rcomments_7d)}`} hint="7 días" />
        <Stat label="Feed abierto" value={ev("feed_open")} hint={`7 días · ${fmtN(us("feed_open"))} personas · ${fmtN(ev("feed_refresh"))} actualizaciones`} />
        <Stat label="Publicado desde el Feed" value={ev("feed_post")} hint={`7 días · ${fmtN(ev("feed_reply"))} respuestas desde el Feed / reposts`} />
        <Stat label="Pestaña En vivo" value={ev("live_open")} hint={`7 días · ${fmtN(us("live_open"))} personas`} />
        <Stat label="Descargas bloqueadas" value={s.locked_owners} hint={`dueños con "Ninguna" · ${fmtN(s.hidden_owners)} ocultan sus recursos`} />
      </div>

      <Box title="Últimos 14 días">
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 10, fontSize: 12.5, color: C.dim }}>
          {bars.map(([, l, c]) => <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c }} />{l}</span>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${s.by_day.length}, 1fr)`, gap: 6, alignItems: "end", height: 150 }}>
          {s.by_day.map(d => (
            <div key={d.day} title={`${d.day}: ${d.opens} abiertos · ${d.reposts} reposts · ${d.downloads} descargas · ${d.feed} feed`} style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 3, height: "100%" }}>
              <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 2 }}>
                {bars.map(([k, , c]) => <div key={k} style={{ flex: 1, height: `${(Number(d[k]) / max) * 100}%`, minHeight: Number(d[k]) ? 2 : 0, background: c, borderRadius: 2 }} />)}
              </div>
              <span style={{ fontSize: 10, color: C.dim, textAlign: "center" }}>{d.day.slice(8)}</span>
            </div>
          ))}
        </div>
      </Box>

      <div style={grid(320)}>
        <Box title="Recursos más reposteados">
          {s.top_resources.length === 0 && <span style={{ color: C.dim }}>Todavía nada.</span>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: 10 }}>
            {s.top_resources.map((r, i) => (
              <div key={i} style={{ fontSize: 12, color: C.dim }}>
                {r.src && <img src={r.src} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", borderRadius: 8, background: "#222" }} />}
                <div>{r.handle ? `@${r.handle}` : "?"} · {fmtN(r.reposts)}</div>
              </div>
            ))}
          </div>
        </Box>
        <Box title="Quiénes más repostean">
          {s.top_reposters.length === 0 && <span style={{ color: C.dim }}>Todavía nada.</span>}
          {s.top_reposters.map((r, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: `1px solid ${C.line}` }}>
              <span>{r.handle ? `@${r.handle}` : "?"}</span><span style={{ color: C.dim }}>{fmtN(r.reposts)}</span>
            </div>
          ))}
        </Box>
      </div>
      <Pictures />
    </div>
  );
}

// ── Imágenes (2026-11-28, pedido del usuario: "ver lo que repostean en imágenes"):
// the latest picture reposts (who → whose), the most reposted of the week, the
// posts with a fragment and the Feed's reach.
type Rep = { at: string; who: string | null; owner: string | null; owner_id: string; rkey: string; src: string; ok: boolean };
type Top = { owner: string | null; owner_id: string; rkey: string; src: string; reposts: number; likes: number; views: number };
type Att = { at: string; who: string | null; body: string; owner: string | null; src: string | null };
type Reach = { posts_7d: number; reached: number; trial_done: number; avg_views: number; median_views: number; views_7d: number; viewers_7d: number };
const thumb = (src: string) => `/api/thumb?anim=1&w=240&u=${encodeURIComponent(src)}`;
function Pic({ src, ok }: { src: string | null; ok: boolean }) {
  return ok && src
    ? <img src={thumb(src)} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "contain", borderRadius: 8, background: "#1b1b1f", display: "block" }} />
    : <div style={{ width: "100%", aspectRatio: "1", borderRadius: 8, background: "#1b1b1f", display: "grid", placeItems: "center", color: C.dim, fontSize: 11 }}>Imagen borrada</div>;
}
function Pictures() {
  const [reps, setReps] = useState<Rep[] | null>(null);
  const [top, setTop] = useState<Top[] | null>(null);
  const [att, setAtt] = useState<Att[] | null>(null);
  const [reach, setReach] = useState<Reach | null>(null);
  const [days, setDays] = useState(7);
  useEffect(() => {
    const sb = createClient();
    sb.rpc("admin_resource_reposts", { p_limit: 60 }).then(({ data }) => setReps((data ?? []) as Rep[]));
    sb.rpc("admin_attach_posts", { p_limit: 40 }).then(({ data }) => setAtt((data ?? []) as Att[]));
    sb.rpc("admin_feed_reach").then(({ data }) => setReach(data as Reach));
  }, []);
  useEffect(() => { createClient().rpc("admin_top_resources", { p_days: days, p_limit: 24 }).then(({ data }) => setTop((data ?? []) as Top[])); }, [days]);
  return (
    <>
      {reach && (
        <div style={grid(170)}>
          <Stat label="Posts (7 días)" value={reach.posts_7d} hint={`${fmtN(reach.reached)} los vio alguien en el Feed`} />
          <Stat label="Vistas por post" value={reach.avg_views ?? 0} hint={`mediana ${fmtN(reach.median_views ?? 0)} · ${fmtN(reach.trial_done)} pasaron la vuelta de prueba (20)`} />
          <Stat label="Vistas en el Feed" value={reach.views_7d} hint={`7 días · ${fmtN(reach.viewers_7d)} personas`} />
        </div>
      )}
      <Box title="Imágenes más reposteadas" right={
        <span style={{ display: "flex", gap: 6 }}>{[1, 7, 30].map(d => <button key={d} type="button" onClick={() => setDays(d)} style={chip(days === d)}>{d === 1 ? "24 h" : `${d} días`}</button>)}</span>}>
        {top && top.length === 0 && <span style={{ color: C.dim }}>Todavía nada.</span>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 12 }}>
          {(top ?? []).map((r, i) => (
            <a key={i} href={r.owner ? `/${r.owner}` : undefined} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: C.dim, textDecoration: "none" }}>
              <Pic src={r.src} ok />
              <div style={{ color: C.text, marginTop: 4 }}>@{r.owner ?? "?"}</div>
              <div>{fmtN(r.reposts)} reposts · {fmtN(r.likes)} me gusta · {fmtN(r.views)} vistas</div>
            </a>
          ))}
        </div>
      </Box>
      <Box title="Últimos reposts de imágenes">
        {reps && reps.length === 0 && <span style={{ color: C.dim }}>Todavía nada.</span>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 12 }}>
          {(reps ?? []).map((r, i) => (
            <div key={i} style={{ fontSize: 12, color: C.dim }}>
              <Pic src={r.src} ok={r.ok} />
              <div style={{ color: C.text, marginTop: 4 }}>@{r.who ?? "?"}</div>
              <div>de @{r.owner ?? "?"} · {ago(r.at)}</div>
            </div>
          ))}
        </div>
      </Box>
      <Box title="Posts con imagen">
        {att && att.length === 0 && <span style={{ color: C.dim }}>Todavía nada.</span>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
          {(att ?? []).map((r, i) => (
            <div key={i} style={{ fontSize: 12, color: C.dim }}>
              <Pic src={r.src} ok={!!r.src} />
              <div style={{ color: C.text, marginTop: 4 }}>@{r.who ?? "?"}{r.owner && r.owner !== r.who ? ` · de @${r.owner}` : ""}</div>
              {r.body && <div style={{ color: C.text, opacity: 0.8 }}>{r.body.slice(0, 80)}</div>}
              <div>{ago(r.at)}</div>
            </div>
          ))}
        </div>
      </Box>
    </>
  );
}
