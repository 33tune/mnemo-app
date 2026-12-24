"use client";
/**
 * Perfil público armado de antemano (2026-11-30, costo de Vercel): la página del perfil es la MISMA para todos los
 * visitantes y la entrega la red de Vercel sin trabajar (ISR, renovada cada minuto). Lo que antes decidía el
 * servidor en cada visita se decide acá, en el aparato de quien mira, con las mismas funciones:
 *   · celular o compu (User-Agent, `isMobileUserAgent`) → el recorte del celular (`fitRoomToCard`) y sus copias livianas
 *     (`phonePictures`), igual que antes;
 *   · quién mira (la sesión del navegador) → la visita se cuenta desde acá (la tabla deja insertar a cualquiera) y
 *     nunca la del dueño.
 * La vista pública ya esperaba a medir la pantalla antes de mostrarse, así que no hay un cuadro intermedio.
 */
import { useEffect, useMemo, useState } from "react";
import CanvasBoard from "@/components/canvas/CanvasBoard";
import { fitRoomToCard } from "@/lib/mobileFit";
import { deskPictures, phonePictures } from "@/lib/thumbImages";
import { isMobileUserAgent } from "@/lib/deviceGate";
import { createClient } from "@/lib/supabase/client";
import type { CanvasState } from "@/types";

export default function PublicProfileView({ state, ready, handle, ownerUserId }: {
  state: CanvasState; ready: string[]; handle: string; ownerUserId: string;
}) {
  const [mobile, setMobile] = useState<boolean | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  useEffect(() => { setMobile(isMobileUserAgent(navigator.userAgent)); }, []);

  // The visit, once per page view; never the owner's own.
  useEffect(() => {
    if (mobile === null) return;
    const sb = createClient();
    sb.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id ?? null;
      setViewer(uid);
      if (uid === ownerUserId) return;
      sb.from("profile_views").insert({ profile_user_id: ownerUserId, viewer_user_id: uid, device_type: mobile ? "mobile" : "desktop" })
        .then(({ error }) => { if (error) console.error("[analytics] profile_views insert failed:", error.message, error.code); });
    }, () => {});
  }, [mobile, ownerUserId]);

  const fit = useMemo(() => (mobile ? fitRoomToCard(state) : null), [mobile, state]);
  const initialState = useMemo(
    () => (fit ? phonePictures(fit.state, process.env.NEXT_PUBLIC_SUPABASE_URL || "", new Set(ready))
      : deskPictures(state, process.env.NEXT_PUBLIC_SUPABASE_URL || "", new Set(ready))),
    [fit, state, ready],
  );
  if (mobile === null) return null;
  return (
    <CanvasBoard
      canEdit={false}
      viewerLoggedIn={!mobile && !!viewer && viewer !== ownerUserId}
      userHandle={handle}
      initialState={initialState}
      ownerUserId={ownerUserId}
      mobileFit={fit ?? undefined}
    />
  );
}
