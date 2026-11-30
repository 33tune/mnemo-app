/** What a read endpoint answers: the same object from /api/* (server) and from directApi.ts (browser). */
export type ApiResult = { status: number; body: unknown };
export const ok = (body: unknown): ApiResult => ({ status: 200, body });
export const bad = (error: string): ApiResult => ({ status: 400, body: { error } });
