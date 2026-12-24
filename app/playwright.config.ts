import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
const database = `file:${resolve("test-results/browser-qa.db")}`;
process.env.DATABASE_URL = database;
export default defineConfig({
  testDir: "./tests/browser",
  outputDir: "./test-results/browser",
  fullyParallel: false,
  workers: 1,
  timeout: 120000,
  expect: { timeout: 30000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL: "http://127.0.0.1:3100",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "node scripts/prepare-browser.mjs && npx next start --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/events",
    timeout: 180000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: database,
      AUTH_URL: "http://127.0.0.1:3100",
      AUTH_SECRET: randomBytes(48).toString("base64url"),
      SMTP_HOST: "",
      AUTH_GOOGLE_ID: "",
      AUTH_GOOGLE_SECRET: "",
    },
  },
});
