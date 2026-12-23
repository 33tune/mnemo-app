"use client";
/** Cambiar el @ (una vez cada 14 días: lo decide la base, `profiles_handle_guard`). Lo usan Sala › Tu @ y Vos › Cuenta. */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useViewerId } from "@/lib/viewer";
import { isClaimableHandle } from "@/lib/handles";

export function useHandleChange() {
  const viewer = useViewerId();
  const [current, setCurrent] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [value, setRaw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!viewer) return;
    const sb = createClient();
    sb.from("profiles").select("handle").eq("user_id", viewer).maybeSingle().then(({ data }) => {
      const h = (data?.handle as string | undefined) ?? null;
      setCurrent(h && !h.startsWith("temp_") ? h : null);
    });
    sb.rpc("my_handle_next_change").then(({ data }) => setNext((data as string | null) ?? null));
  }, [viewer]);
  const change = async () => {
    const h = value.trim().toLowerCase().replace(/^@/, "");
    setMsg(null);
    if (!viewer || h === current) return;
    if (!isClaimableHandle(h)) { setMsg("Usa de 3 a 20 letras, números, - o _."); return; }
    setBusy(true);
    const sb = createClient();
    const { data: free } = await sb.rpc("handle_available", { h });
    if (!free) { setBusy(false); setMsg("Ese nombre ya está ocupado."); return; }
    const { error } = await sb.from("profiles").update({ handle: h }).eq("user_id", viewer);
    setBusy(false);
    if (error) {
      setMsg(error.message.includes("handle_cooldown") ? "Solo puedes cambiarlo una vez cada 14 días."
        : error.message.includes("handle_taken") || error.code === "23505" ? "Ese nombre ya está ocupado." : "No se pudo cambiar. Prueba de nuevo.");
      return;
    }
    window.location.reload();
  };
  return {
    current, value, msg, busy, change,
    waitUntil: next && Date.parse(next) > Date.now() ? new Date(next) : null,
    setValue: (v: string) => setRaw(v.toLowerCase().replace(/[^a-z0-9_@-]/g, "").slice(0, 21)),
  };
}
