import { defineConfig } from "@playwright/test";
const baseURL = process.env.GIFT_HEIST_TEST_URL ?? "http://127.0.0.1:5175";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 75_000,
  use: { baseURL, trace: "retain-on-failure" },
  webServer: process.env.GIFT_HEIST_TEST_URL
    ? undefined
    : {
        command: "npm run dev:local",
        url: baseURL,
        env: { GIFT_HEIST_PORT: "5175" },
        reuseExistingServer: false,
      },
});
