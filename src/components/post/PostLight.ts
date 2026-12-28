"use client";
/** The Feed in light (2026-12-28): the pieces inside know it without everybody passing it along. */
import { createContext, useContext } from "react";

export const PostLight = createContext(false);
export const usePostLight = (): boolean => useContext(PostLight);
export const LIGHT = { ink: "#17181c", bg: "#f1f1f4" } as const;
export const DARK = { ink: "#f5f5f7", bg: "#000000" } as const;
