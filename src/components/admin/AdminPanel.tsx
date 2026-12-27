"use client";
/**
 * The owner's panel (/admin, 2026-11-07): Resumen (own metrics), Usuarios
 * (search; ban / unban, delete, rename, delete the note), Reportes (the
 * "Reportar un error" messages) and Historial (what was done, by whom, when).
 * Everything goes through the admin_* functions, which check is_admin() in the
 * database themselves.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { C, FONT, STEP_LABEL, EVENT_LABEL, fmtN, fmtB, fmtD, ago, Box, Stat, grid, chip, btn, input, badge, cell, th, td, RevealImg, BanButton } from "./adminUi";
import { Live, Feed, Relations, Space, UserDetail } from "./AdminInsights";
import Retention from "./AdminRetention";
import AdminCommunity from "./AdminCommunity";
import AdminPayments from "./AdminPayments";

type Metrics = {
  totals: { users: number; real_profiles: number; banned: number; new_in_range: number; notes_active: number; favorites: number; views_in_range: number };
  active: { dau: number; wau: number; mau: number; dau_users: number; wau_users: number; mau_users: number };
  daily: { day: string; active: number; active_users: number; signups: number; views: number }[];
  funnel: { step: string; n: number }[];
  events: Record<string, number>;
  retention: { week: string; size: number; weeks: number[] }[];
  top_profiles: { handle: string; views: number }[];
  storage: { db: number; events: number; activity: number; files: number; file_count: number };
};
type UserRow = {
  user_id: string; handle: string | null; display_name: string | null; email: string | null; provider: string;
  created_at: string; last_sign_in_at: string | null; onboarding_completed: boolean | null;
  banned: boolean; ban_reason: string | null; views: number; favorites: number; has_note: boolean; total: number;
  verified?: boolean; verify_method?: string | null; verified_at?: string | null; posts?: number; files?: number;
};
type VerifyStats = {
  users: number; verified: number; unverified: number; new_24h: number; new_unverified_24h: number; verified_24h: number;
  by_method: Record<string, number>; posts_total: number; posts_24h: number; posts_others_24h: number; reports_open: number;
};
const METHOD_LABEL: Record<string, string> = { existing: "cuentas previas", otp: "con código", oauth: "con Google", magiclink: "con link", admin: "a mano", recovery: "recuperando clave" };
type Report = { id: number; created_at: string; handle: string | null; email: string | null; message: string; page: string | null; user_agent: string | null };
type Action = { id: number; at: string; action: string; target_handle: string | null; detail: Record<string, unknown> | null };

const ACTION_LABEL: Record<string, string> = { ban: "Baneó", unban: "Desbaneó", delete: "Eliminó", rename: "Renombró", delete_note: "Borró la nota de", verify: "Verificó a", unverify: "Quitó la verificación de" };

const ERR: Record<string, string> = {
  handle_taken: "Ese nombre ya lo tiene otra cuenta.", invalid_handle: "Nombre inválido: 3 a 20, minúsculas, números, _ o -.",
  cannot_ban_self: "No te puedes banear a ti mismo.", cannot_delete_self: "No te puedes eliminar a ti mismo.", cannot_delete_admin: "No se puede eliminar a un admin.",
  no_profile: "Esa cuenta no tiene perfil.", not_admin: "No eres admin.",
};
const errText = (m: string) => Object.entries(ERR).find(([k]) => m.includes(k))?.[1] ?? m;

type Tab = "resumen" | "pagos" | "retencion" | "comunidad" | "vivo" | "actividad" | "usuarios" | "muros" | "relaciones" | "espacio" | "reportes" | "historial";
const TABS: [Tab, string][] = [["resumen", "Resumen"], ["pagos", "Pagos"], ["retencion", "Retención"], ["comunidad", "Comunidad"], ["vivo", "En vivo"], ["actividad", "Actividad"], ["usuarios", "Usuarios"], ["muros", "Muros"],
  ["relaciones", "Favoritos y visitas"], ["espacio", "Espacio"], ["reportes", "Reportes"], ["historial", "Historial"]];

/** The section in the URL (#usuarios), so a reload keeps it. */
const tabFromHash = (): Tab => {
  if (typeof window === "undefined") return "resumen";
  const h = window.location.hash.slice(1);
  return (TABS.find(([t]) => t === h)?.[0]) ?? "resumen";
};

