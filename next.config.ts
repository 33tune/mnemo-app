import type { NextConfig } from "next";

// Security headers (audit 2026-10-26). No script CSP on purpose: the landing,
// Google Fonts, Supabase Storage and users' own fonts / cursors / images come
// from several origins — a strict policy needs its own pass with real QA.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No one can frame the app (clickjacking on the editor / login).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  // payment: the Paddle checkout (an iframe) may offer Apple Pay / Google Pay.
  { key: "Permissions-Policy", value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://buy.paddle.com" "https://sandbox-buy.paddle.com")' },
];

/** Where the pictures of posts are served from (Cloudflare R2, docs/imagenes-posts.md). NEXT_PUBLIC_POST_IMAGES_URL=off in Vercel turns uploading off. */
const PICTURES = process.env.NEXT_PUBLIC_POST_IMAGES_URL || "https://img.mylandimg.online";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_POST_IMAGES_URL: PICTURES === "off" ? "" : PICTURES,
  },
  poweredByHeader: false,
  // MyLand OS (Etapa 4b): Social's routes open your own room with that view (CanvasBoard reads ?social=). A redirect
  // here costs no function; the query (?tab=…, a private room's ?k=…) goes along.
  async redirects() {
    return [
      // 2026-12-29: la tienda se llamaba /pro. Los links de antes (mails, bios, un pago a medio hacer) siguen llegando, con sus parámetros.
      { source: "/pro", destination: "/store", permanent: false },
      { source: "/social", destination: "/dashboard?social=feed", permanent: false },
      { source: "/social/explorar", destination: "/dashboard?social=explorar", permanent: false },
      { source: "/social/salas", destination: "/dashboard?social=feed", permanent: false },
      { source: "/social/salas/:id", destination: "/dashboard?social=feed", permanent: false },
    ];
  },
  async headers() {
    // 2026-11-29: static pictures / videos of the landing, login and the logo stay in the browser for a week (they
    // only revalidate after that), so a returning visitor downloads them once.
    const week = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/landing/:path*", headers: week },
      { source: "/news/:path*", headers: week },
      { source: "/editor/:path*", headers: week },
      { source: "/logo.webp", headers: week },
      // Only the badge pictures: the /pro page itself must not be cached.
      { source: "/pro/:file(.+\\.webp)", headers: week },
      // 2026-12-01: the pet sprite sheets (each visitor of a Pro room / post asked them again).
      { source: "/pets/:file(.+\\.png)", headers: week },
      { source: "/temas/:file(.+\\.(?:webp|svg))", headers: week },
      // 2026-12-19: the mascot of the paywalls and /pro (if a picture changes, rename it).
      { source: "/mascot/:path*", headers: week },
    ];
  },
};

export default nextConfig;
