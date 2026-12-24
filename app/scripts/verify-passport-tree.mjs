import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";

const student = JSON.parse(
  readFileSync("data/local-demo/credentials.json", "utf8"),
).student;
const directory = "test-results/passport-tree";
mkdirSync(directory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
  });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://127.0.0.1:3001/login");
  await page.getByLabel("Email address").fill(student.email);
  await page.getByLabel("Password", { exact: true }).fill(student.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("http://127.0.0.1:3001/passport");
  await page
    .getByRole("heading", { name: "Identity & entry record" })
    .waitFor();
  if (await page.locator(".passport-entry-list").count())
    throw Error("Experience list leaked onto stamp overview");
  if ((await page.locator(".passport-stamp.earned").count()) !== 12)
    throw Error("Botanical demo does not show all 12 earned category stamps");
  await page.screenshot({
    path: `${directory}/passport-overview-desktop.png`,
    animations: "disabled",
    timeout: 60000,
  });
  await page
    .getByRole("button", { name: /Tech Playground: .* Open category page/ })
    .click();
  await page.getByRole("heading", { name: "Tech Playground" }).waitFor();
  const first = page.locator(".passport-entry-item button").first();
  const title = await first.locator("strong").innerText();
  await first.click();
  await page
    .locator(".passport-entry-detail")
    .getByRole("heading", { name: title })
    .waitFor();
  await page.screenshot({
    path: `${directory}/passport-category-desktop.png`,
    animations: "disabled",
    timeout: 60000,
  });
  await page.getByRole("button", { name: "Previous page" }).click();
  await page
    .getByRole("heading", { name: "Identity & entry record" })
    .waitFor();
  await page.goto("http://127.0.0.1:3001/journey");
  await page.locator(".grove-art-tree").waitFor();
  if ((await page.locator(".grove-branch").count()) !== 12)
    throw Error("Expected one fixed tree marker per earned category");
  await page.locator(".grove-branch").first().click();
  const experienceLink = page.locator(
    ".journey-evidence-card a[href^='/passport#experience-']",
  );
  await experienceLink.waitFor();
  const experienceId = (await experienceLink.getAttribute("href")).split(
    "experience-",
  )[1];
  await page.screenshot({
    path: `${directory}/journey-tree-desktop.png`,
    animations: "disabled",
    timeout: 60000,
  });
  await experienceLink.click();
  await page.locator(`#experience-${experienceId}`).waitFor();
  await page
    .getByRole("heading", { name: "Experience Passport", exact: true })
    .first()
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:3001/passport");
  if (
    !(await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ))
  )
    throw Error("Passport mobile overflow");
  await page.screenshot({
    path: `${directory}/passport-mobile.png`,
    animations: "disabled",
    timeout: 60000,
  });
  await page.goto("http://127.0.0.1:3001/journey");
  if (
    !(await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ))
  )
    throw Error("Journey mobile overflow");
  await page.screenshot({
    path: `${directory}/journey-mobile.png`,
    animations: "disabled",
    timeout: 60000,
  });
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "Passport stamps, category pages, tree selection and mobile layout passed.",
  );
} finally {
  await browser.close();
}
