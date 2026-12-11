import type { MetadataRoute } from "next";

/** App instalable (2026-12-09): myLand se instala desde el navegador (Android, compu) o con «Agregar a inicio» (iPhone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "myLand",
    short_name: "myLand",
    description: "Tu card, tu sala y tu comunidad.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#121015",
    theme_color: "#121015",
    lang: "es",
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
