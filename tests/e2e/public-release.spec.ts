import { expect, test } from "@playwright/test";

test("public landing is focused on login and keyboard reachable on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/");

  await expect(page).toHaveTitle("Infinite Learning LMS");
  await expect(page.getByRole("heading", { name: "Ruang belajar Infinite Learning" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Masuk ke LMS" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("link", { name: "Status layanan" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/FE[- ]?08|kesiapan saat ini|identity owner|kontrak backend/i);

  const programs = page.getByRole("region", { name: "Program belajar" });
  await expect(programs.getByRole("listitem")).toHaveCount(8);
  await expect(programs.getByRole("link", { name: "Lihat semua program" })).toHaveAttribute(
    "href",
    "https://www.infinitelearning.id/program",
  );

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.keyboard.press("Home");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /Lewati navigasi/i })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("status page reports login availability in plain language", async ({ page }) => {
  await page.goto("/status");

  await expect(page).toHaveTitle("Status Layanan | Infinite Learning LMS");
  await expect(page.getByRole("heading", { name: "Status layanan", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Login belum tersedia" })).toBeVisible();
  await expect(page.getByText("Status ini diperbarui secara manual.")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/FE[- ]?08|identity owner|checkpoint|backend/i);
});

test("program caption appears on hover without overlapping the next column", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  await page.goto("/");

  const programs = page.getByRole("region", { name: "Program belajar" });
  const card = programs.getByRole("article").filter({ hasText: "Certification for Educators" });
  const adjacent = programs.getByRole("article").filter({ hasText: "Short/Mini Bootcamp" });
  const caption = card.locator("p");
  const titleOffset = () => card.evaluate((el) => (
    el.querySelector("h3")!.getBoundingClientRect().top - el.getBoundingClientRect().top
  ));
  const initialOffset = await titleOffset();

  await expect(caption).toHaveCSS("opacity", "0");
  await card.hover();
  await expect(caption).toHaveCSS("opacity", "1");
  expect(await titleOffset()).toBeLessThan(initialOffset);
  const [cardBox, adjacentBox] = await Promise.all([card.boundingBox(), adjacent.boundingBox()]);
  expect(cardBox!.x + cardBox!.width).toBeLessThan(adjacentBox!.x);
});

test("production pages return the FE08 security header baseline", async ({ page }) => {
  const response = await page.goto("/");
  expect(response).not.toBeNull();
  const headers = response!.headers();

  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("connect-src 'self'");
  expect(headers["content-security-policy"]).not.toContain("upgrade-insecure-requests");
});

test("unknown public route has an accessible recovery path", async ({ page }) => {
  const response = await page.goto("/route-yang-tidak-ada");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Kembali ke beranda" })).toBeVisible();
});
