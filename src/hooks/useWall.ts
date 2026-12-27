"use client";
/**
 * Muro (2026-11-25): the data side of the wall (the back of each card), of "tu
 * celular" (Feed, Mi muro, Avisos) and of the post style remembered between
 * posts. Reads go through /api/wall, /api/feed, /api/activity, /api/me;
 * writes are RPCs (post_wall, toggle_post_like, report_post, set_post_style).
 */
import { bench } from "@/lib/devBench";
import { cleanMarks } from "@/lib/postMarks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadBlocks, useBlocks } from "@/lib/blocks";
import { POST_TEST, onPostRefused } from "@/lib/postImages";
import { createClient } from "@/lib/supabase/client";
import { apiJson } from "@/lib/api/direct";
import { useViewerId } from "@/lib/viewer";
import { bumpCommentCount } from "@/hooks/useComments";
import { titledBody, cleanPostStyle, wallError, postSortAt, type ActivityItem, type PostAuthor, type PostStyle, type WallPost } from "@/lib/wall";
import { isVerifyError, requestVerify } from "@/lib/verify";
import { track } from "@/lib/track";
import { cleanFreeDesigns, type FreeDesign } from "@/lib/postDesign";

const json = apiJson;

// ── Shared post actions (wall, replies, feed) ────────────────────────────────

/** Like / unlike with an optimistic update; `apply` patches the post everywhere it shows. */
export async function togglePostLike(id: string): Promise<{ liked: boolean; n: number } | null> {
  const { data, error } = await createClient().rpc("toggle_post_like", { p_id: id });
  if (error) { if (isVerifyError(error)) requestVerify(); return null; }
  track("wall_like");
  const row = (Array.isArray(data) ? data[0] : data) as { liked: boolean; n: number } | undefined;
  return row ? { liked: !!row.liked, n: Number(row.n) } : null;
}
export async function reportPost(id: string): Promise<boolean> {
  const { error } = await createClient().rpc("report_post", { p_id: id });
  return !error;
}
export async function deletePost(id: string): Promise<boolean> {
  const { error } = await createClient().from("comments").delete().eq("id", id);
  return !error;
}

/** Publish on a wall or answer a post: the one door to post_wall_v2. What comes back is the error to show (null = published). */
export async function sendPost({ owner, body, style, parent, attach, title }: {
  owner: string; body: string; style: PostStyle; parent?: string | null; attach?: { ownerId: string; key: string; src: string } | null; title?: string;
}): Promise<string | null> {
  const m = cleanMarks(style.m, body.length), st: PostStyle = { ...cleanPostStyle(style), ...(m.length ? { m } : null) };
  const { error } = await createClient().rpc(POST_TEST ? "post_wall_test" : "post_wall_v2", {
    p_owner: owner, p_body: title && !parent ? titledBody(title, body, !!attach) : body, p_parent: parent ?? null, p_style: Object.keys(st).length ? st : null,
    p_attach: attach && !parent ? { o: attach.ownerId, k: attach.key, s: attach.src } : null,
    ...(title !== undefined && !parent ? { p_title: title } : null),
  });
  if (!error) return null;
  if (isVerifyError(error)) requestVerify();
  return wallError(error.message);
}

// ── One wall ─────────────────────────────────────────────────────────────────

export interface WallState {
  posts: WallPost[];
  loaded: boolean;
  more: boolean;
  off: boolean;
  viewer: string | null | undefined;
  isOwner: boolean;
  canWrite: boolean;
  replies: Record<string, WallPost[] | undefined>;
  loadMore: () => void;
  loadReplies: (id: string) => void;
  post: (body: string, style: PostStyle, parent?: string | null, attach?: { ownerId: string; key: string; src: string } | null, title?: string) => Promise<string | null>;
  like: (id: string) => void;
  remove: (id: string) => void;
  report: (id: string) => Promise<boolean>;
  pin: (id: string, on: boolean) => void;
  repost: (id: string) => void;
}

