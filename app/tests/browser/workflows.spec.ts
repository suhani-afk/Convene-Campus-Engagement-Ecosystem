import { test, expect, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { provision, hashPassword } from "../../src/lib/accounts";
import { transaction, read, id } from "../../src/lib/sqlite";
import { getActor, type Actor } from "../../src/lib/authorization";
import { requestOrganization, administer } from "../../src/lib/management";
import { saveEvent } from "../../src/lib/events";
import { registerForEvent } from "../../src/lib/registrations";
import { dateLabel } from "../../src/lib/time";
import { seedGrowth } from "../../scripts/seed-growth";
let owner: Actor,
  student: Actor,
  other: Actor,
  org: string,
  eventId: string,
  collegeId: string,
  venueId: string;
const password = randomBytes(22).toString("base64url");
const failures: string[] = [];
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  const hash = await hashPassword(password);
  const actors = await transaction(async (db) => {
    collegeId = String(
      (await db.prepare("SELECT id FROM colleges LIMIT 1").get())!.id,
    );
    venueId = String(
      (await db
        .prepare("SELECT id FROM venues WHERE college_id=? LIMIT 1")
        .get(collegeId))!.id,
    );
    return await Promise.all(
      ["browserowner", "browserstudent", "browserother"].map(async (n) => {
        const a = await provision(db, `${n}@qa.invalid`, n, hash, collegeId);
        return await getActor(db, a.authId);
      }),
    );
  });
  [owner, student, other] = actors;
  await transaction(
    async (db) =>
      await db
        .prepare("INSERT INTO user_roles(user_id,role) VALUES(?,'admin')")
        .run(owner.profileId),
  );
  owner = await read(async (db) => await getActor(db, owner.authId));
  org = await requestOrganization(owner, {
    name: "Browser QA Society",
    category: "Technology",
    description: "An isolated organization for real browser workflow testing.",
  });
  await administer(owner, {
    operation: "organization",
    organizationId: org,
    approved: true,
  });
  const starts = Date.now() + 3600000;
  eventId = await saveEvent(owner, {
    organizationId: org,
    title: "Browser Journey Workshop",
    description:
      "A full campus registration and ticket verification journey tested in a real browser.",
    category: "Workshop",
    venueId,
    startsAt: new Date(starts).toISOString(),
    endsAt: new Date(starts + 3600000).toISOString(),
    registrationOpensAt: new Date(Date.now() - 600000).toISOString(),
    registrationClosesAt: new Date(starts - 60000).toISOString(),
    capacity: 20,
    status: "published",
  });
  mkdirSync("test-results/screenshots", { recursive: true });
  await transaction((db) => seedGrowth(db));
});
async function login(page: Page, actor: Actor) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(actor.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  const current = await read((db) => getActor(db, actor.authId));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    current.name.split(" ")[0],
  );
}
async function imagesAreValid(page: Page) {
  for (const image of await page.locator("img").all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((element) => (element as HTMLImageElement).decode());
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const broken = await page
    .locator("img")
    .evaluateAll((imgs) =>
      imgs
        .filter((x) => !(x as HTMLImageElement).naturalWidth)
        .map((x) => (x as HTMLImageElement).src),
    );
  expect(broken).toEqual([]);
}
test("public discovery, search, filters and responsive layouts use real events", async ({
  page,
}) => {
  page.on("pageerror", (error) => failures.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/events");
  await expect(
    page.getByRole("heading", { name: "Discover Events" }),
  ).toBeVisible();
  await expect(page.locator(".event-card")).toHaveCount(9);
  await imagesAreValid(page);
  await page.screenshot({
    path: "test-results/screenshots/discover-desktop.png",
    fullPage: true,
  });
  await page
    .getByLabel("Search by event name")
    .fill("Browser Journey Workshop");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator(".event-card")).toHaveCount(1);
  await expect(page.locator(".event-card")).toContainText(
    "Browser Journey Workshop",
  );
  await page
    .getByLabel("Search by event name")
    .fill("no matching experience here");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No events found" }),
  ).toBeVisible();
  await page.goto("/events");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: "Discover Events" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await imagesAreValid(page);
  await page.screenshot({
    path: "test-results/screenshots/discover-mobile.png",
    fullPage: true,
  });
  expect(failures).toEqual([]);
});
test("signup creates a real private account without inheriting seeded profiles or roles", async ({
  page,
}) => {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Browser Signup Student");
  await page.getByLabel("Email address").fill("new-browser@qa.invalid");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("College", { exact: true }).selectOption(collegeId);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login\?registered=1/);
  await page.getByLabel("Email address").fill("new-browser@qa.invalid");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/my-events");
  await expect(
    page.getByRole("heading", { name: "Your next chapter starts here" }),
  ).toBeVisible();
  const row = await read(
    async (db) =>
      (await db
        .prepare(
          "SELECT u.is_demo,GROUP_CONCAT(r.role) roles FROM auth_users a JOIN users u ON u.id=a.profile_id LEFT JOIN user_roles r ON r.user_id=u.id WHERE a.email=? GROUP BY a.id",
        )
        .get("new-browser@qa.invalid"))!,
  );
  expect(row.is_demo).toBe(0);
  expect(row.roles).toBe("student");
});
test("login, registration, private ticket QR/calendar, profile and logout work end to end", async ({
  page,
  context,
}) => {
  await login(page, student);
  const sessionCookie = (await context.cookies()).find((c) =>
    c.name.includes("session-token"),
  );
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Lax");
  await page.goto(`/events/${eventId}`);
  await page.getByRole("button", { name: "Register for event" }).click();
  await expect(page).toHaveURL(/\/tickets\//);
  await expect(
    page.getByRole("heading", { name: "You’re registered!" }),
  ).toBeVisible();
  await imagesAreValid(page);
  await page.screenshot({
    path: "test-results/screenshots/ticket-desktop.png",
    fullPage: true,
  });
  const ticketId = page.url().split("/").pop()!;
  const qr = await context.request.get(`/api/tickets/${ticketId}/qr`);
  expect(qr.status()).toBe(200);
  expect(qr.headers()["content-type"]).toContain("image/png");
  const calendar = await context.request.get(
    `/api/tickets/${ticketId}/calendar`,
  );
  expect(await calendar.text()).toContain("BEGIN:VCALENDAR");

  await page.goto("/profile");

  const fileInput = page.getByLabel("Profile image", { exact: true });
  const chooseImageButton = page.getByRole("button", {
    name: "Choose an image",
  });

  await expect(chooseImageButton).toBeVisible();
  await chooseImageButton.click();

  const uploadResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/uploads") &&
      response.request().method() === "POST",
  );

  await fileInput.setInputFiles("public/design/discover_events-2.webp");

  const uploadResponse = await uploadResponsePromise;
  console.log("Upload response status:", uploadResponse.status());

  expect(
    uploadResponse.ok(),
    `Image upload failed: ${await uploadResponse.text()}`,
  ).toBeTruthy();

  const preview = page.getByAltText("Uploaded preview");
  await expect(preview).toBeVisible();

  const uploadedUrl = (await preview.getAttribute("src"))!;

  await page.getByLabel("Display name").fill("Updated Browser Student");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Updated Browser Student" }),
  ).toBeVisible();
  await page.goto("/notifications");
  await expect(
    page.getByRole("heading", { name: "You’re registered", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(
    page.getByRole("button", { name: "Mark read", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/events/);
  await page.goto("/my-events");
  await expect(page).toHaveURL(/\/login/);
  const otherContext = await context
    .browser()!
    .newContext({ baseURL: "http://127.0.0.1:3100" });
  const otherPage = await otherContext.newPage();
  await login(otherPage, other);
  expect(
    (await otherContext.request.get(`/api/tickets/${ticketId}/qr`)).status(),
  ).toBe(404);
  expect((await otherContext.request.get(uploadedUrl)).status()).toBe(404);
  await otherContext.close();
});
test("organizer event form, participant export, analytics, team and administration are connected", async ({
  page,
  context,
}) => {
  const participantName = await read(async (db) =>
    String(
      (await db
        .prepare("SELECT display_name FROM users WHERE id=?")
        .get(student.profileId))!.display_name,
    ),
  );
  if (
    !(await read(
      async (db) =>
        await db
          .prepare(
            "SELECT id FROM registrations WHERE event_id=? AND user_id=?",
          )
          .get(eventId, student.profileId),
    ))
  )
    await registerForEvent(student, eventId);
  await login(page, owner);
  await page.goto(`/organizer/events/new?org=${org}`);
  await page
    .getByLabel("Event title *", { exact: true })
    .fill("Created Through Browser Form");
  await page.getByLabel("Category *", { exact: true }).selectOption("learning");
  await page
    .getByLabel("Description *", { exact: true })
    .fill(
      "An event created through the real user interface and saved in the isolated SQLite test database.",
    );
  await page.getByLabel("Venue *", { exact: true }).selectOption(venueId);
  const local = (ms: number) =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(new Date(ms))
      .replace(" ", "T");
  await page
    .getByLabel("Starts at (IST) *", { exact: true })
    .fill(local(Date.now() + 86400000));
  await page
    .getByLabel("Ends at (IST) *", { exact: true })
    .fill(local(Date.now() + 90000000));
  await page
    .getByLabel("Registration opens (IST) *", { exact: true })
    .fill(local(Date.now() - 600000));
  await page
    .getByLabel("Registration closes (IST) *", { exact: true })
    .fill(local(Date.now() + 80000000));
  await page
    .getByRole("button", { name: "Publish event", exact: true })
    .click();
  await expect(page).toHaveURL(/\/organizer\/events\/[^/]+\/edit/);
  await page.goto(`/organizer?org=${org}`);
  await expect(
    page.getByRole("heading", { name: "Dashboard Overview" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/organizer-desktop.png",
    fullPage: true,
  });
  await page.goto(`/organizer/registrations?org=${org}&event=${eventId}`);
  await expect(
    page.getByRole("cell", { name: new RegExp(participantName) }),
  ).toBeVisible();
  const csv = await context.request.get(`/api/exports?event=${eventId}`);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(participantName);
  const credential = await read(async (db) =>
    String(
      (await db
        .prepare(
          "SELECT c.credential FROM ticket_credentials c JOIN tickets t ON t.id=c.ticket_id JOIN registrations r ON r.id=t.registration_id WHERE r.event_id=? AND r.user_id=?",
        )
        .get(eventId, student.profileId))!.credential,
    ),
  );
  await page.getByLabel("Ticket credential").fill(`convene:${credential}`);
  await page.getByRole("button", { name: "Verify & check in" }).click();
  await expect(page.getByRole("status")).toContainText("is checked in");
  await page.goto(`/organizer/analytics?org=${org}`);
  await expect(
    page.getByRole("heading", { name: "Deep-dive Analytics" }),
  ).toBeVisible();
  await page.goto(`/organizer/team?org=${org}`);
  await page.getByLabel("Account email").fill(other.email);
  await page.getByLabel("Organization role").last().selectOption("viewer");
  await page.getByRole("button", { name: "Add team member" }).click();
  await expect(page.locator(".team-card")).toHaveCount(2);
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Platform Overview" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/admin-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/organizer?org=${org}`);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/screenshots/organizer-mobile.png",
    fullPage: true,
  });
});
test("HTTP mutations require a session, same-origin requests and server-side roles", async ({
  request,
  page,
}) => {
  expect(
    (
      await request.post("/api/actions/profile", {
        headers: { Origin: "http://127.0.0.1:3100" },
        data: { name: "x" },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/actions/signup", {
        headers: { Origin: "https://attacker.invalid" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  await login(page, other);
  const denied = await page.request.post("/api/actions/admin", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { operation: "organization", organizationId: org, approved: false },
  });
  expect(denied.status()).toBe(403);
  expect(
    (await page.request.get(`/api/exports?event=${eventId}`)).status(),
  ).toBe(403);
  await page.goto("/forgot-password");
  await expect(
    page.getByRole("button", { name: "Send reset link" }),
  ).toBeDisabled();
  await expect(
    page.getByText("No reset emails are sent in this configuration.", {
      exact: false,
    }),
  ).toBeVisible();
});

test("journey, passport, grove, opportunities and calendar preserve responsive private workflows", async ({
  page,
}) => {
  await login(page, student);
  await page.goto("/passport");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const origin = { Origin: "http://127.0.0.1:3100" };
  const added = await page.request.post("/api/growth/experience", {
    headers: origin,
    data: {
      title: "My inclusive campus prototype",
      category_id: "technology",
      format: "Project",
      role: "contributor",
      occurred_at: new Date(Date.now() - 86400000).toISOString(),
      responsibilities: "Designed and tested accessible navigation",
      skills: "design,programming",
    },
  });
  expect(added.ok()).toBeTruthy();
  await page.reload();
  await expect(
    page.getByText("My inclusive campus prototype", { exact: true }),
  ).toBeVisible();
  const recs = await page.request.get(
    "/api/growth/recommendations?userId=someone-else",
  );
  expect(recs.ok()).toBeTruthy();
  expect(
    (await recs.json()).cards.every(
      (c: { reasons: string[] }) => c.reasons.length > 0,
    ),
  ).toBeTruthy();
  const ics = await page.request.get("/api/growth/calendar.ics");
  expect(ics.ok()).toBeTruthy();
  expect(await ics.text()).toContain("BEGIN:VCALENDAR");
  for (const route of [
    "journey",
    "passport",
    "grove",
    "recommendations",
    "opportunities",
    "projects",
    "showcase",
    "leaderboards",
    "calendar",
  ]) {
    await page.goto(`/${route}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({
      path: `test-results/screenshots/${route}-desktop.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: `test-results/screenshots/${route}-mobile.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  await page.goto("/journey");
  await page
    .getByRole("button", { name: "Tech Playground", exact: true })
    .click();
  await page
    .getByLabel("Skills you want to explore")
    .fill("design, storytelling");
  const saving = page.waitForResponse(
    (r) =>
      r.url().includes("/api/actions/growth-preferences") &&
      r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save journey preferences" }).click();
  expect((await saving).ok()).toBeTruthy();
  await expect(
    page.getByRole("button", { name: "Tech Playground", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();

  await expect(page.getByLabel("Skills you want to explore")).toHaveValue(
    "design, storytelling",
  );
  await expect(page.getByRole('heading',{name:'Sample journeys'})).toHaveCount(0);
  await expect(page.locator('a[href^="/demo/"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Timeline',exact:true}).click();
  await expect(page.locator('.journey-mini-timeline')).toBeVisible();
  await page.getByRole('button',{name:'Availability',exact:true}).click();
  await expect(page.getByLabel('Maximum commitment (minutes)')).toBeVisible();
  await page.getByRole('button',{name:'Sharing',exact:true}).click();
  await expect(page.getByLabel('Enable my shared portfolio (only entries I choose will appear)')).toBeVisible();

});
