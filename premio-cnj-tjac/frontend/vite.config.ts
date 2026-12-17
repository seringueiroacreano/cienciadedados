import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "path";
import { gasEmulatorPlugin } from "./scripts/gas-emulator-plugin.mjs";

// Gera um único index.html (JS/CSS/imagens embutidos) para ser servido pelo
// HtmlService do Google Apps Script. Em `npm run dev`, o backend é emulado
// localmente executando os próprios arquivos .gs (pasta ../apps-script).
export default defineConfig(({ command }) => ({
  base: "./",
  server: { host: "127.0.0.1", port: 8080, hmr: { overlay: false } },
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true }), command === "serve" && gasEmulatorPlugin()].filter(Boolean),
  build: {
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 100000000,
    cssCodeSplit: false,
    reportCompressedSize: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
