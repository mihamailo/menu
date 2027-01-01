import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "/menu/",
  build: {
    rolldownOptions: {
      onwarn(warning, warn) {
        if (warning.code !== "MODULE_LEVEL_DIRECTIVE") warn(warning);
      },
    },
  },
  plugins: [
    VitePWA({
      manifest: {
        name: "Наше меню",
        short_name: "Меню",
        lang: "ru",
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "./",
        icons: [192, 512].map((size) => ({
          src: size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: [
          "**/*.{html,js,css,png}",
          "assets/nunito-{cyrillic,latin}-wght-*.woff2",
        ],
        navigateFallback: "index.html",
      },
    }),
  ],
});
