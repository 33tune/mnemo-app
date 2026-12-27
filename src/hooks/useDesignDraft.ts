"use client";
import { useEffect } from "react";
import { usePostStyle } from "@/hooks/useWall";
import { lookIsEmpty, postDesignLockedForMe, saveMyProPrefs, useMyPremium, useMyPro, type PostLook } from "@/lib/pro";
import { DESIGN_DRAFT_KEY, readDraft } from "@/lib/postDesign";

const strip = (l: PostLook | undefined): PostLook => { const { style: _s, ...rest } = l ?? {}; return rest; };

/** Quien probó cosas Pro y después pagó: su borrador se pone solo (una vez). */
export function useApplyDesignDraft() {
  const pro = useMyPro();
  const ps = usePostStyle();
  const isPro = !!pro;
  const premium = !!useMyPremium();
  useEffect(() => {
    if (!pro && !premium) return;
    let raw: string | null = null;
    try { raw = localStorage.getItem(DESIGN_DRAFT_KEY); } catch { return; }
    const d = readDraft(raw);
    if (!raw) return;
    if (!pro) {
      // Premium without Pro: the style is theirs now; the Pro parts (caja, blinkies, mascota) keep waiting in the draft.
      if (d && postDesignLockedForMe() === false) ps.setStyle(d.style);
      try {
        if (!d || lookIsEmpty(d.look)) localStorage.removeItem(DESIGN_DRAFT_KEY);
        else localStorage.setItem(DESIGN_DRAFT_KEY, JSON.stringify({ ...d, style: {} }));
      } catch { /* sin almacenamiento */ }
      return;
    }
    try { localStorage.removeItem(DESIGN_DRAFT_KEY); } catch { /* sin almacenamiento */ }
    if (!d) return;
    ps.setStyle(d.style);
    saveMyProPrefs({ ...pro.prefs, saved: pro.prefs.saved ?? [], plain: undefined, active: undefined, look: strip(d.look) }).then(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro, premium]);
}
