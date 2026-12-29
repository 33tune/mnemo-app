"use client";
/**
 * Pagos (2026-12-16): admin_payments(). Embudo por día en personas (vio un paywall → entró a /store → abrió el checkout →
 * terminó el checkout → Creem cobró), USD cobrados por Creem (con impuestos), cancelaciones, y la lista de quienes
 * tienen Premium o Pro ahora, con @ y correo (solo admins).
 */
import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { C, Box, Stat, Loading, Profile, grid, th, td, chip, fmtD, fmtN } from "./adminUi";

type Day = { day: string; paywall: number; pro_page: number; checkout: number; done: number; paid: number; usd: number; cancels: number };
type Member = {
  user_id: string; handle: string | null; email: string | null; premium: string | null; premium_since: string | null;
  pro: "pro" | "founder" | null; pro_source: string | null; pro_until: string | null; serial: number | null; founder?: number | null; founder_since?: string | null;
  creem: string | null; creem_canceled: string | null; creem_until: string | null; bridge: string | null; bridge_until: string | null; since: string | null;
};
type Data = { creem_from: string | null; days: Day[]; members: Member[] };

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((100 * a) / b)} %` : "—");
const usd = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} USD`;
const SRC: Record<string, string> = { paddle: "Paddle", creem: "Creem", creem_test: "Creem (prueba)", gift: "Regalo", pro: "Por Pro", manual: "A mano" };
const CREEM: Record<string, string> = { trialing: "en prueba", active: "activa", past_due: "pago atrasado", canceled: "cancelada", expired: "vencida", paused: "pausada" };
const day = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "2-digit", month: "2-digit" });

type Filter = "all" | "pro" | "premium" | "creem";

