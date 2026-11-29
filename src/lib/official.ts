/** Cuentas oficiales de myLand (2026-11-29): llevan el logo de myLand al lado del nombre en los posts. */
export const OFFICIAL_HANDLES = new Set(["nico"]);
export const isOfficial = (handle?: string | null) => !!handle && OFFICIAL_HANDLES.has(handle);
