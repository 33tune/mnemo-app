"use client";
import { useEffect } from "react";

/** Supabase is slow or down for a moment: the session is still there, so try again instead of showing the login. */
export default function Reconnecting() {
  useEffect(() => { const t = window.setTimeout(() => window.location.reload(), 3000); return () => window.clearTimeout(t); }, []);
  return (
    <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#0e0c12", color: "#f6f3f8",
      font: "500 15px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
      Conectando…
    </div>
  );
}