export default function AdminPayments() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [days, setDays] = useState(14);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  useEffect(() => {
    let alive = true;
    setD(null); setErr(null);
    createClient().rpc("admin_payments", { p_days: days }).then(({ data, error }) => { if (!alive) return; if (error) setErr(error.message); else setD(data as Data); });
    return () => { alive = false; };
  }, [days]);

  const tot = useMemo(() => (d?.days ?? []).reduce((a, x) => ({
    paywall: a.paywall + x.paywall, pro_page: a.pro_page + x.pro_page, checkout: a.checkout + x.checkout, done: a.done + x.done,
    paid: a.paid + x.paid, usd: a.usd + x.usd, cancels: a.cancels + x.cancels,
  }), { paywall: 0, pro_page: 0, checkout: 0, done: 0, paid: 0, usd: 0, cancels: 0 }), [d]);

  const members = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^@/, "");
    return (d?.members ?? []).filter(m =>
      (filter === "all" || (filter === "pro" && m.pro) || (filter === "premium" && m.premium) || (filter === "creem" && m.creem))
      && (!s || (m.handle ?? "").toLowerCase().includes(s) || (m.email ?? "").toLowerCase().includes(s)));
  }, [d, filter, q]);

  if (!d) return <Loading err={err} />;
  const count = (f: Filter) => d.members.filter(m => f === "all" || (f === "pro" && m.pro) || (f === "premium" && m.premium) || (f === "creem" && m.creem)).length;
  const copy = () => { void navigator.clipboard?.writeText(members.map(m => [m.handle ? `@${m.handle}` : "", m.email ?? ""].join("\t")).join("\n")); };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[7, 14, 30].map(n => <button key={n} type="button" style={chip(days === n)} onClick={() => setDays(n)}>{n} días</button>)}
        {d.creem_from && <span style={{ color: C.dim, fontSize: 12.5, alignSelf: "center" }}>Creem cobra desde el {fmtD(d.creem_from)}</span>}
      </div>
      <div style={grid(150)}>
        <Stat label="Vieron un paywall" value={tot.paywall} hint="personas por día, sumadas" />
        <Stat label="Entraron a la Store" value={tot.pro_page} />
        <Stat label="Abrieron el checkout" value={tot.checkout} hint={`${pct(tot.checkout, tot.paywall)} de los del paywall`} />
        <Stat label="Pagaron (Creem)" value={tot.paid} hint={`${pct(tot.paid, tot.checkout)} de los que abrieron el checkout`} />
        <Stat label="Cobrado por Creem" value={usd(tot.usd)} hint="con impuestos" />
        <Stat label="Cancelaron" value={tot.cancels} hint="suscripciones de Creem" />
      </div>

      <Box title="Embudo por día (personas)">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ color: C.dim }}>
              <th style={th}>Día</th><th style={th}>Paywall</th><th style={th}>Store</th><th style={th}>Checkout</th>
              <th style={th}>Terminó</th><th style={th}>Pagó</th><th style={th}>Conversión</th><th style={th}>Cobrado</th><th style={th}>Cancelaron</th>
            </tr></thead>
            <tbody>{d.days.map(x => (
              <tr key={x.day}>
                <td style={td}>{day(x.day)}</td><td style={td}>{fmtN(x.paywall)}</td><td style={td}>{fmtN(x.pro_page)}</td>
                <td style={td}>{fmtN(x.checkout)}</td><td style={td}>{fmtN(x.done)}</td>
                <td style={{ ...td, color: x.paid ? C.green : undefined, fontWeight: x.paid ? 700 : undefined }}>{fmtN(x.paid)}</td>
                <td style={td}>{x.paid ? pct(x.paid, x.checkout) : "—"}</td><td style={td}>{x.usd ? usd(x.usd) : "—"}</td>
                <td style={{ ...td, color: x.cancels ? C.red : undefined }}>{fmtN(x.cancels)}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <p style={{ color: C.dim, fontSize: 12, margin: "10px 0 0" }}>
          «Terminó» = cerró el checkout con éxito en la app; «Pagó» = Creem avisó el cobro (antes del 16/12 los pagos eran de Paddle y no salen acá).
          Conversión = pagaron / abrieron el checkout.
        </p>
      </Box>

      <Box title={`Con Premium o Pro ahora (${d.members.length})`}
        right={<button type="button" style={chip(false)} onClick={copy}>Copiar @ y correos</button>}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {([["all", "Todos"], ["pro", "Pro"], ["premium", "Premium"], ["creem", "Creem"]] as [Filter, string][]).map(([f, l]) =>
            <button key={f} type="button" style={chip(filter === f)} onClick={() => setFilter(f)}>{l} ({count(f)})</button>)}
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar @ o correo" aria-label="Buscar"
            style={{ background: "rgba(255,255,255,.05)", border: `1px solid ${C.line}`, borderRadius: 10, padding: "6px 10px", color: C.text, minWidth: 0, flex: "1 1 160px" }} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ color: C.dim }}>
              <th style={th}>@</th><th style={th}>Correo</th><th style={th}>Premium</th><th style={th}>Pro</th><th style={th}>Creem</th><th style={th}>Puente</th>
            </tr></thead>
            <tbody>{members.map(m => (
              <tr key={m.user_id}>
                <td style={td}><Profile handle={m.handle} /></td>
                <td style={{ ...td, color: C.dim, userSelect: "all" }}>{m.email ?? "—"}</td>
                <td style={td}>{m.premium ? <>{SRC[m.premium] ?? m.premium}<div style={{ color: C.dim, fontSize: 11.5 }}>{fmtD(m.premium_since)}</div></> : "—"}</td>
                <td style={td}>{m.founder ? <div style={{ color: C.amber }}>Fundador #{String(m.founder).padStart(4, "0")}<div style={{ color: C.dim, fontSize: 11.5 }}>{fmtD(m.founder_since ?? null)}</div></div> : null}{m.pro ? <>
                  {m.pro === "founder" ? `Fundador${m.serial ? ` #${String(m.serial).padStart(4, "0")}` : ""}` : "Pro"} · {SRC[m.pro_source ?? ""] ?? m.pro_source ?? "—"}
                  <div style={{ color: C.dim, fontSize: 11.5 }}>{m.pro_until ? `hasta ${fmtD(m.pro_until)}` : "sin fecha de fin"}</div></> : m.founder ? null : "—"}</td>
                <td style={td}>{m.creem ? <>
                  <span style={{ color: m.creem_canceled ? C.red : m.creem === "past_due" ? C.amber : C.green }}>{m.creem_canceled ? "cancelada" : CREEM[m.creem] ?? m.creem}</span>
                  <div style={{ color: C.dim, fontSize: 11.5 }}>{m.creem_canceled ? `canceló ${fmtD(m.creem_canceled)}` : m.creem_until ? `hasta ${fmtD(m.creem_until)}` : ""}</div></> : "—"}</td>
                <td style={td}>{m.bridge ? <>{m.bridge === "paid" ? "pago" : m.bridge === "trial" ? "prueba" : "fundador"}<div style={{ color: C.dim, fontSize: 11.5 }}>hasta {fmtD(m.bridge_until)}</div></> : "—"}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </Box>
    </div>
  );
}
