import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: ["index.html", "privacy.html", "community-rules.html", "approve.html"]
    }
  }
});
