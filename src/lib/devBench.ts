/** /dev/feed only (404 in production): while `offline`, what is chosen or saved stays in the page — nothing is written to the database. `wait` / `fail`: an upload that takes that long, or does not pass. */
export const bench: { offline: boolean; pics: string[]; wait: number; fail: boolean } = { offline: false, pics: [], wait: 0, fail: false };
