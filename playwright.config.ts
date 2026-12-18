import { defineConfig } from "@playwright/test";

// Na CI, uma falha eventual do runner ganha uma segunda tentativa e deixa
// rastro (passos, rede, DOM) e captura em test-results/. Localmente, uma
// falha continua aparecendo de primeira e nada é gravado.
const ci = !!process.env.CI;

export default defineConfig({
  testDir: "tests/e2e",
  retries: ci ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:1420",
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
    trace: ci ? "retain-on-failure" : "off",
    screenshot: ci ? "only-on-failure" : "off",
  },
  webServer: { command: "pnpm dev", url: "http://127.0.0.1:1420" },
});
