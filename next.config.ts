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
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
      { source: "/pro/:path*", headers: week },
    ];
  },
};

export default nextConfig;
