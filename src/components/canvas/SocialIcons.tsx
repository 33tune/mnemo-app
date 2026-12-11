"use client";
import { useState } from "react";
import { type Coin, COIN_COLORS, COIN_LABELS, walletCoin } from "@/lib/wallets";
import { NETWORKS, NETWORK_BY_ID, networkOf } from "@/lib/networks";

export type Platform =
  | "discord" | "instagram" | "spotify" | "tiktok" | "github"
  | "twitter" | "twitch" | "youtube" | "steam" | "telegram"
  | "linkedin" | "facebook" | "soundcloud" | "link"
  // v6 (5a, 2026-12-07): the new networks (lib/networks.ts, drawn from their own paths).
  | "snapchat" | "paypal" | "roblox" | "cashapp" | "venmo" | "playstation" | "whatsapp" | "applemusic" | "gitlab" | "reddit" | "vk"
  | "bluesky" | "namemc" | "onlyfans" | "kick" | "pinterest" | "lastfm" | "letterboxd" | "kofi" | "buymeacoffee" | "threads"
  | "patreon" | "signal" | "pixiv" | "gmail" | "myanimelist" | "tumblr" | "deviantart"
  // Crypto wallets (2026-11-13): the "url" is an address and the icon copies it.
  | Coin;

const COINS = new Set<string>(Object.keys(COIN_LABELS));
export function isWalletPlatform(p: Platform): p is Coin { return COINS.has(p); }

export const PLATFORM_COLORS: Record<Platform, string> = {
  discord:    "#5865F2",
  instagram:  "#E1306C",
  spotify:    "#1DB954",
  tiktok:     "#ffffff",
  github:     "#ffffff",
  twitter:    "#1DA1F2",
  twitch:     "#9146FF",
  youtube:    "#FF0000",
  steam:      "#c7d5e0",
  telegram:   "#2CA5E0",
  linkedin:   "#0A66C2",
  facebook:   "#1877F2",
  soundcloud: "#FF5500",
  link:       "#aaaaaa",
  ...COIN_COLORS,
  ...newNets("color"),
} as Record<Platform, string>;

export const PLATFORM_LABELS: Record<Platform, string> = {
  discord:    "Discord",
  instagram:  "Instagram",
  spotify:    "Spotify",
  tiktok:     "TikTok",
  github:     "GitHub",
  twitter:    "Twitter / X",
  twitch:     "Twitch",
  youtube:    "YouTube",
  steam:      "Steam",
  telegram:   "Telegram",
  linkedin:   "LinkedIn",
  facebook:   "Facebook",
  soundcloud: "SoundCloud",
  link:       "Link",
  ...COIN_LABELS,
  ...newNets("label"),
} as Record<Platform, string>;

function newNets(k: "color" | "label"): Record<string, string> {
  return Object.fromEntries(NETWORKS.filter(n => n.path).map(n => [n.id, k === "color" ? (n.color === "#000000" || n.color === "#181717" || n.color === "#12161A" ? "#ffffff" : n.color!) : n.label]));
}

export function detectPlatform(url: string): Platform {
  // New networks first, by the link's host (so roblox.com is never taken for x.com).
  const nw = networkOf(url);
  if (nw) return nw.id as Platform;
  const u = url.toLowerCase();
  if (u.includes("discord.gg") || u.includes("discord.com")) return "discord";
  if (u.includes("instagram.com")) return "instagram";
  if (u.includes("spotify.com")) return "spotify";
  if (u.includes("tiktok.com")) return "tiktok";
  if (u.includes("github.com")) return "github";
  if (u.includes("twitter.com") || u.includes("x.com/")) return "twitter";
  if (u.includes("twitch.tv")) return "twitch";
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "youtube";
  if (u.includes("steampowered") || u.includes("steamcommunity")) return "steam";
  if (u.includes("t.me/") || u.includes("telegram.me")) return "telegram";
  if (u.includes("linkedin.com")) return "linkedin";
  if (u.includes("facebook.com") || u.includes("fb.com")) return "facebook";
  if (u.includes("soundcloud.com")) return "soundcloud";
  return walletCoin(url) ?? "link";
}

