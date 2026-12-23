/**
 * Cambiar el correo de la cuenta (2026-12-23): una vez cada 14 días. La clave actual prueba que es la dueña y un código
 * de 6 números enviado al correo NUEVO prueba que existe. Todo lo decide la edge function `change-email` + la base
 * (`20261223120000_email_change.sql`). Sin esa migración aplicada, `my_email_change` no existe y la opción no aparece.
 */
import { createClient } from "@/lib/supabase/client";

export type EmailInfo = { on: boolean; email: string | null; google: boolean; next: string | null };
export const EMAIL_OFF: EmailInfo = { on: false, email: null, google: false, next: null };

const ERRORS: Record<string, string> = {
  cooldown: "Solo puedes cambiarlo una vez cada 14 días.",
  taken: "Ese correo ya tiene una cuenta.",
  same: "Ese ya es tu correo.",
  invalid: "Revisa el email: falta algo.",
  password: "La contraseña no es correcta.",
  google: "Entras con Google: tu correo es el de esa cuenta.",
  rate: "Demasiados intentos. Prueba de nuevo mañana.",
  wait: "Espera un minuto y pide otro código.",
  code: "Ese código no es o ya venció. Pide uno nuevo.",
  mail: "No pudimos mandar el código. Prueba de nuevo en un rato.",
};
export const emailChangeError = (code: string | undefined) => ERRORS[code ?? ""] ?? "No se pudo cambiar. Prueba de nuevo.";

export async function loadEmailInfo(): Promise<EmailInfo> {
  try {
    const { data, error } = await createClient().rpc("my_email_change");
    const d = data as { email?: string; google?: boolean; next?: string | null } | null;
    if (error || !d) return EMAIL_OFF;
    return { on: true, email: d.email ?? null, google: !!d.google, next: d.next ?? null };
  } catch { return EMAIL_OFF; }
}

/** null = salió bien; si no, el texto para mostrar. */
async function call(body: Record<string, string>): Promise<string | null> {
  try {
    const { data, error } = await createClient().functions.invoke("change-email", { body });
    const d = data as { ok?: boolean; error?: string } | null;
    return !error && d?.ok ? null : emailChangeError(d?.error);
  } catch { return "No pudimos conectarnos. Revisa tu internet."; }
}
export const startEmailChange = (email: string, password: string) => call({ action: "start", email, password });
export const confirmEmailChange = (code: string) => call({ action: "confirm", code });
