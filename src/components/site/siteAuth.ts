"use client";
import { safeNextPath } from "@/lib/handles";
/**
 * The landing's and the auth page's connection to Supabase (Claude Design
 * "Landing v9" / "Auth v4"): the real name check and every auth action, in
 * the design's own words. The pages call these through props.
 */
import { createClient } from "@/lib/supabase/client";
import { HANDLE_RE, RESERVED_HANDLES } from "@/lib/handles";
import { track } from "@/lib/track";
import { getCaptchaToken } from "@/lib/captcha";

export { RESERVED_HANDLES };

export type HandleStatus = "ok" | "taken" | "invalid";
type Result = { error?: string; kind?: "exists" | "creds" | "network" | ""; sent?: boolean; next?: string };

/** Resolves with `fallback` when `p` takes longer than `ms` — the UI never
 * waits forever on a slow network. */
function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>(resolve => setTimeout(() => resolve(fallback), ms))]);
}
const SLOW: Result = { error: "No pudimos conectarnos. Revisa tu internet y prueba de nuevo.", kind: "network" };

/** Is myland.lol/<h> free? (profiles.handle, reserved routes, temp_ handles) */
export async function checkHandle(h: string): Promise<HandleStatus> {
  if (!HANDLE_RE.test(h)) return "invalid";
  if (RESERVED_HANDLES.has(h) || h.startsWith("temp_")) return "taken";
  // Never block a sign-up on a failed or slow read; the insert is the real guard.
  const read = (async (): Promise<HandleStatus> => {
    try {
      // handle_available also sees banned accounts, which RLS hides.
      const { data, error } = await createClient().rpc("handle_available", { h });
      return error ? "ok" : data === false ? "taken" : "ok";
    } catch {
      return "ok";
    }
  })();
  return within(read, 4000, "ok");
}

/** Where to go after signing in: ?next= (e.g. the profile whose heart was
 * tapped, 2026-11-06), only a path on this site; else the editor. */
function returnPath(): string {
  if (typeof window === "undefined") return "/dashboard";
  const raw = new URLSearchParams(window.location.search).get("next");
  return raw ? safeNextPath(raw) : "/dashboard";
}

const callback = (next?: string) =>
  `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`;

function friendly(message: string): Result {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already exists")) return { error: "Ese email ya tiene una cuenta.", kind: "exists" };
  if (m.includes("invalid login credentials")) return { error: "Email o contraseña incorrectos.", kind: "creds" };
  if (m.includes("email not confirmed")) return { error: "Confirma tu email: te mandamos un link para activar tu cuenta.", kind: "" };
  // Too many sign-ups in the hour across all of myLand (the mail limit), not
  // this person's fault: Google needs no email at all.
  if (m.includes("email rate limit")) return { error: "Hay muchísima gente registrándose ahora. Entra con Google (un toque) o prueba de nuevo en unos minutos.", kind: "" };
  if (m.includes("captcha")) return { error: "No pudimos confirmar que no eres un robot. Prueba de nuevo.", kind: "" };
  if (m.includes("for security purposes") || m.includes("rate limit")) return { error: "Demasiados intentos. Espera un minuto y prueba de nuevo.", kind: "" };
  if (m.includes("password")) return { error: "La contraseña no es válida: usa al menos 8 caracteres.", kind: "" };
  if (m.includes("fetch") || m.includes("network")) return { error: "No pudimos conectarnos. Revisa tu internet y prueba de nuevo.", kind: "network" };
  return { error: message, kind: "" };
}

const actions = {
  /** Create the account with the claimed name. With email confirmation on, the
   * profile is created by /auth/callback from the name kept in the user's
   * metadata; without it, right here. */
  async register({ email, pass, handle }: { email: string; pass: string; handle: string }): Promise<Result> {
    const supabase = createClient();
    track("signup_submit");
    const captchaToken = await getCaptchaToken();
    const { data, error } = await supabase.auth.signUp({
      email, password: pass,
      options: { data: { handle }, emailRedirectTo: callback(), captchaToken },
    });
    if (error) return friendly(error.message);
    // Supabase answers an existing (confirmed) email with a user without identities.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { error: "Ese email ya tiene una cuenta.", kind: "exists" };
    }
    if (!data.session) return { sent: true };
    if (data.user) {
      const { error: profErr } = await supabase.from("profiles").insert({
        user_id: data.user.id, handle, display_name: handle, onboarding_completed: true,
      });
      if (profErr && profErr.code === "23505") return { error: "Ese nombre se acaba de ocupar. Prueba con otro.", kind: "" };
      if (profErr) return { error: "No pudimos crear tu sala: " + profErr.message, kind: "network" };
    }
    return { next: "/dashboard" };
  },

  async login({ email, pass }: { email: string; pass: string }): Promise<Result> {
    const captchaToken = await getCaptchaToken();
    const { error } = await createClient().auth.signInWithPassword({ email, password: pass, options: { captchaToken } });
    if (error) return friendly(error.message);
    track("login_done");
    return { next: returnPath() };
  },

  /** The 6-digit code from the confirmation email (2026-11-25): confirms the
   * account and signs in HERE, in the same tab — the link in the mail often
   * opens in another browser (TikTok's in-app one → Gmail/Chrome) with no
   * session there. /dashboard creates the profile from the claimed name. */
  async verifyCode({ email, code }: { email: string; code: string }): Promise<Result> {
    const sb = createClient();
    let { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
    if (error) ({ error } = await sb.auth.verifyOtp({ email, token: code, type: "signup" }));
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("expired") || m.includes("invalid")) return { error: "Ese código no es correcto o ya venció.", kind: "" };
      return friendly(error.message);
    }
    track("login_done", { code: true });
    return { next: returnPath() };
  },

  /** "¿Te la olvidaste?": the email's link signs in and opens /reset-password. */
  async reset({ email }: { email: string }): Promise<Result> {
    const captchaToken = await getCaptchaToken();
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password"), captchaToken });
    if (error) return friendly(error.message);
    return { sent: true };
  },

  /** Resolves with an error message, or never (the browser leaves for Google). */
  async google(): Promise<string | null> {
    track("signup_google");
    const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback(returnPath() === "/dashboard" ? undefined : returnPath()) } });
    return error ? friendly(error.message).error ?? error.message : null;
  },

  async resend(mode: string, email: string): Promise<string | null> {
    const supabase = createClient();
    const captchaToken = await getCaptchaToken();
    const { error } = mode === "reset"
      ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password"), captchaToken })
      : await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: callback(), captchaToken } });
    return error ? friendly(error.message).error ?? error.message : null;
  },
};

const guard = <A,>(fn: (a: A) => Promise<Result>) => (a: A) => within(fn(a).catch(() => SLOW), 20000, SLOW);

export const siteAuth = {
  register: guard(actions.register),
  login: guard(actions.login),
  reset: guard(actions.reset),
  verifyCode: guard(actions.verifyCode),
  google: () => within(actions.google().catch(() => SLOW.error!), 20000, SLOW.error!),
  resend: (mode: string, email: string) => within(actions.resend(mode, email).catch(() => SLOW.error!), 20000, SLOW.error!),
};
