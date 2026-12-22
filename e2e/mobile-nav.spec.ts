import { expect, test, type Page } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The header's mobile menu: a toggle with aria-expanded and aria-controls that
// opens a drawer of links below the `sm` breakpoint. See "Mobile menu" in
// docs/keyboard-shortcuts-and-focus.md for the focus behaviour checked here.

test.use({ viewport: { width: 375, height: 667 } });

async function openDashboard(page: Page): Promise<void> {
  const store: StreamStore = {
    streams: [streamingStream({ id: "42", sender: TEST_ADDRESS, recipient: TEST_ADDRESS })],
  };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });
  await page.goto("/");
}

test.describe("mobile navigation menu", () => {
  test("opens at a narrow viewport and lists the links", async ({ page }) => {
    await openDashboard(page);

    const toggle = page.getByRole("button", { name: "Open navigation menu" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveAttribute("aria-controls", "mobile-nav");
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toHaveCount(0);

    await toggle.click();

    const menu = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(menu).toBeVisible();
    await expect(page.getByRole("button", { name: "Close navigation menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(menu.getByRole("link", { name: "Streams" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "New stream" })).toBeVisible();
  });

  test("closes after following a link", async ({ page }) => {
    await openDashboard(page);

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("link", { name: "New stream" })
      .click();

    await expect(page).toHaveURL(/\/create$/);
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  test("opens and closes with the keyboard", async ({ page }) => {
    await openDashboard(page);

    const toggle = page.getByRole("button", { name: "Open navigation menu" });
    await toggle.focus();
    await page.keyboard.press("Enter");

    // Opening moves focus to the first link in the menu.
    const menu = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Streams" })).toBeFocused();

    // Escape closes the menu and returns focus to the toggle.
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeFocused();
  });
});
