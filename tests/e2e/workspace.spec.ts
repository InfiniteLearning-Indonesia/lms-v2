import { expect, test, type Page } from "@playwright/test";

const classId = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const actor = {
  id: "actor-browser",
  display_name: "Student Browser",
  site_admin: false,
  account_state: "ACTIVE",
};

const activeClass = {
  id: classId,
  name: "Product Engineering 2026",
  program_label: "Software Engineering",
  cohort_label: "Batch 01",
  state: "PUBLISHED",
  version: 3,
  contextual_roles: ["student"],
  enrollment_state: "ACTIVE",
  capabilities: ["class.read", "content.read", "submission.read", "progress.read", "logbook.read"],
};

async function mockSession(page: Page, classResponse = activeClass) {
  await page.route("**/api/v3/auth/me", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(actor) }));
  await page.route(`**/api/v3/classes/${classId}`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(classResponse) }));
}

test("workspace follows URL Class context and capability navigation", async ({ page }) => {
  await mockSession(page);
  await page.goto(`/app/classes/${classId}`);

  await expect(page.getByRole("heading", { name: "Product Engineering 2026" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Cari di Kelas Saya" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Back to Workspace" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Workspace", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ringkasan" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Pembelajaran", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pengumpulan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nilai" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Progress" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Buka Pembelajaran" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tugas Mendatang" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Data tugas menunggu integrasi" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pengingat Logbook" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Data logbook menunggu integrasi" })).toBeVisible();
  await expect(page.getByText("Project Brief: Learning Dashboard")).toHaveCount(0);
  await expect(page.getByText("Student Browser")).toBeVisible();

  await page.getByRole("link", { name: "Buka Pembelajaran" }).click();
  await expect(page).toHaveURL(`/app/classes/${classId}/learning`);
  await expect(page.getByRole("navigation", { name: "Navigasi workspace" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Buka navigasi" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Kembali ke Ringkasan Class" })).toHaveAttribute("href", `/app/classes/${classId}`);
});

test("mobile Class navigation returns to Workspace without a Class search", async ({ page }) => {
  await mockSession(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/app/classes/${classId}`);

  await page.getByRole("button", { name: "Buka navigasi" }).click();

  await expect(page.getByRole("link", { name: "Back to Workspace" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Cari di Kelas Saya" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Workspace", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pembelajaran", exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

async function recordWorkspaceFades(page: Page) {
  const fades: string[] = [];
  await page.exposeFunction("recordWorkspaceFade", (name: string) => { fades.push(name); });
  await page.addInitScript(() => {
    document.addEventListener("animationstart", (event) => {
      if (event.animationName.startsWith("workspace-fade-")) {
        void (window as Window & { recordWorkspaceFade?: (name: string) => Promise<void> })
          .recordWorkspaceFade?.(event.animationName);
      }
    });
  });
  return fades;
}

test("workspace waits for the destination before fading out and in", async ({ page }) => {
  const fades = await recordWorkspaceFades(page);
  await mockSession(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`/app/classes/${classId}`);

  let releaseRoute = () => {};
  const routeReady = new Promise<void>((resolve) => { releaseRoute = resolve; });
  await page.route(`**/app/classes/${classId}/learning?*`, async (route) => {
    await routeReady;
    await route.continue();
  });
  const learning = page.getByRole("link", { name: "Buka Pembelajaran", exact: true });
  const routeRequested = page.waitForRequest((request) => new URL(request.url()).pathname === `/app/classes/${classId}/learning`);
  try {
    await learning.click();
    await routeRequested;
    await expect(page.getByRole("heading", { name: "Product Engineering 2026", exact: true })).toBeVisible();
    await expect(page).toHaveURL(`/app/classes/${classId}`);
    expect(fades).toEqual([]);
  } finally {
    releaseRoute();
  }

  await expect(page.getByRole("heading", { name: "Pembelajaran", exact: true })).toBeVisible();
  const fadeSequence = ["workspace-fade-out", "workspace-fade-in"];
  await expect.poll(() => fades).toEqual(fadeSequence);

  await page.getByRole("link", { name: "Kembali ke Ringkasan Class" }).click();
  await expect(page.getByRole("heading", { name: "Product Engineering 2026", exact: true })).toBeVisible();
  await expect.poll(() => fades).toEqual([...fadeSequence, ...fadeSequence]);
});

test("workspace navigates normally without browser View Transition support", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "startViewTransition", { value: undefined });
  });
  await mockSession(page);
  await page.goto(`/app/classes/${classId}`);

  await page.getByRole("link", { name: "Buka Pembelajaran", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pembelajaran", exact: true })).toBeVisible();
  await expect(page).toHaveURL(`/app/classes/${classId}/learning`);
});

test("Class overview remains usable on a small phone and in landscape", async ({ page }) => {
  const fades = await recordWorkspaceFades(page);
  await mockSession(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/app/classes/${classId}`);

  await expect(page.getByRole("heading", { level: 1, name: "Product Engineering 2026" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Buka Pembelajaran", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Ganti tema warna" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.evaluate(() => { document.documentElement.style.fontSize = "125%"; });
  await page.setViewportSize({ width: 812, height: 375 });
  await expect(page.getByRole("link", { name: "Buka Pembelajaran", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("link", { name: "Buka Pembelajaran", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pembelajaran", exact: true })).toBeVisible();
  const activeFades = await page.evaluate(() =>
    document.getAnimations().filter((animation) => animation instanceof CSSAnimation && animation.animationName.startsWith("workspace-fade-")).length,
  );
  expect(activeFades).toBe(0);
  expect(fades).toEqual([]);
});

test("direct Class route fails closed when capability is missing", async ({ page }) => {
  await mockSession(page, { ...activeClass, capabilities: ["class.read"] });
  await page.goto(`/app/classes/${classId}/learning`);

  await expect(page.getByRole("heading", { name: "Akses tidak tersedia" })).toBeVisible();
  await expect(page.getByText("Section, activity, materi", { exact: false })).toHaveCount(0);
});

test("workspace exposes backend dependency instead of a fabricated Class list", async ({ page }) => {
  await mockSession(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/app");

  await expect(page.getByRole("heading", { name: "Daftar Class belum tersedia" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.waitForLoadState("networkidle");
  const profileLink = page.getByRole("link", { name: "Buka profil Student Browser" });
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  for (let step = 0; step < 5; step += 1) {
    await page.keyboard.press("Tab");
    if (await profileLink.evaluate((element) => element === document.activeElement)) break;
  }
  await expect(profileLink).toBeFocused();
  await profileLink.press("Enter");
  await expect(page.getByRole("heading", { name: "Profil dan keamanan" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Keluar" })).toBeDisabled();
});