export default function AdminPanel() {
  const [tab, setTabState] = useState<Tab>("resumen");
  // MyLand OS (Etapa 6): desktop = 220 px sidebar; phone and narrow windows = chips on top.
  const [wide, setWide] = useState(true);
  useEffect(() => {
    setTabState(tabFromHash());
    const mq = window.matchMedia("(min-width: 900px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    const onHash = () => setTabState(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => { mq.removeEventListener("change", on); window.removeEventListener("hashchange", onHash); };
  }, []);
  const setTab = (t: Tab) => {
    setTabState(t);
    try { history.replaceState(null, "", `#${t}`); } catch { /* ignore */ }
    document.getElementById("ml-admin-main")?.scrollTo({ top: 0 });
  };
  useEffect(() => {
    const b = document.body; const prev = b.style.background;
    b.style.background = C.bg;
    return () => { b.style.background = prev; };
  }, []);
  // Phone: keep the current chip in view (e.g. a reload on #reportes).
  useEffect(() => {
    if (wide) return;
    document.querySelector<HTMLElement>("#ml-admin-chips [aria-current=page]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [tab, wide]);
  const title = TABS.find(([t]) => t === tab)?.[1] ?? "";
  const brand = (
    <a href="/dashboard" title="Volver a myLand" style={{ display: "flex", alignItems: "center", gap: 8, color: C.text, textDecoration: "none" }}>
      <img src="/logo.webp" alt="" width={26} height={26} style={{ borderRadius: 7 }} />
      <b style={{ font: `750 14.5px ${FONT}` }}>Admin</b>
    </a>
  );
  return (
    // Its own scroller: the app keeps html/body from scrolling (canvas pages).
    <div style={{ position: "fixed", inset: 0, display: "grid", gridTemplateColumns: wide ? "220px minmax(0, 1fr)" : "minmax(0, 1fr)", background: C.bg, color: C.text, fontFamily: FONT, fontSize: 14 }}>
      {wide && (
        <nav aria-label="Secciones del admin" style={{ height: "100%", overflowY: "auto", padding: "14px 10px", display: "flex", flexDirection: "column", gap: 2,
          background: C.side, boxShadow: `inset -1px 0 0 ${C.line}`, boxSizing: "border-box" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px 14px" }}>
            {brand}
            <span style={{ marginLeft: "auto", font: `600 10.5px ui-monospace, 'Geist Mono', monospace`, color: C.dim }}>solo tú</span>
          </div>
          {TABS.map(([t, label]) => (
            <button key={t} type="button" onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined} className="ml-admin-side"
              style={{ height: 38, padding: "0 10px", borderRadius: 10, border: "none", cursor: "pointer", display: "flex", alignItems: "center", textAlign: "left",
                font: `${tab === t ? 650 : 550} 13.5px ${FONT}`, color: tab === t ? C.text : C.dim, background: tab === t ? "rgba(255,255,255,.1)" : "transparent" }}>
              {label}
            </button>
          ))}
        </nav>
      )}
      <div id="ml-admin-main" style={{ minWidth: 0, overflowY: "auto" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: wide ? "22px 24px 64px" : "14px 14px 64px", display: "flex", flexDirection: "column", gap: 14 }}>
          {!wide && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {brand}
                <span style={{ marginLeft: "auto", font: `600 10.5px ui-monospace, 'Geist Mono', monospace`, color: C.dim }}>solo tú</span>
              </div>
              <nav id="ml-admin-chips" aria-label="Secciones del admin" style={{ display: "flex", gap: 6, overflowX: "auto", scrollbarWidth: "none", margin: "0 -14px", padding: "0 14px" }}>
                {TABS.map(([t, label]) => (
                  <button key={t} type="button" onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined}
                    style={{ flex: "none", height: 40, padding: "0 14px", borderRadius: 20, border: "none", cursor: "pointer", whiteSpace: "nowrap",
                      font: `${tab === t ? 650 : 550} 13.5px ${FONT}`, color: tab === t ? C.bg : C.text, background: tab === t ? C.text : "rgba(255,255,255,.07)" }}>
                    {label}
                  </button>
                ))}
              </nav>
            </>
          )}
          <h1 style={{ margin: 0, font: `750 24px ${FONT}`, letterSpacing: "-.02em" }}>{title}</h1>
          <div>
            {tab === "resumen" && <Summary />}
            {tab === "pagos" && <AdminPayments />}
            {tab === "retencion" && <Retention />}
            {tab === "comunidad" && <AdminCommunity />}
            {tab === "vivo" && <Live />}
            {tab === "actividad" && <Feed />}
            {tab === "relaciones" && <Relations />}
            {tab === "espacio" && <Space />}
            {tab === "usuarios" && <Users />}
            {tab === "muros" && <Walls />}
            {tab === "reportes" && <Reports />}
            {tab === "historial" && <History />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Summary() {
  const [days, setDays] = useState(30);
  const [m, setM] = useState<Metrics | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    setErr(null);
    createClient().rpc("admin_metrics", { p_days: days }).then(({ data, error }) => {
      if (!alive) return;
      if (error) setErr(error.message); else setM(data as Metrics);
    });
    return () => { alive = false; };
  }, [days, tick]);
  // 2026-11-30: the summary is computed every 3 h (admin_cache); this recalculates everything now (max once per 2 min).
  const refreshNow = () => {
    if (busy) return;
    setBusy(true);
    createClient().rpc("admin_cache_refresh_now").then(({ error }) => {
      setBusy(false);
      if (error) setErr(error.message); else setTick(t => t + 1);
    });
  };
  const at = (m as unknown as { _cached_at?: string } | null)?._cached_at;
  if (err) return <Box><span style={{ color: C.red }}>{err}</span></Box>;
  if (!m) return <Box><span style={{ color: C.dim }}>Cargando…</span></Box>;
  // 2026-11-30: computed in the background (admin_cache); none saved yet = say so instead of failing.
  if ((m as unknown as { _pending?: boolean })._pending || !Array.isArray(m.funnel)) return <Box><span style={{ color: C.dim }}>Calculando el resumen… vuelve en unos minutos.</span></Box>;
  const funnelTop = Math.max(1, ...m.funnel.map(f => f.n));
  const DB_LIMIT = 8e9, FILES_LIMIT = 100e9; // Supabase Pro (2026-11-27)
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <span style={{ color: C.dim, marginRight: 4 }}>Período:</span>
        {[7, 30, 90].map(d => (
          <button key={d} onClick={() => setDays(d)} style={chip(days === d)}>{d} días</button>
        ))}
        <span style={{ flex: 1 }} />
        {at && <span style={{ color: C.dim }}>Calculado {new Date(at).toLocaleString()}</span>}
        <button onClick={refreshNow} disabled={busy} style={chip(false)}>{busy ? "Calculando… (hasta 2 min)" : "Actualizar ahora"}</button>
      </div>
      <div style={grid(170)}>
        <Stat label="Cuentas" value={m.totals.users} hint={`${fmtN(m.totals.new_in_range)} nuevas en ${days} d`} />
        <Stat label="Activos hoy" value={m.active.dau} hint={`${fmtN(m.active.dau_users)} con sesión`} />
        <Stat label="Activos 7 días" value={m.active.wau} hint={`${fmtN(m.active.wau_users)} con sesión`} />
        <Stat label="Activos 30 días" value={m.active.mau} hint={`${fmtN(m.active.mau_users)} con sesión`} />
        <Stat label="Visitas a perfiles" value={m.totals.views_in_range} hint={`en ${days} d`} />
        <Stat label="Favoritos" value={m.totals.favorites} hint={`${fmtN(m.totals.notes_active)} notas activas`} />
      </div>
      <VerifySummary />
      <Box title="Por día">
        <DailyChart rows={m.daily} />
        <div style={{ display: "flex", gap: 16, marginTop: 10, color: C.dim, fontSize: 12, flexWrap: "wrap" }}>
          <Legend color={C.pink} label="Activos" /><Legend color={C.green} label="Registros" /><Legend color="rgba(242,238,246,.35)" label="Visitas a perfiles" />
          <span>Los activos se cuentan desde el 07/11/2026.</span>
        </div>
      </Box>
      <div style={grid(340)}>
        <Box title="Dónde abandonan" right={<span style={{ color: C.dim, fontSize: 12 }}>dispositivos distintos</span>}>
          <div style={{ display: "grid", gap: 8 }}>
            {m.funnel.map((f, i) => {
              const prev = i ? m.funnel[i - 1].n : 0;
              const drop = i && prev ? Math.round(100 - (100 * f.n) / prev) : null;
              return (
                <div key={f.step}>
                  <div style={{ display: "flex", fontSize: 13, marginBottom: 3 }}>
                    <span>{STEP_LABEL[f.step] ?? f.step}</span>
                    <span style={{ marginLeft: "auto", fontWeight: 700 }}>{fmtN(f.n)}</span>
                    {drop !== null && drop > 0 && <span style={{ color: C.red, width: 56, textAlign: "right" }}>−{drop}%</span>}
                    {(drop === null || drop <= 0) && <span style={{ width: 56 }} />}
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,.06)" }}>
                    <div style={{ height: "100%", width: `${(100 * f.n) / funnelTop}%`, background: C.pink, borderRadius: 4 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Box>
        <Box title="¿Vuelven?" right={<span style={{ color: C.dim, fontSize: 12 }}>% activos N semanas después</span>}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ color: C.dim, textAlign: "left" }}><th style={th}>Se registró</th><th style={th}>Cuentas</th>{[1, 2, 3, 4].map(w => <th key={w} style={th}>S{w}</th>)}</tr></thead>
            <tbody>
              {m.retention.length === 0 && <tr><td colSpan={6} style={{ ...td, color: C.dim }}>Sin registros en las últimas semanas.</td></tr>}
              {m.retention.map(r => (
                <tr key={r.week}>
                  <td style={td}>{new Date(r.week + "T12:00:00").toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" })}</td>
                  <td style={td}>{r.size}</td>
                  {[0, 1, 2, 3].map(i => {
                    const v = r.weeks[i];
                    return <td key={i} style={{ ...td, background: v === undefined ? "transparent" : `rgba(255,79,163,${0.08 + (v / 100) * 0.7})`, textAlign: "center" }}>{v === undefined ? "" : `${v}%`}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ color: C.dim, fontSize: 12, marginTop: 8 }}>Cuenta desde el 07/11/2026: las semanas anteriores salen en 0 %.</div>
        </Box>
      </div>
      <div style={grid(340)}>
        <Box title="Qué hace la gente" right={<span style={{ color: C.dim, fontSize: 12 }}>veces, en {days} d</span>}>
          <div style={{ display: "grid", gap: 6 }}>
            {Object.keys(m.events).length === 0 && <span style={{ color: C.dim }}>Todavía no hay eventos.</span>}
            {Object.entries(m.events).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} style={{ display: "flex", borderBottom: `1px solid ${C.line}`, padding: "6px 0" }}>
                <span>{EVENT_LABEL[k] ?? k}</span><b style={{ marginLeft: "auto" }}>{fmtN(v)}</b>
              </div>
            ))}
          </div>
        </Box>
        <Box title="Perfiles más vistos" right={<span style={{ color: C.dim, fontSize: 12 }}>en {days} d</span>}>
          <div style={{ display: "grid", gap: 6 }}>
            {m.top_profiles.map(p => (
              <div key={p.handle} style={{ display: "flex", borderBottom: `1px solid ${C.line}`, padding: "6px 0" }}>
                <a href={`/${p.handle}`} target="_blank" rel="noreferrer" style={{ color: C.text }}>@{p.handle}</a><b style={{ marginLeft: "auto" }}>{fmtN(p.views)}</b>
              </div>
            ))}
          </div>
        </Box>
      </div>
      <Box title="Espacio en Supabase" right={<span style={{ color: C.dim, fontSize: 12 }}>plan Pro: 8 GB base · 100 GB archivos</span>}>
        <Meter label="Base de datos" used={m.storage.db} limit={DB_LIMIT} detail={`métricas: ${fmtB(m.storage.events + m.storage.activity)}`} />
        <Meter label="Archivos (imágenes, GIFs, MP3)" used={m.storage.files} limit={FILES_LIMIT} detail={`${fmtN(m.storage.file_count)} archivos`} />
      </Box>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: color, display: "inline-block" }} />{label}</span>;
}

function Meter({ label, used, limit, detail }: { label: string; used: number; limit: number; detail: string }) {
  const pct = Math.min(100, (100 * used) / limit);
  const color = pct > 80 ? C.red : pct > 60 ? C.amber : C.green;
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", fontSize: 13, marginBottom: 4 }}>
        <span>{label}</span><span style={{ marginLeft: "auto" }}><b>{fmtB(used)}</b> de {fmtB(limit)} · {pct.toFixed(0)}%</span>
      </div>
      <div style={{ height: 10, borderRadius: 5, background: "rgba(255,255,255,.06)" }}>
        <div style={{ height: "100%", width: `${Math.max(1, pct)}%`, background: color, borderRadius: 5 }} />
      </div>
      <div style={{ color: C.dim, fontSize: 12, marginTop: 3 }}>{detail}</div>
    </div>
  );
}

function DailyChart({ rows }: { rows: Metrics["daily"] }) {
  const W = 1000, H = 180, pad = 4;
  const max = Math.max(1, ...rows.map(r => Math.max(r.active, r.signups, r.views)));
  const bw = (W - pad * 2) / Math.max(1, rows.length);
  const [hover, setHover] = useState<number | null>(null);
  const line = (key: "active" | "signups") => rows.map((r, i) => `${i ? "L" : "M"}${pad + bw * i + bw / 2},${H - (r[key] / max) * (H - 10)}`).join(" ");
  const h = hover !== null ? rows[hover] : null;
  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: 180, display: "block" }}
        onMouseLeave={() => setHover(null)}>
        {rows.map((r, i) => (
          <rect key={r.day} x={pad + bw * i + bw * 0.15} width={bw * 0.7} y={H - (r.views / max) * (H - 10)} height={(r.views / max) * (H - 10)}
            fill={hover === i ? "rgba(242,238,246,.5)" : "rgba(242,238,246,.18)"} onMouseEnter={() => setHover(i)} />
        ))}
        <path d={line("signups")} fill="none" stroke={C.green} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        <path d={line("active")} fill="none" stroke={C.pink} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        {rows.map((r, i) => <rect key={"h" + r.day} x={pad + bw * i} width={bw} y={0} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />)}
      </svg>
      {h && (
        <div style={{ position: "absolute", top: 0, right: 0, background: C.bg, border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px", fontSize: 12 }}>
          <b>{new Date(h.day + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short", day: "2-digit", month: "2-digit" })}</b>
          <div>Activos: {h.active} ({h.active_users} con sesión)</div><div>Registros: {h.signups}</div><div>Visitas: {h.views}</div>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", color: C.dim, fontSize: 11, marginTop: 4 }}>
        <span>{rows[0]?.day.slice(5).split("-").reverse().join("/")}</span><span>{rows[rows.length - 1]?.day.slice(5).split("-").reverse().join("/")}</span>
      </div>
    </div>
  );
}

function Users() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "verified" | "unverified">("all");
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async (query: string, offset = 0) => {
    setLoading(true);
    const { data, error } = await createClient().rpc("admin_users_v2", { p_q: query, p_filter: filter, p_limit: 50, p_offset: offset });
    setLoading(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    const list = (data ?? []) as UserRow[];
    setRows(r => (offset ? [...r, ...list] : list));
    setTotal(list[0]?.total ?? (offset ? total : 0));
  }, [total, filter]);

  useEffect(() => {
    const t = setTimeout(() => { void load(q.trim()); }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filter]);

  const act = async (fn: string, args: Record<string, unknown>, okText: string) => {
    setMsg(null);
    const { error } = await createClient().rpc(fn, args);
    if (error) { setMsg({ ok: false, text: errText(error.message) }); return false; }
    setMsg({ ok: true, text: okText });
    await load(q.trim());
    return true;
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por @usuario, nombre o mail"
          style={{ ...input, flex: "1 1 280px" }} />
        <span style={{ color: C.dim }}>{loading ? "Buscando…" : `${fmtN(total)} cuentas`}</span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {([["all", "Todas"], ["verified", "Verificadas"], ["unverified", "Sin verificar"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} style={chip(filter === k)}>{l}</button>
        ))}
      </div>
      {msg && <div role="status" style={{ padding: "10px 14px", borderRadius: 12, background: msg.ok ? "rgba(74,222,128,.12)" : "rgba(255,91,107,.12)", color: msg.ok ? C.green : C.red }}>{msg.text}</div>}
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map(u => (
          <UserCard key={u.user_id} u={u} open={open === u.user_id} onToggle={() => setOpen(o => (o === u.user_id ? null : u.user_id))} act={act} />
        ))}
      </div>
      {rows.length < total && <button onClick={() => load(q.trim(), rows.length)} style={btn()}>Ver más</button>}
    </div>
  );
}

function UserCard({ u, open, onToggle, act }: {
  u: UserRow; open: boolean; onToggle: () => void;
  act: (fn: string, args: Record<string, unknown>, okText: string) => Promise<boolean>;
}) {
  const [mode, setMode] = useState<"" | "rename" | "ban" | "delete">("");
  const [val, setVal] = useState("");
  useEffect(() => { if (!open) { setMode(""); setVal(""); } }, [open]);
  const name = u.handle ? `@${u.handle}` : "(sin perfil)";
  return (
    <div style={{ background: C.panel, border: `1px solid ${u.banned ? "rgba(255,91,107,.4)" : C.line}`, borderRadius: 14 }}>
      <button onClick={onToggle} aria-expanded={open}
        style={{ all: "unset", boxSizing: "border-box", width: "100%", cursor: "pointer", display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1.4fr) repeat(3, minmax(64px,.5fr))", gap: 10, alignItems: "center", padding: "12px 14px" }}>
        <span style={{ minWidth: 0 }}>
          <b>{name}</b>{u.banned && <span style={badge(C.red)}>BANEADO</span>}
          {u.verified === true && <span style={badge(C.green)}>VERIFICADA</span>}{u.verified === false && <span style={badge(C.amber)}>SIN VERIFICAR</span>}{u.handle?.startsWith("temp_") && <span style={badge(C.amber)}>SIN NOMBRE</span>}
          <div style={{ color: C.dim, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.display_name ?? ""}</div>
        </span>
        <span style={{ minWidth: 0, color: C.dim, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}<span style={{ opacity: .7 }}> · {u.provider}</span></span>
        <span style={cell}><b>{fmtN(u.views)}</b><small style={{ color: C.dim }}>visitas</small></span>
        <span style={cell}><b>{fmtN(u.favorites)}</b><small style={{ color: C.dim }}>favoritos</small></span>
        <span style={cell}><b>{ago(u.last_sign_in_at)}</b><small style={{ color: C.dim }}>últ. entrada</small></span>
      </button>
      {open && (
        <div style={{ borderTop: `1px solid ${C.line}`, padding: 14, display: "grid", gap: 12 }}>
          <div style={{ color: C.dim, fontSize: 12.5 }}>
            Se registró {fmtD(u.created_at)} · última entrada {fmtD(u.last_sign_in_at)}
            {u.verified ? ` · verificada ${METHOD_LABEL[u.verify_method ?? ""] ?? u.verify_method ?? ""} (${fmtD(u.verified_at)})` : " · sin verificar"}
            {` · ${fmtN(u.posts ?? 0)} posts en muros · ${fmtN(u.files ?? 0)} archivos`}
            {u.banned && u.ban_reason ? ` · motivo del baneo: ${u.ban_reason}` : ""}
          </div>
          <UserDetail userId={u.user_id} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {u.handle && !u.banned && <a href={`/${u.handle}`} target="_blank" rel="noreferrer" style={{ ...btn(), textDecoration: "none" }}>Ver perfil</a>}
            {u.handle && <button style={btn()} onClick={() => { setMode("rename"); setVal(u.handle ?? ""); }}>Cambiar nombre</button>}
            {u.verified === false && <button style={btn(C.green)} onClick={() => act("admin_set_verified", { p_user: u.user_id, p_on: true }, `${name} verificada.`)}>Verificar</button>}
            {u.verified === true && <button style={btn()} onClick={() => { if (confirm(`¿Quitarle la verificación a ${name}? Deja de aparecer en Explorar y no puede escribir en muros ajenos.`)) act("admin_set_verified", { p_user: u.user_id, p_on: false }, `${name} ya no está verificada.`); }}>Quitar verificación</button>}
            {u.banned
              ? <button style={btn(C.green)} onClick={() => act("admin_unban", { p_user: u.user_id }, `${name} desbaneado.`)}>Desbanear</button>
              : <button style={btn(C.amber)} onClick={() => { setMode("ban"); setVal(""); }}>Banear</button>}
            <button style={btn(C.red)} onClick={() => { setMode("delete"); setVal(""); }}>Eliminar cuenta</button>
          </div>
          {mode === "rename" && (
            <Confirm label="Nombre nuevo (el viejo queda libre en el acto)" value={val} onChange={v => setVal(v.toLowerCase())}
              action="Guardar nombre" onCancel={() => setMode("")}
              onGo={async () => { if (await act("admin_rename", { p_user: u.user_id, p_handle: val }, `${name} ahora es @${val}.`)) setMode(""); }} />
          )}
          {mode === "ban" && (
            <Confirm label="Motivo del baneo (solo lo ves tú; queda en Historial). Su perfil deja de existir y no puede entrar." value={val} onChange={setVal}
              action="Banear" color={C.amber} disabled={!val.trim()} onCancel={() => setMode("")}
              onGo={async () => { if (await act("admin_ban", { p_user: u.user_id, p_reason: val }, `${name} baneado.`)) setMode(""); }} />
          )}
          {mode === "delete" && (
            <Confirm label={`Esto borra la cuenta, su card, notas y favoritos para siempre. Escribe ${u.handle ?? "ELIMINAR"} para confirmar.`}
              value={val} onChange={setVal} action="Eliminar para siempre" color={C.red} disabled={val !== (u.handle ?? "ELIMINAR")}
              onCancel={() => setMode("")}
              onGo={async () => { if (await act("admin_delete_user", { p_user: u.user_id }, `${name} eliminado.`)) setMode(""); }} />
          )}
        </div>
      )}
    </div>
  );
}

function Confirm({ label, value, onChange, action, onGo, onCancel, color, disabled }: {
  label: string; value: string; onChange: (v: string) => void; action: string;
  onGo: () => void; onCancel: () => void; color?: string; disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async e => { e.preventDefault(); if (disabled || busy) return; setBusy(true); await onGo(); setBusy(false); }}
      style={{ display: "grid", gap: 8, padding: 12, borderRadius: 12, background: "rgba(255,255,255,.03)", border: `1px solid ${C.line}` }}>
      <label style={{ color: C.dim, fontSize: 12.5 }}>{label}</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input autoFocus value={value} onChange={e => onChange(e.target.value)} style={{ ...input, flex: "1 1 220px" }} />
        <button type="submit" disabled={disabled || busy} style={{ ...btn(color ?? C.text), opacity: disabled || busy ? .45 : 1 }}>{busy ? "…" : action}</button>
        <button type="button" onClick={onCancel} style={btn()}>Cancelar</button>
      </div>
    </form>
  );
}

function Reports() {
  const [rows, setRows] = useState<Report[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    createClient().rpc("admin_reports", { p_limit: 200 }).then(({ data, error }) => { if (error) setErr(error.message); else setRows((data ?? []) as Report[]); });
  }, []);
  if (err) return <Box><span style={{ color: C.red }}>{err}</span></Box>;
  if (!rows) return <Box><span style={{ color: C.dim }}>Cargando…</span></Box>;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <ModerationReports />
      <PostReports />
      <ResourceReports />
      <h3 style={{ margin: "10px 0 0", fontSize: 14 }}>Errores reportados</h3>
      {rows.length === 0 && <Box><span style={{ color: C.dim }}>No hay reportes.</span></Box>}
      {rows.map(r => (
        <Box key={r.id}>
          <div style={{ display: "flex", gap: 10, color: C.dim, fontSize: 12.5, flexWrap: "wrap" }}>
            <span>{fmtD(r.created_at)}</span><span>{r.handle ? `@${r.handle}` : "sin sesión"}</span>{r.email && <span>{r.email}</span>}
            <span style={{ marginLeft: "auto" }}>{deviceOf(r.user_agent)}</span>
          </div>
          <div style={{ marginTop: 8, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.45 }}>{r.message}</div>
          {r.page && <div style={{ marginTop: 6, color: C.dim, fontSize: 12, overflowWrap: "anywhere" }}>{r.page}</div>}
        </Box>
      ))}
    </div>
  );
}

/** Moderador de imágenes (2026-11-29): what it blurred (the admin decides), deleted and banned. */
type ModRow = { name: string; owner_id: string | null; handle: string | null; status: string; verdict: string | null; action: string | null;
  scores: Record<string, number> | null; backfill: boolean; uploaded_at: string | null; checked_at: string; banned: boolean };
type ModStats = { checked: number; pending: number; blur: number; deleted: number; bans: number; errors: number };
const VERDICT_LABEL: Record<string, string> = { doubt: "Dudosa", nude: "Desnudo", gore: "Violencia explícita", extreme: "Extremo", ok: "Bien" };
const ACTION_LABEL_MOD: Record<string, string> = { blur: "borrosa", delete: "borrada", delete_warn: "borrada + aviso", ban: "borrada + cuenta baneada",
  admin_ok: "aprobada por vos", admin_delete: "borrada por vos" };
function ModerationReports() {
  const [filter, setFilter] = useState<"blur" | "deleted" | "ban">("blur");
  const [rows, setRows] = useState<ModRow[] | null>(null);
  const [stats, setStats] = useState<ModStats | null>(null);
  const load = useCallback(() => {
    const sb = createClient();
    sb.rpc("admin_moderation", { p_filter: filter, p_limit: 150 }).then(({ data }) => setRows((data ?? []) as ModRow[]));
    sb.rpc("admin_moderation_stats").then(({ data }) => { if (data) setStats(data as ModStats); });
  }, [filter]);
  useEffect(() => { load(); }, [load]);
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || "") + "/storage/v1/object/public/canvas-assets/";
  const decide = (r: ModRow, d: "ok" | "delete") => {
    if (d === "delete" && !confirm("¿Borrar esta imagen?")) return;
    createClient().rpc("admin_moderation_decide", { p_name: r.name, p_decision: d }).then(load);
  };
  const top = (s: ModRow["scores"]) => Object.entries(s ?? {}).filter(([, v]) => v >= 0.2).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(" · ");
  return (
    <>
      <h3 style={{ margin: 0, fontSize: 14 }}>Moderador de imágenes</h3>
      {stats && <div style={{ color: C.dim, fontSize: 12.5 }}>
        {fmtN(stats.checked)} revisadas · {fmtN(stats.pending)} por revisar · {fmtN(stats.blur)} borrosas · {fmtN(stats.deleted)} borradas · {fmtN(stats.bans)} baneos{stats.errors ? ` · ${fmtN(stats.errors)} con error` : ""}
      </div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {([["blur", "Para revisar (borrosas)"], ["deleted", "Borradas"], ["ban", "Baneos"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} style={chip(filter === k)}>{l}</button>
        ))}
      </div>
      {rows && rows.length === 0 && <Box><span style={{ color: C.dim }}>Nada por acá.</span></Box>}
      {rows?.map(r => (
        <Box key={r.name}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {r.status === "blur" ? <RevealImg src={base + r.name} href={base + r.name} size={120} /> : <div style={{ width: 120, height: 60, display: "grid", placeItems: "center", borderRadius: 8, background: "rgba(127,127,127,.15)", color: C.dim, fontSize: 12 }}>archivo borrado</div>}
            <div style={{ flex: 1, minWidth: 200, color: C.dim, fontSize: 12.5, display: "grid", gap: 4 }}>
              <span>{r.handle ? <a href={`/${r.handle}`} target="_blank" rel="noreferrer" style={{ color: C.text }}>@{r.handle}</a> : "?"}
                {r.banned && <span style={badge(C.red)}>BANEADA</span>}{r.backfill && <span style={badge(C.dim)}>SUBIDA ANTES DEL MODERADOR</span>}</span>
              <span>{VERDICT_LABEL[r.verdict ?? ""] ?? r.verdict} · {ACTION_LABEL_MOD[r.action ?? ""] ?? r.action} · {fmtD(r.checked_at)}</span>
              {top(r.scores) && <span>{top(r.scores)}</span>}
            </div>
            {r.status === "blur" && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" onClick={() => decide(r, "ok")} style={btn()} title="Está bien: queda nítida">Dejar</button>
                <button type="button" onClick={() => decide(r, "delete")} style={btn(C.red)}>Borrar</button>
                {r.owner_id && !r.banned && <BanButton userId={r.owner_id} handle={r.handle} onDone={load} />}
              </div>
            )}
          </div>
        </Box>
      ))}
    </>
  );
}

/** Muro (2026-11-25): posts someone reported — the admin deletes them. */
type PostReport = { id: string; comment_id: string | null; body: string; author_handle: string | null; wall_handle: string | null; reporter_handle: string | null; created_at: string; still_there: boolean };
function PostReports() {
  const [rows, setRows] = useState<PostReport[] | null>(null);
  const load = () => createClient().rpc("admin_post_reports").then(({ data }) => setRows((data ?? []) as PostReport[]));
  useEffect(() => { load(); }, []);
  if (!rows) return null;
  return (
    <>
      <h3 style={{ margin: 0, fontSize: 14 }}>Posts reportados</h3>
      {rows.length === 0 && <Box><span style={{ color: C.dim }}>Ninguno.</span></Box>}
      {rows.map(r => (
        <Box key={r.id}>
          <div style={{ display: "flex", gap: 10, color: C.dim, fontSize: 12.5, flexWrap: "wrap" }}>
            <span>{fmtD(r.created_at)}</span>
            <span>de @{r.author_handle ?? "?"} en el muro de @{r.wall_handle ?? "?"}</span>
            <span>reportó @{r.reporter_handle ?? "?"}</span>
          </div>
          <div style={{ marginTop: 8, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.45, opacity: r.still_there ? 1 : 0.5 }}>{r.body}</div>
          {r.still_there && r.comment_id ? (
            <button type="button" onClick={() => { if (confirm("¿Borrar este post?")) createClient().rpc("admin_delete_comment", { p_id: r.comment_id }).then(load); }}
              style={{ ...btn(C.red), marginTop: 8 }}>Borrar post</button>
          ) : <div style={{ marginTop: 6, color: C.dim, fontSize: 12 }}>Ya no está.</div>}
        </Box>
      ))}
    </>
  );
}

/** Recursos (2026-11-28): reported resources — hide them for everyone (and drop their reposts) or bring them back. */
type ResourceReport = { owner: string; handle: string | null; rkey: string; src: string | null; reports: number; last: string; removed: boolean };
function ResourceReports() {
  const [rows, setRows] = useState<ResourceReport[] | null>(null);
  const load = () => createClient().rpc("admin_resource_reports", { p_limit: 100 }).then(({ data }) => setRows((data ?? []) as ResourceReport[]));
  useEffect(() => { load(); }, []);
  if (!rows) return null;
  return (
    <>
      <h3 style={{ margin: "10px 0 0", fontSize: 14 }}>Recursos reportados</h3>
      {rows.length === 0 && <Box><span style={{ color: C.dim }}>Ninguno.</span></Box>}
      {rows.map(r => (
        <Box key={r.owner + r.rkey}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {r.src && <RevealImg src={r.src} href={r.src} size={72} dim={r.removed} />}
            <div style={{ flex: 1, minWidth: 0, color: C.dim, fontSize: 12.5, display: "grid", gap: 4 }}>
              <span>de {r.handle ? <a href={`/${r.handle}?muro=recursos`} target="_blank" rel="noreferrer" style={{ color: C.text }}>@{r.handle}</a> : "?"} · {fmtN(r.reports)} {r.reports === 1 ? "reporte" : "reportes"}</span>
              <span>último: {fmtD(r.last)}{r.removed ? " · quitado" : ""}</span>
            </div>
            <button type="button" onClick={() => { if (r.removed || confirm("¿Quitar este recurso para todos? También se borran sus reposts.")) createClient().rpc("admin_remove_resource", { p_owner: r.owner, p_rkey: r.rkey, p_removed: !r.removed }).then(load); }}
              style={btn(r.removed ? undefined : C.red)}>{r.removed ? "Devolver" : "Borrar"}</button>
            <BanButton userId={r.owner} handle={r.handle} onDone={load} />
          </div>
        </Box>
      ))}
    </>
  );
}

/** Cuentas verificadas / sin verificar y actividad de los muros (2026-11-27). */
function VerifySummary() {
  const [v, setV] = useState<VerifyStats | null>(null);
  useEffect(() => { createClient().rpc("admin_verify_stats").then(({ data }) => { if (data) setV(data as VerifyStats); }); }, []);
  if (!v) return null;
  const pct = v.users ? Math.round((100 * v.verified) / v.users) : 0;
  const methods = Object.entries(v.by_method).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${fmtN(n)} ${METHOD_LABEL[k] ?? k}`).join(" · ");
  return (
    <div style={grid(170)}>
      <Stat label="Verificadas" value={v.verified} hint={`${pct} % · ${fmtN(v.verified_24h)} nuevas en 24 h`} />
      <Stat label="Sin verificar" value={v.unverified} hint={`${fmtN(v.new_unverified_24h)} de ${fmtN(v.new_24h)} registros en 24 h`} />
      <Stat label="Posts en muros" value={v.posts_24h} hint={`en 24 h · ${fmtN(v.posts_others_24h)} en muros ajenos`} />
      <Stat label="Posts en total" value={v.posts_total} hint={v.reports_open ? `${fmtN(v.reports_open)} reportados` : "ninguno reportado"} />
      <div style={{ gridColumn: "1 / -1", color: C.dim, fontSize: 12 }}>Cómo se verificaron: {methods}</div>
    </div>
  );
}

/** Muros (2026-11-27): everything people post, newest first; delete from here. */
type WallRow = { id: string; created_at: string; body: string; parent_id: string | null; pinned: boolean; author_id: string; author_handle: string | null;
  author_verified: boolean; owner_id: string; owner_handle: string | null; likes: number; reports: number; replies: number;
  attach: { o: string; k: string; s: string } | null; attach_owner: string | null; attach_ok: boolean | null };
function Walls() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "images" | "others" | "held" | "reported" | "unverified">("all");
  const [rows, setRows] = useState<WallRow[] | null>(null);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async (before?: string) => {
    const { data, error } = await createClient().rpc("admin_wall_v2", { p_q: q.trim(), p_filter: filter, p_limit: 60, p_before: before ?? null });
    if (error) { setErr(error.message); return; }
    const list = (data ?? []) as WallRow[];
    setRows(r => (before ? [...(r ?? []), ...list] : list));
    setMore(list.length === 60);
  }, [q, filter]);
  useEffect(() => { const t = setTimeout(() => { void load(); }, 250); return () => clearTimeout(t); }, [load]);
  const del = async (r: WallRow) => {
    if (!confirm(`¿Borrar este post de @${r.author_handle ?? "?"}?`)) return;
    const { error } = await createClient().rpc("admin_delete_comment", { p_id: r.id });
    if (error) { setErr(error.message); return; }
    setRows(list => list?.filter(x => x.id !== r.id && x.parent_id !== r.id) ?? list);
  };
  /** Hidden by its reports, and it is fine: everybody sees it again, and reports no longer hide it. */
  const keep = async (r: WallRow) => {
    const { error } = await createClient().rpc("admin_keep_post", { p_id: r.id });
    if (error) { setErr(error.message); return; }
    setRows(list => list?.filter(x => x.id !== r.id) ?? list);
  };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar texto o @usuario" style={{ ...input, flex: "1 1 280px" }} />
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {([["all", "Todo"], ["held", "Por revisar"], ["images", "Con imagen"], ["others", "En muros ajenos"], ["unverified", "De cuentas sin verificar"], ["reported", "Reportados"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} style={chip(filter === k)}>{l}</button>
        ))}
      </div>
      {err && <Box><span style={{ color: C.red }}>{err}</span></Box>}
      {!rows && !err && <Box><span style={{ color: C.dim }}>Cargando…</span></Box>}
      {filter === "held" && <span style={{ color: C.dim, fontSize: 13 }}>Los reportaron 3 personas o más. Están ocultos para todos menos para quien los escribió, hasta que decidas.</span>}
      {rows && rows.length === 0 && <Box><span style={{ color: C.dim }}>{filter === "held" ? "No hay nada para revisar." : "No hay posts."}</span></Box>}
      {rows?.map(r => (
        <Box key={r.id}>
          <div style={{ display: "flex", gap: 8, color: C.dim, fontSize: 12.5, flexWrap: "wrap", alignItems: "center" }}>
            <span>{fmtD(r.created_at)}</span>
            <span>
              {r.author_handle ? <a href={`/${r.author_handle}`} target="_blank" rel="noreferrer" style={{ color: C.text }}>@{r.author_handle}</a> : "?"}
              {!r.author_verified && <span style={badge(C.amber)}>SIN VERIFICAR</span>}
              {r.author_id === r.owner_id ? " en su muro" : <> en el muro de {r.owner_handle ? <a href={`/${r.owner_handle}?muro=1`} target="_blank" rel="noreferrer" style={{ color: C.text }}>@{r.owner_handle}</a> : "?"}</>}
            </span>
            {r.parent_id && <span style={badge(C.dim)}>RESPUESTA</span>}
            {r.pinned && <span style={badge(C.text)}>FIJADO</span>}
            {r.attach && <span style={badge(C.text)}>{r.attach.k.startsWith("st:") ? "STICKER" : "IMAGEN"}</span>}
            {r.reports > 0 && <span style={badge(C.red)}>{r.reports} REPORTE{r.reports > 1 ? "S" : ""}</span>}
            <span style={{ marginLeft: "auto" }}>{fmtN(r.likes)} likes · {fmtN(r.replies)} respuestas</span>
          </div>
          {r.body && <div style={{ marginTop: 8, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.45 }}>{r.body}</div>}
          {r.attach && <WallAttach r={r} />}
          {filter === "held" && <button type="button" onClick={() => keep(r)}
            style={{ marginTop: 8, marginRight: 8, padding: "5px 12px", borderRadius: 8, border: `1px solid ${C.text}`, background: "transparent", color: C.text, cursor: "pointer" }}>Está bien, mostrar</button>}
          <button type="button" onClick={() => del(r)}
            style={{ marginTop: 8, padding: "5px 12px", borderRadius: 8, border: `1px solid ${C.red}`, background: "transparent", color: C.red, cursor: "pointer" }}>Borrar post</button>
        </Box>
      ))}
      {more && rows && <button onClick={() => load(rows[rows.length - 1].created_at)} style={btn()}>Ver más</button>}
    </div>
  );
}

/** The picture attached to a post (a sticker / room image of someone's card), opens the original. */
function WallAttach({ r }: { r: WallRow }) {
  const a = r.attach!;
  const ours = /\/storage\/v1\/object\/public\//.test(a.s);
  const src = ours ? `/api/thumb?anim=1&w=480&u=${encodeURIComponent(a.s)}` : a.s;
  const fromOther = a.o !== r.author_id;
  return (
    <div style={{ marginTop: 8, display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
      <a href={a.s} target="_blank" rel="noreferrer" style={{ display: "block", borderRadius: 10, overflow: "hidden", background: "rgba(127,127,127,.12)", opacity: r.attach_ok === false ? 0.45 : 1 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" loading="lazy" style={{ display: "block", maxWidth: 240, maxHeight: 240, objectFit: "contain" }} />
      </a>
      <span style={{ color: C.dim, fontSize: 12 }}>
        {fromOther ? <>de {r.attach_owner ? <a href={`/${r.attach_owner}`} target="_blank" rel="noreferrer" style={{ color: C.text }}>@{r.attach_owner}</a> : "?"} (reposteado)</> : a.k.startsWith("pi:") ? "subida en el post" : a.k.startsWith("bd:") ? "de su MyBoard" : "de su card"}
        {r.attach_ok === false && <span style={badge(C.amber)}>YA NO SE VE (BORRADA)</span>}
      </span>
    </div>
  );
}

function deviceOf(ua: string | null): string {
  if (!ua) return "";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join(" · ");
}

function History() {
  const [rows, setRows] = useState<Action[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    createClient().rpc("admin_action_log", { p_limit: 300 }).then(({ data, error }) => { if (error) setErr(error.message); else setRows((data ?? []) as Action[]); });
  }, []);
  const text = useMemo(() => (a: Action) => {
    const who = a.target_handle ? `@${a.target_handle}` : "una cuenta";
    if (a.action === "rename") return `Renombró @${a.detail?.from} → @${a.detail?.to}`;
    if (a.action === "ban" && a.detail?.reason) return `Baneó a ${who} (${a.detail.reason})`;
    if (a.action === "delete_note" && a.detail?.body) return `Borró la nota de ${who}: “${a.detail.body}”`;
    return `${ACTION_LABEL[a.action] ?? a.action} ${a.action === "ban" || a.action === "unban" ? "a " : ""}${who}`;
  }, []);
  if (err) return <Box><span style={{ color: C.red }}>{err}</span></Box>;
  if (!rows) return <Box><span style={{ color: C.dim }}>Cargando…</span></Box>;
  return (
    <Box>
      {rows.length === 0 && <span style={{ color: C.dim }}>Todavía no hiciste nada desde el panel.</span>}
      {rows.map(a => (
        <div key={a.id} style={{ display: "flex", gap: 12, padding: "8px 0", borderBottom: `1px solid ${C.line}` }}>
          <span style={{ color: C.dim, width: 120, flex: "none" }}>{fmtD(a.at)}</span><span>{text(a)}</span>
        </div>
      ))}
    </Box>
  );
}

