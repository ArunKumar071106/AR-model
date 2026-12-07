import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import cameraPlugin from "./scripts/camera-plugin.mjs";
export default defineConfig({
  optimizeDeps: { exclude: ["@google/model-viewer"] },
  plugins: [cameraPlugin(), react(), tailwind()],
  build: { chunkSizeWarningLimit: 1200 },
});
