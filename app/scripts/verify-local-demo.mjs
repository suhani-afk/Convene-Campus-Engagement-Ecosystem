import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const credentials = JSON.parse(
  readFileSync("data/local-demo/credentials.json", "utf8"),
);
const output = "test-results/demo-refresh";
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
try {
  for (const role of ["student", "organizer", "administrator"]) {
    const context = await browser.newContext({
      viewport: { width: 1365, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(120000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3001/login");
    await page.getByLabel("Email address").fill(credentials[role].email);
    await page
      .getByLabel("Password", { exact: true })
      .fill(credentials[role].password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/dashboard", { timeout: 60000 });
    const routes =
      role === "student"
        ? [
            "journey",
            "grove",
            "passport",
            "recommendations",
            "opportunities",
            "projects",
            "showcase",
            "calendar",
            "leaderboards",
            "events",
          ]
        : role === "organizer"
          ? [
              "organizer",
              "organizer/events",
              "organizer/registrations",
              "organizer/analytics",
              "organizer/team",
            ]
          : ["admin", "journey"];
    for (const route of routes) {
      const response = await page.goto(`http://127.0.0.1:3001/${route}`);
      if (!response?.ok())
        throw Error(`${role} ${route}: ${response?.status()}`);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
      await page.screenshot({
        caret: "initial",
        path: `${output}/${role}-${route.replaceAll("/", "-")}-desktop.png`,
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      if (
        !(await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ))
      )
        throw Error(`Overflow: ${route}`);
      await page.screenshot({
        caret: "initial",
        path: `${output}/${role}-${route.replaceAll("/", "-")}-mobile.png`,
        fullPage: true,
      });
      await page.setViewportSize({ width: 1365, height: 900 });
    }
    if (role === "student") {
      await page.goto("http://127.0.0.1:3001/grove");
      const leaf = page.locator(".grove-branch").first();
      await leaf.focus();
      if (!(await leaf.evaluate((e) => document.activeElement === e)))
        throw Error("Tree marker not keyboard focusable");
      await leaf.press("Enter");
      await page
        .getByRole("link", { name: /Read the experience/ })
        .waitFor();
      await page.goto("http://127.0.0.1:3001/journey");
      await page.locator(".journey-compact-paths details summary").first().click();
      await page.locator(".journey-compact-paths details[open]").first().waitFor();
      const blocked = await page.request.post(
        "http://127.0.0.1:3001/api/growth/verify",
        {
          headers: { Origin: "http://127.0.0.1:3001" },
          data: { id: "00000000-0000-4000-a000-000000000000" },
        },
      );
      if (blocked.status() !== 403)
        throw Error("Student verification permission failed");
    }
    if (errors.length) throw Error(errors.join("\n"));
    results.push({ role, pages: routes.length, passed: true });
    await context.close();
  }
  writeFileSync(
    `${output}/verification.json`,
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results));
} finally {
  await browser.close();
}
