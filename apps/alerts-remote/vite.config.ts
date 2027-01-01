import { defineConfig } from "vite";
import { federation } from "@module-federation/vite";
import { resolve } from "node:path";
export default defineConfig({
  base: "http://127.0.0.1:4174/",
  build: { target: "esnext" },
  preview: {
    host: "127.0.0.1",
    port: 4174,
    strictPort: true,
    cors: { origin: ["http://127.0.0.1:3100", "http://127.0.0.1:3420"] },
  },
  plugins: [
    federation({
      name: "occurrences",
      filename: "remoteEntry.js",
      exposes: { "./Center": resolve("apps/web/alerts.tsx") },
      shared: {
        react: { singleton: true, requiredVersion: false },
        "react-dom": { singleton: true, requiredVersion: false },
        "@tanstack/react-query": { singleton: true, requiredVersion: false },
      },
    }),
  ],
});
