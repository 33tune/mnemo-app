// Cambiar el correo de la cuenta (2026-12-23), una vez cada 14 días. Publicada el 2026-12-24.
//   { action: "start", email, password } → revisa clave, límites y que el correo esté libre; manda un código al NUEVO.
//   { action: "confirm", code }          → cambia el correo y avisa al anterior.
// Reglas en la base: 20261223120000_email_change.sql. Mails como send-email: Resend y, si falla, Brevo.
// Secretos ya cargados: RESEND_API_KEY, BREVO_API_KEY. verify_jwt prendido (además se revisa la sesión acá).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const answer = (body: Record<string, unknown>) => Response.json(body, { headers: cors });
const no = (error: string) => answer({ ok: false, error });

const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/** The code is never stored: only its HMAC, tied to the account. */
async function hashOf(user: string, code: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(`email:${user}:${code}`));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function newCode() {
  // Rejection sampling: every code equally likely.
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n); while (n[0] >= 4_294_000_000);
  return String(n[0] % 1_000_000).padStart(6, "0");
}

async function send(to: string, subject: string, title: string, text: string, code?: string): Promise<boolean> {
  const html = `<div style="padding:32px 16px;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#141118">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:24px;padding:36px 32px">
    <div style="font-size:26px;font-weight:800;letter-spacing:-1px">myLand</div>
    <h1 style="margin:28px 0 0;font-size:24px">${title}</h1><p style="margin:16px 0;font-size:16px;line-height:1.55;color:#3b3740">${text}</p>
    ${code ? `<div style="font-size:36px;font-weight:800;letter-spacing:10px;padding:14px 0;text-align:center;background:#f4f1ec;border-radius:16px">${code}</div>` : ""}
  </div></div>`;
  const plain = `${title}\n\n${text}${code ? `\n\n${code}` : ""}`;
  const from = { name: "myLand", email: "hola@myland.lol" };
  const post = async (url: string, headers: Record<string, string>, body: unknown) => {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
      if (!r.ok) console.warn("mail failed", new URL(url).host, r.status);
      return r.ok;
    } catch (e) { console.warn("mail failed", new URL(url).host, String(e)); return false; }
  };
  const resend = Deno.env.get("RESEND_API_KEY"), brevo = Deno.env.get("BREVO_API_KEY");
  if (resend && await post("https://api.resend.com/emails", { Authorization: `Bearer ${resend}` },
    { from: `${from.name} <${from.email}>`, to: [to], subject, html, text: plain })) return true;
  return !!brevo && await post("https://api.brevo.com/v3/smtp/email", { "api-key": brevo },
    { sender: from, to: [{ email: to }], subject, htmlContent: html, textContent: plain });
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
    const { data: { user } } = await sb.auth.getUser(jwt);
    if (!user) return no("session");
    const b = await req.json() as { action?: string; email?: string; password?: string; code?: string };

    if (b.action === "start") {
      const email = String(b.email ?? "").trim().toLowerCase(), code = newCode();
      const { data, error } = await sb.rpc("_email_change_start", { p_user: user.id, p_email: email, p_password: String(b.password ?? ""), p_hash: await hashOf(user.id, code) });
      if (error) { console.error("start", error.message); return no("error"); }
      if (data !== "ok") return no(String(data));
      return await send(email, `Tu código de myLand: ${code}`, "Confirma tu correo nuevo",
        "Escribe este código en myLand para usar este correo en tu cuenta. Vence en 15 minutos. Si no lo pediste, ignora este mail.", code)
        ? answer({ ok: true }) : no("mail");
    }

    if (b.action === "confirm") {
      const { data: email, error } = await sb.rpc("_email_change_check", { p_user: user.id, p_hash: await hashOf(user.id, String(b.code ?? "")) });
      if (error) { console.error("check", error.message); return no("error"); }
      if (!email) return no("code");
      const { error: e2 } = await sb.auth.admin.updateUserById(user.id, { email: String(email), email_confirm: true });
      if (e2) { console.error("update", e2.message); return no(/already|exists|registered/i.test(e2.message) ? "taken" : "error"); }
      const { error: e3 } = await sb.rpc("_email_change_done", { p_user: user.id, p_previous: user.email ?? null });
      if (e3) console.error("done", e3.message);
      if (user.email) await send(user.email, "Cambió el correo de tu cuenta de myLand", "Cambió tu correo",
        "Tu cuenta de myLand ahora usa otro correo. Si no fuiste tú, escríbenos respondiendo este mail.");
      return answer({ ok: true });
    }
    return no("invalid");
  } catch (e) {
    console.error("change-email", String(e));
    return no("error");
  }
});
