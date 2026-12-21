import fs from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function inlineSwitchPolyfillCss() {
  const switchCss = fs.readFileSync(
    new URL("./node_modules/input-switch-polyfill/input-switch-polyfill.css", import.meta.url),
    "utf8"
  );
  return {
    name: "inline-switch-polyfill-css",
    transform(code, id) {
      if (!id.includes("input-switch-polyfill") || !id.endsWith(".js")) return null;
      const replaced = code.replace(
        /fetch\(import\.meta\.resolve\(['"]\.\/input-switch-polyfill\.css['"]\)\)[\s\S]*?new CSSStyleSheet\(\)\.replace\(css\)\)/,
        () => `new CSSStyleSheet().replace(${JSON.stringify(switchCss)})`
      );
      return replaced === code ? null : { code: replaced, map: null };
    },
  };
}

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist/client",
    target: "es2022",
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  worker: {
    format: "es",
  },
  optimizeDeps: {
    include: ["react", "react-dom/client", "motion/react"],
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: ["terminal.local", ".ngrok-free.app", ".ngrok-free.dev", ".ngrok.app"],
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  plugins: [inlineSwitchPolyfillCss(), react()],
});
