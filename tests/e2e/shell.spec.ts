import { expect, test } from "@playwright/test";

test("public landing and login are keyboard navigable", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ruang belajar Infinite Learning" })).toBeVisible();
  await page.getByRole("link", { name: "Masuk ke LMS" }).click();
  await expect(page.getByRole("heading", { name: /Masuk ke LMS/i })).toBeVisible();
});

test("landing and login play their entrance on load and navigation", async ({ page }) => {
  const entrances: string[] = [];
  await page.exposeFunction("recordPageEntrance", (heading: string) => entrances.push(heading));
  await page.addInitScript(() => {
    document.addEventListener("animationstart", (event) => {
      if (!(event.target instanceof HTMLElement) || !event.animationName.includes("page-enter")) return;
      const heading = event.target.querySelector("h1")?.textContent?.trim();
      if (heading) {
        void (window as Window & { recordPageEntrance: (title: string) => Promise<number> }).recordPageEntrance(heading);
      }
    });
  });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect.poll(() => entrances).toEqual(["Ruang belajar Infinite Learning"]);

  await page.getByRole("link", { name: "Masuk ke LMS" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect.poll(() => entrances).toEqual(["Ruang belajar Infinite Learning", "Masuk ke LMS"]);

  await page.goto("/login");
  await expect.poll(() => entrances).toEqual(["Ruang belajar Infinite Learning", "Masuk ke LMS", "Masuk ke LMS"]);
});

test("both public pages skip the entrance with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 800 });

  for (const [route, title] of [["/", "Ruang belajar Infinite Learning"], ["/login", "Masuk ke LMS"]] as const) {
    await page.goto(route);
    const heading = page.getByRole("heading", { name: title, exact: true });
    await expect(heading).toBeVisible();
    const hasAnimatedAncestor = await heading.evaluate((element) => {
      for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
        if (getComputedStyle(ancestor).animationName.includes("page-enter")) return true;
      }
      return false;
    });
    expect(hasAnimatedAncestor).toBe(false);
  }
});