const patchPost = (list: WallPost[], id: string, f: (p: WallPost) => WallPost) => list.map(p => (p.id === id ? f(p) : p));
/** A post's place in a list (the same post can show once written and once reposted). */
export const postKey = (p: WallPost) => (p.repost ? `r:${p.repost.id}` : p.id);

/** Repost / un-repost a wall post on my own wall (Recursos, 2026-11-28). */
export async function togglePostRepost(id: string): Promise<{ reposted: boolean; n: number } | null> {
  const { data, error } = await createClient().rpc("toggle_post_repost", { p_post: id });
  if (error) { if (isVerifyError(error)) requestVerify(); return null; }
  track("repost", { kind: "post" });
  const row = (Array.isArray(data) ? data[0] : data) as { reposted: boolean; n: number } | undefined;
  return row ? { reposted: !!row.reposted, n: Number(row.n) } : null;
}

/** `live = false` (widgets de la sala): sin canal de Realtime; la página se lee una vez. */
export function useWall(owner: string | undefined, open: boolean, live = true): WallState {
  const viewer = useViewerId();
  const [all, setPosts] = useState<WallPost[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [more, setMore] = useState(false);
  const [off, setOff] = useState(false);
  const [said, setReplies] = useState<Record<string, WallPost[] | undefined>>({});
  // Nobody I blocked, except on their own wall: whoever goes there wants to see it.
  const blocked = useBlocks();
  const shows = useCallback((p: WallPost) => !blocked.has(p.author.id) || p.author.id === owner, [blocked, owner]);
  const posts = useMemo(() => (blocked.size ? all.filter(shows) : all), [all, blocked, shows]);
  const replies = useMemo(() => (blocked.size ? Object.fromEntries(Object.entries(said).map(([k, v]) => [k, v?.filter(shows)])) : said), [said, blocked, shows]);
  const isOwner = !!viewer && viewer === owner;

  const fetchPage = useCallback((before?: string) => {
    if (!owner) return Promise.resolve(null);
    const q = new URLSearchParams({ owner });
    if (before) q.set("before", before);
    return json<{ posts: WallPost[]; more: boolean; off: boolean }>(`/api/wall?${q}`);
  }, [owner]);

  const reload = useCallback(() => Promise.all([fetchPage(), loadBlocks()]).then(([d]) => {
    if (!d) return;
    setPosts(d.posts); setMore(d.more); setOff(d.off); setLoaded(true);
  }), [fetchPage]);

  const loadReplies = useCallback((id: string) => {
    json<{ posts: WallPost[] }>(`/api/wall?parent=${id}`).then(d => { if (d) setReplies(r => ({ ...r, [id]: d.posts })); });
  }, []);

  useEffect(() => {
    if (!open || !owner) return;
    setLoaded(false);
    reload();
  }, [open, owner, reload]);

  // Live: someone wrote on this wall → reload the first page (and open threads).
  const openThreads = useRef<string[]>([]);
  openThreads.current = Object.keys(replies);
  useEffect(() => {
    if (!open || !owner || !live) return;
    const sb = createClient();
    const ch = sb.channel(`wall-${owner}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comments", filter: `profile_user_id=eq.${owner}` }, payload => {
        const row = payload.new as { parent_id?: string | null };
        if (row.parent_id) { if (openThreads.current.includes(row.parent_id)) loadReplies(row.parent_id); }
        reload();
      })
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [open, owner, live, reload, loadReplies]);

  // My picture did not pass: that post is gone from the database.
  useEffect(() => onPostRefused(key => setPosts(prev => prev.filter(p => p.attach?.key !== key))), []);

  const loadMore = useCallback(() => {
    const last = all[all.length - 1];
    if (!last) return;
    fetchPage(postSortAt(last)).then(d => {
      if (!d) return;
      setPosts(prev => [...prev, ...d.posts.filter(c => !prev.some(p => postKey(p) === postKey(c)))]);
      setMore(d.more);
    });
  }, [all, fetchPage]);

  const post = useCallback(async (body: string, style: PostStyle, parent?: string | null, attach?: { ownerId: string; key: string; src: string } | null, title?: string): Promise<string | null> => {
    if (!owner) return wallError(undefined);
    const e = await sendPost({ owner, body, style, parent, attach, title });
    if (e) return e;
    track("wall_post", { owner, reply: !!parent, fx: style.fx ?? null, attach: !!attach, title: !!title });
    if (parent) {
      loadReplies(parent);
      setPosts(prev => patchPost(prev, parent, p => ({ ...p, replies: p.replies + 1 })));
    } else {
      await reload();
      bumpCommentCount(owner, 1);
    }
    return null;
  }, [owner, reload, loadReplies]);

  const like = useCallback((id: string) => {
    const flip = (p: WallPost) => ({ ...p, liked: !p.liked, likes: Math.max(0, p.likes + (p.liked ? -1 : 1)) });
    setPosts(prev => patchPost(prev, id, flip));
    setReplies(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v ? patchPost(v, id, flip) : v])));
    togglePostLike(id).then(res => {
      if (!res) { setPosts(prev => patchPost(prev, id, flip)); return; }
      const fix = (p: WallPost) => ({ ...p, liked: res.liked, likes: res.n });
      setPosts(prev => patchPost(prev, id, fix));
      setReplies(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v ? patchPost(v, id, fix) : v])));
    });
  }, []);

  const remove = useCallback((id: string) => {
    const top = posts.some(p => p.id === id);
    setPosts(prev => prev.filter(p => p.id !== id));
    setReplies(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v?.filter(p => p.id !== id)])));
    if (!top) setPosts(prev => prev.map(p => (replies[p.id]?.some(x => x.id === id) ? { ...p, replies: Math.max(0, p.replies - 1) } : p)));
    deletePost(id).then(ok => {
      if (!ok) reload();
      else if (top && owner) bumpCommentCount(owner, -1);
    });
  }, [posts, replies, reload, owner]);

  const report = useCallback((id: string) => reportPost(id), []);

  const pin = useCallback((id: string, on: boolean) => {
    if (!isOwner) return;
    setPosts(prev => {
      const next = prev.map(p => ({ ...p, pinned: p.id === id ? on : on ? false : p.pinned }));
      return [...next.filter(p => p.pinned), ...next.filter(p => !p.pinned)];
    });
    createClient().rpc("pin_post", { p_id: id, p_on: on }).then(({ error }) => { if (error) reload(); });
  }, [isOwner, reload]);

  const repost = useCallback((id: string) => {
    const flip = (p: WallPost) => ({ ...p, reposted: !p.reposted, reposts: Math.max(0, (p.reposts ?? 0) + (p.reposted ? -1 : 1)) });
    setPosts(prev => patchPost(prev, id, flip));
    togglePostRepost(id).then(res => {
      if (!res) { setPosts(prev => patchPost(prev, id, flip)); return; }
      setPosts(prev => patchPost(prev, id, p => ({ ...p, reposted: res.reposted, reposts: res.n })));
      // My own wall shows what I repost: reload it.
      if (isOwner) reload();
    });
  }, [isOwner, reload]);

  return {
    posts, loaded, more, off, viewer, isOwner, canWrite: !!viewer && (isOwner || !off), replies,
    loadMore, loadReplies, post, like, remove, report, pin, repost,
  };
}

// ── The owner's wall settings (who can write) ────────────────────────────────

export function useWallSettings(): { off: boolean; setOff: (v: boolean) => void } {
  const viewer = useViewerId();
  const [off, setOffState] = useState(false);
  useEffect(() => {
    if (!viewer) return;
    createClient().from("profiles").select("comments_off").eq("user_id", viewer).maybeSingle()
      .then(({ data }) => setOffState(!!data?.comments_off));
  }, [viewer]);
  const setOff = useCallback((v: boolean) => {
    if (!viewer) return;
    setOffState(v);
    createClient().from("profiles").update({ comments_off: v }).eq("user_id", viewer).then(({ error }) => { if (error) setOffState(!v); });
  }, [viewer]);
  return { off, setOff };
}

// ── The style I write with (remembered: last + recent) ───────────────────────

let styleCache: { last: PostStyle | null; recent: PostStyle[] } | null = null;
// 2026-12-09: the free designs (up to 2) live in the same post_style (designs), read by the same query.
let designsCache: FreeDesign[] | null = null;
const designSubs = new Set<(d: FreeDesign[]) => void>();
const setDesignsCache = (d: FreeDesign[]) => { designsCache = d; designSubs.forEach(f => f(d)); };
let styleLoad: Promise<void> | null = null;
function loadPostStyle(viewer: string): Promise<void> {
  if (styleCache) return Promise.resolve();
  if (!styleLoad) {
    styleLoad = Promise.resolve(createClient().from("profiles").select("post_style").eq("user_id", viewer).maybeSingle()).then(({ data }) => {
      const ps = (data?.post_style ?? null) as { last?: PostStyle; recent?: PostStyle[]; designs?: unknown } | null;
      styleCache = { last: ps?.last ? cleanPostStyle(ps.last) : null, recent: (ps?.recent ?? []).map(cleanPostStyle) };
      setDesignsCache(cleanFreeDesigns(ps?.designs));
    }, () => { styleLoad = null; });
  }
  return styleLoad;
}

/** My saved free designs (Diseñar post › Guardar diseño) and how to save the whole list. */
export function useFreeDesigns(): { designs: FreeDesign[]; save: (next: FreeDesign[]) => Promise<boolean> } {
  const viewer = useViewerId();
  const [designs, setDesigns] = useState<FreeDesign[]>(() => designsCache ?? []);
  useEffect(() => {
    designSubs.add(setDesigns);
    if (designsCache) setDesigns(designsCache);
    else if (viewer) void loadPostStyle(viewer);
    return () => { designSubs.delete(setDesigns); };
  }, [viewer]);
  const save = useCallback(async (next: FreeDesign[]) => {
    const clean = cleanFreeDesigns(next);
    const prev = designsCache ?? [];
    setDesignsCache(clean);
    if (bench.offline) return true;
    const { error } = await createClient().rpc("set_post_designs", { p: clean });
    if (error) { setDesignsCache(prev); return false; }
    return true;
  }, []);
  return { designs, save };
}

/** The style being written with right now, shared by everyone who uses it (2026-12-09): the writer, «Diseños» and
 * «Diseñar post» each called usePostStyle(), and each one had its own copy, so a design picked there never reached
 * the post that was sent. */
let curStyle: PostStyle | undefined;
const curSubs = new Set<(s: PostStyle) => void>();
const setCurStyle = (s: PostStyle) => { curStyle = s; curSubs.forEach(f => f(s)); };

export function usePostStyle(): { style: PostStyle; setStyle: (s: PostStyle) => void; recent: PostStyle[]; remember: (s: PostStyle) => void } {
  const viewer = useViewerId();
  const [style, setLocal] = useState<PostStyle>(() => curStyle ?? styleCache?.last ?? {});
  const [recent, setRecent] = useState<PostStyle[]>(() => styleCache?.recent ?? []);
  useEffect(() => {
    curSubs.add(setLocal);
    if (curStyle !== undefined) setLocal(curStyle);
    return () => { curSubs.delete(setLocal); };
  }, []);
  useEffect(() => {
    if (!viewer) return;
    void loadPostStyle(viewer).then(() => {
      if (!styleCache) return;
      if (curStyle === undefined && styleCache.last) setCurStyle(styleCache.last);
      setRecent(styleCache.recent);
    });
  }, [viewer]);
  const setStyle = useCallback((s: PostStyle) => setCurStyle(s), []);
  const remember = useCallback((s: PostStyle) => {
    const st = cleanPostStyle(s);
    if (!Object.keys(st).length) return;
    const key = JSON.stringify(st);
    const rec = [st, ...(styleCache?.recent ?? []).filter(r => JSON.stringify(r) !== key)].slice(0, 5);
    styleCache = { last: st, recent: rec };
    setRecent(rec);
    // supabase-js no manda un .rpc() hasta que alguien lo espera.
    if (!bench.offline) createClient().rpc("set_post_style", { p_style: st }).then(() => undefined);
  }, []);
  return { style, setStyle, recent, remember };
}

// ── Me (the mini card at the bottom-left) + my unread notices ────────────────

let meCache: PostAuthor | null | undefined;
const meSubs = new Set<(a: PostAuthor | null) => void>();
const unreadSubs = new Set<(n: number) => void>();
let unreadNow = 0;
const setUnread = (n: number) => { unreadNow = n; unreadSubs.forEach(f => f(n)); };

export function useMe(): PostAuthor | null | undefined {
  const viewer = useViewerId();
  const [me, setMe] = useState<PostAuthor | null | undefined>(meCache);
  useEffect(() => {
    if (viewer === undefined) return;
    if (viewer === null) { setMe(null); return; }
    meSubs.add(setMe);
    if (meCache === undefined) {
      json<{ me: PostAuthor | null }>("/api/me").then(d => { meCache = d?.me ?? null; meSubs.forEach(f => f(meCache ?? null)); });
    } else setMe(meCache);
    return () => { meSubs.delete(setMe); };
  }, [viewer]);
  return viewer === null ? null : me;
}

/** Notices since I last opened Avisos (wall posts, replies, likes) — on load, on focus and every 5 min (2026-12-11).
 * 2026-12-01 (load: my_unread_activity was the database's heaviest call): ONE shared poller for the whole page, however
 * many screens show the dot, and never twice within 30 s. */
let unreadIv: number | null = null;
let unreadAt = 0;
let unreadUser: string | null = null;
const unreadRefresh = (force?: boolean) => {
  if (!unreadUser || document.visibilityState !== "visible") return;
  if (!force && Date.now() - unreadAt < 60_000) return;
  unreadAt = Date.now();
  createClient().rpc("my_unread_activity").then(({ data }) => setUnread(Number(data ?? 0)), () => {});
};
const unreadOnVis = () => unreadRefresh();
export function useUnreadActivity(enabled: boolean): number {
  const viewer = useViewerId();
  const [n, setN] = useState(unreadNow);
  useEffect(() => {
    if (!enabled || !viewer) return;
    unreadSubs.add(setN);
    setN(unreadNow);
    if (unreadUser !== viewer) { unreadUser = viewer; unreadAt = 0; }
    unreadRefresh();
    if (unreadIv === null) {
      unreadIv = window.setInterval(() => unreadRefresh(true), 300_000); // 2026-12-11 (Supabase logs): was 2 min
      document.addEventListener("visibilitychange", unreadOnVis);
    }
    return () => {
      unreadSubs.delete(setN);
      if (!unreadSubs.size && unreadIv !== null) { window.clearInterval(unreadIv); unreadIv = null; document.removeEventListener("visibilitychange", unreadOnVis); }
    };
  }, [enabled, viewer]);
  return n;
}
export function markActivitySeen() {
  createClient().rpc("mark_comments_seen").then(() => setUnread(0));
}

// ── Feed and Avisos ──────────────────────────────────────────────────────────

export function useActivity(open: boolean): { items: ActivityItem[]; loaded: boolean } {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!open) return;
    json<{ items: ActivityItem[] }>("/api/activity").then(d => { setItems(d?.items ?? []); setLoaded(true); markActivitySeen(); });
  }, [open]);
  return { items, loaded };
}
