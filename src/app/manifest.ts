import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest. Makes the site installable and lets PWABuilder package it as an Android app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "GeckoFinance",
    short_name: "GeckoFinance",
    description:
      "Honest risk grades for Solana tokens and tokenized stocks. Research tool, not financial advice.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0b08",
    theme_color: "#0a0b08",
    categories: ["finance"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
