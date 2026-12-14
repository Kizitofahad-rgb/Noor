import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import fs from "node:fs";
import path from "node:path";

/**
 * Emits dist/precache-manifest.json at build time so public/sw.js
 * precaches every compiled JS, CSS, image, and font asset immediately on install.
 */
function emitPrecacheManifestPlugin(): Plugin {
  return {
    name: "noor-precache-manifest",
    apply: "build",
    closeBundle() {
      const distDir = path.resolve(process.cwd(), "dist");
      if (!fs.existsSync(distDir)) return;

      const collected: string[] = [];
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else {
            const rel = "/" + path.relative(distDir, full).replace(/\\/g, "/");
            if (
              rel !== "/sw.js" &&
              rel !== "/precache-manifest.json" &&
              /\.(js|css|html|png|jpg|jpeg|svg|webp|woff|woff2|ico|json)$/i.test(rel)
            ) {
              collected.push(rel);
            }
          }
        }
      };

      walk(distDir);
      fs.writeFileSync(
        path.join(distDir, "precache-manifest.json"),
        JSON.stringify({ generatedAt: new Date().toISOString(), urls: collected }, null, 2)
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), emitPrecacheManifestPlugin()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    hmr: false,
  },
  preview: {
    host: "0.0.0.0",
    port: 3000,
  },
});
