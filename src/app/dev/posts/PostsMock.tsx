"use client";
/**
 * /dev/posts (solo dev y Preview): el escritor real con la fila «Diseños» y «Diseñar post».
 * ?v=composer → el escritor (como en el Feed) · ?v=design → abre «Diseñar post» de entrada.
 */
import React, { useEffect, useState } from "react";
import { Composer } from "@/components/wall/WallParts";

export default function PostsMock() {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => { setV(new URLSearchParams(window.location.search).get("v") ?? "composer"); }, []);
  if (!v) return null;
  return (
    <div style={{ minHeight: "100vh", background: "#0e0d11", display: "grid", placeItems: "start center", padding: "40px 12px" }}>
      <div data-shot style={{ width: "min(560px, 100%)", padding: 14, borderRadius: 22, background: "#141318", color: "#f4f2f7", boxShadow: "0 24px 60px rgba(0,0,0,.5)" }}>
        <Composer ink="#f4f2f7" accent="#C6F432" wallBg="#141318" lima placeholder="¿Qué estás pensando?" autoFocus startDesign={v === "design"}
          onSend={async () => "Solo una prueba: no se publica nada."} />
      </div>
    </div>
  );
}
