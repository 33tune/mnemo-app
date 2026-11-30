/**
 * Where the site's own pictures / videos live (2026-11-30, Vercel's bill): the landing, news and editor samples are
 * served by Supabase Storage (public bucket "site", same paths as public/), not by Vercel. Without the Supabase URL
 * it falls back to the app's own /public copies (they are kept: saved cards point at "/editor/..." samples).
 */
export const ASSET = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site`
  : "";
