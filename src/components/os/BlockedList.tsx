"use client";
/** Vos › Cuenta › Personas bloqueadas (2026-12-27): who I blocked, and the way back. */
import React, { useEffect, useState } from "react";
import { unblockUser, useBlocks } from "@/lib/blocks";
import { createClient } from "@/lib/supabase/client";
import { unknownAuthor, wallAuthors } from "@/lib/wallAuthors";
import { Avatar } from "@/components/wall/WallParts";
import type { PostAuthor } from "@/lib/wall";
import { shellToast } from "./ShellToast";

export function BlockedList() {
  const blocked = useBlocks();
  const [who, setWho] = useState<Map<string, PostAuthor>>(new Map());
  const key = [...blocked].join();
  useEffect(() => {
    if (!key) return;
    let on = true;
    wallAuthors(createClient(), key.split(",")).then(m => { if (on) setWho(m); }, () => {});
    return () => { on = false; };
  }, [key]);
  if (!blocked.size) return <p className="ml-vos__note">No bloqueaste a nadie. Para bloquear, abre un post de esa persona y toca los tres puntos.</p>;
  return (
    <>
      <div className="ml-vos__card">
        {[...blocked].map(id => {
          const a = who.get(id) ?? unknownAuthor(id);
          return (
            <div key={id} className="ml-vos__row ml-blk__row">
              <Avatar a={a} size={34} />
              <span className="ml-vos__label" data-no-i18n="">@{a.handle || "…"}</span>
              <button type="button" className="ml-btn ml-btn--sm ml-btn--secondary"
                onClick={() => { void unblockUser(id).then(ok => shellToast(ok ? "Bloqueo quitado" : "No se pudo. Prueba de nuevo.")); }}>Quitar bloqueo</button>
            </div>
          );
        })}
      </div>
      <p className="ml-vos__note">No ves lo que publican y no pueden escribir en tu muro. Nadie sabe que lo bloqueaste.</p>
    </>
  );
}
