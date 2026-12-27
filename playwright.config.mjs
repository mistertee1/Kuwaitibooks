import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "journeys.spec.mjs",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:8796",
    locale: "ar-KW",
    reducedMotion: "reduce",
    actionTimeout: 6000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: {
          executablePath: process.env.CHROMIUM_PATH || undefined,
        },
      },
    },
    ...["firefox", "webkit"].map((browserName) => ({
      name: browserName,
      use: { browserName },
    })),
  ],
});
