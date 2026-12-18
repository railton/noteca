import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as {
  version: string;
};

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replaceAll("\\", "/");
          if (!norm.includes("node_modules")) return;
          if (norm.includes("@codemirror") || norm.includes("@lezer"))
            return "editor-code";
          if (norm.includes("@tiptap") || norm.includes("prosemirror"))
            return "editor-visual";
          if (
            norm.includes("remark") ||
            norm.includes("unified") ||
            norm.includes("mdast") ||
            norm.includes("micromark") ||
            norm.includes("unist") ||
            norm.includes("vfile") ||
            norm.includes("character-entities") ||
            norm.includes("decode-named-character-reference")
          )
            return "markdown";
          if (norm.includes("lucide-react")) return "icons";
          if (
            norm.includes("/react/") ||
            norm.includes("/react-dom/") ||
            norm.includes("/scheduler/") ||
            norm.includes("/zustand/")
          )
            return "vendor-react";
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["tests/setup.ts"],
    include: ["tests/**/*.test.ts?(x)"],
    testTimeout: 15000,
  },
});
