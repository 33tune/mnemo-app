"use client";
import { useEffect, useState } from "react";
import { getLang, LANG_EVENT, type Lang } from "./lang";

/** The app language, live (follows setLang from anywhere). "es" on the server and on the first paint. */
export function useLang(): Lang {
  const [lang, setL] = useState<Lang>("es");
  useEffect(() => {
    setL(getLang());
    const on = (e: Event) => setL((e as CustomEvent<Lang>).detail);
    window.addEventListener(LANG_EVENT, on);
    return () => window.removeEventListener(LANG_EVENT, on);
  }, []);
  return lang;
}
