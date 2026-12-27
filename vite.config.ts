import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "#Dogsports",
        short_name: "#Dogsports",
        description: "Modulare Offline-App für Hundesport",
        theme_color: "#111212",
        background_color: "#111212",
        display: "standalone",
        orientation: "portrait",
        lang: "de-DE",
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        navigateFallback: "index.html",
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2}"],
        globIgnores: ["**/node_modules/**", "module-ths.png", "module-ibgh.png"],
      },
    }),
  ],
});
