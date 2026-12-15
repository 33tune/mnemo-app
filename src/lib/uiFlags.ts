"use client";
/** Who sees what while things are being tried: ui_flags() — admins see Widgets first. */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface UiFlags { admin: boolean; widgets: boolean }
let flagsP: Promise<UiFlags> | null = null;
let flagsV: UiFlags | null = null;
export function loadUiFlags(): Promise<UiFlags> {
  if (!flagsP) flagsP = Promise.resolve(createClient().rpc("ui_flags")).then(
    ({ data }) => (flagsV = { admin: false, widgets: false, ...((data ?? {}) as Partial<UiFlags>) }),
    () => (flagsV = { admin: false, widgets: false }),
  );
  return flagsP;
}
export function useUiFlags(): UiFlags | null {
  const [f, setF] = useState<UiFlags | null>(flagsV);
  useEffect(() => { let alive = true; void loadUiFlags().then(v => { if (alive) setF(v); }); return () => { alive = false; }; }, []);
  return f;
}