export function PlatformIcon({ platform, size, color }: { platform: Platform; size: number; color: string }) {
  const p = { width: size, height: size, fill: color, viewBox: "0 0 24 24" };
  const nw = NETWORK_BY_ID.get(platform);
  if (nw?.path) return <svg {...p}><path d={nw.path} /></svg>;

  if (platform === "discord") return (
    <svg {...p}><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
  );
  if (platform === "github") return (
    <svg {...p}><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
  );
  if (platform === "instagram") return (
    <svg {...p}><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
  );
  if (platform === "twitter") return (
    <svg {...p}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
  );
  if (platform === "spotify") return (
    <svg {...p}><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
  );
  if (platform === "tiktok") return (
    <svg {...p}><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.34 6.34 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V9.47a8.16 8.16 0 004.77 1.52V7.45a4.85 4.85 0 01-1-.76z"/></svg>
  );
  if (platform === "twitch") return (
    <svg {...p}><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/></svg>
  );
  if (platform === "youtube") return (
    <svg {...p}><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
  );
  if (platform === "steam") return (
    <svg {...p}><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.497 1.009 2.452-.397.957-1.497 1.41-2.455 1.015zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.252 0-2.265-1.014-2.265-2.265z"/></svg>
  );
  if (platform === "telegram") return (
    <svg {...p}><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.96 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
  );
  if (platform === "linkedin") return (
    <svg {...p}><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
  );
  if (platform === "facebook") return (
    <svg {...p}><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
  );
  // Generic cloud glyph (not the trademarked SoundCloud mark) — consistent
  // with the "link" fallback below, which is also an original shape rather
  // than a scraped brand asset.
  if (platform === "soundcloud") return (
    <svg {...p}><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>
  );

  // Crypto: original simple glyphs of each coin's symbol (not the logos).
  const stroke = { ...p, fill: "none", stroke: color, strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (platform === "btc") return (
    <svg {...stroke}><g transform="rotate(14 12 12)"><path d="M8 5.5h5.2a3.1 3.1 0 0 1 0 6.2H8M8 11.7h6a3.4 3.4 0 0 1 0 6.8H8M8 5.5v13M10.2 3.2v2.3M13.3 3.2v2.3M10.2 18.5v2.3M13.3 18.5v2.3"/></g></svg>
  );
  if (platform === "eth") return (
    <svg {...p}><path d="M12 1.5 5.2 12.3 12 16.2l6.8-3.9z"/><path d="M12 17.6 5.2 13.7 12 22.5l6.8-8.8z" opacity=".75"/></svg>
  );
  if (platform === "sol") return (
    <svg {...p}><path d="M6.6 4.5h14L17.4 8H3.4zM3.4 10.25h14l3.2 3.5h-14zM6.6 16h14l-3.2 3.5H3.4z"/></svg>
  );
  if (platform === "ltc") return (
    <svg {...stroke}><path d="M11 3.5 8.6 19.5H19M5.5 13.6l9-3.6"/></svg>
  );
  if (platform === "doge") return (
    <svg {...stroke}><path d="M8.5 4.5h3.6a7.5 7.5 0 0 1 0 15H8.5zM5 12h8"/></svg>
  );
  if (platform === "xmr") return (
    <svg {...stroke}><path d="M5 16.5V6.5l7 7 7-7v10M2.5 16.5H6M18 16.5h3.5"/></svg>
  );
  if (platform === "usdt") return (
    <svg {...stroke}><path d="M5 5.5h14M12 5.5v14M6.5 11c1.6.9 3.4 1.2 5.5 1.2s3.9-.3 5.5-1.2"/></svg>
  );
  if (platform === "bnb") return (
    <svg {...p}><path d="m12 2.8 3.1 3.1L12 9 8.9 5.9zM12 15l3.1 3.1L12 21.2l-3.1-3.1zM5.9 8.9 9 12l-3.1 3.1L2.8 12zM18.1 8.9l3.1 3.1-3.1 3.1L15 12zM12 9.6 14.4 12 12 14.4 9.6 12z"/></svg>
  );
  if (platform === "trx") return (
    <svg {...stroke}><path d="M3.5 4.5 20.5 8 11 20.5zM3.5 4.5l9.5 7.2 7.5-3.7M13 11.7 11 20.5"/></svg>
  );

  return (
    <svg {...p} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/>
    </svg>
  );
}

export function SocialIconBtn({ platform, url, color, size = 16 }: {
  platform: Platform;
  url: string;
  color: string;
  size?: number;
}) {
  const [hov, setHov] = useState(false);
  const safeUrl = url.startsWith("http") || url.startsWith("mailto:") ? url : `https://${url}`;
  const platColor = PLATFORM_COLORS[platform] ?? color;

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={e => e.stopPropagation()}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      title={PLATFORM_LABELS[platform]}
      style={{
        display:        "flex",
        alignItems:     "center",
        justifyContent: "center",
        width:          size + 10,
        height:         size + 10,
        borderRadius:   "50%",
        background:     hov ? `${platColor}26` : "transparent",
        transition:     "all 0.14s ease",
        transform:      hov ? "translateY(-2px)" : "translateY(0)",
        opacity:        hov ? 1 : 0.68,
        textDecoration: "none",
        flexShrink:     0,
      }}
    >
      <PlatformIcon platform={platform} size={size} color={hov ? platColor : color} />
    </a>
  );
}
