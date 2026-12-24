import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
const app = fileURLToPath(new URL("../../", import.meta.url));
const credentials = JSON.parse(readFileSync(new URL("../../data/local-demo/credentials.json", import.meta.url), "utf8"));
const source = new DatabaseSync(fileURLToPath(new URL("../../test-results/aws-stage-20261027/walkthrough-snapshot.db", import.meta.url)), { readOnly: true });
const cover = source.prepare("SELECT poster_url FROM events WHERE status='published' AND poster_url LIKE '/growth-covers/%.webp' LIMIT 1").get()?.poster_url;
source.close();
const base = process.env.CONVENE_URL || "https://40.192.35.106";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const checks = [];
try {
  const noScript = await browser.newContext({ javaScriptEnabled: false, ignoreHTTPSErrors: false });
  const safeForm = await noScript.newPage();
  await safeForm.goto(`${base}/login`);
  if (await safeForm.locator("form").first().getAttribute("method") !== "post") throw new Error("Sign-in fallback must use POST");
  if (await safeForm.getByRole("button", { name: "Sign in", exact: true }).isEnabled()) throw new Error("Sign-in must wait for hydration");
  await noScript.close();
  checks.push({ preHydrationFormSafe: true });
  for (const [role, routes] of Object.entries({
    student: ["dashboard", "events", "passport", "journey", "grove", "calendar", "recommendations", "projects", "showcase", "leaderboards"],
    organizer: ["dashboard", "organizer", "organizer/events", "organizer/registrations", "organizer/analytics", "organizer/team"],
    administrator: ["dashboard", "admin"],
  })) {
    const context = await browser.newContext({ ignoreHTTPSErrors: false });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(120000);
    await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
    await page.getByLabel("Email address").fill(credentials[role].email);
    await page.getByLabel("Password", { exact: true }).fill(credentials[role].password);
    const signInButton = page.getByRole("button", { name: "Sign in", exact: true });
    await expect(signInButton).toBeEnabled({ timeout: 30000 });
    await signInButton.click();
    try { await page.waitForURL("**/dashboard", { timeout: 30000 }); }
    catch { throw new Error(`${role} sign-in did not reach dashboard; path=${new URL(page.url()).pathname}`); }
    for (const route of routes) {
      console.log(`Checking ${role}/${route}`);
      const response = await context.request.get(`${base}/${route}`, { timeout: 30000 });
      if (!response.ok() || new URL(response.url()).pathname !== `/${route}`) throw new Error(`${role}/${route}: HTTP ${response.status()} at ${response.url()}`);
      if (!(await response.text()).includes("<h1")) throw new Error(`${role}/${route}: heading missing`);
    }
    checks.push({ role, pages: routes.length, passed: true });
    await context.close();
  }
  if (!cover) throw new Error("No poster path in walkthrough database");
  const response = await fetch(new URL(cover, base));
  if (!response.ok || !response.headers.get("content-type")?.includes("image/webp")) throw new Error(`Poster failed: ${response.status}`);
  checks.push({ poster: cover, bytes: (await response.arrayBuffer()).byteLength, passed: true });
  console.log(JSON.stringify(checks));
} finally {
  await browser.close();
}