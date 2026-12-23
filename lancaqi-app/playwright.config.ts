import { defineConfig, devices } from "@playwright/test";

import { URL_APP } from "./e2e/ambiente/constantes";

/**
 * Testes de navegador: `npm run test:e2e`. O `globalSetup` sobe banco, API, Auth simulado e o
 * build do app. Cada teste cria as próprias empresas, então todos rodam em paralelo.
 *
 * Sem repetição automática: teste instável é defeito a corrigir, não a esconder.
 */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/ambiente/preparar.ts",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 4 : 6,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
    baseURL: URL_APP,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    contextOptions: { reducedMotion: "reduce" },
    screenshot: "only-on-failure",
    // O rastro guarda cookies e respostas inteiras: fica só na máquina de quem desenvolve.
    trace: process.env.CI ? "off" : "retain-on-failure",
  },
});
