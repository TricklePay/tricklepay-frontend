import { expect, test, type Page } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

async function openDashboard(page: Page): Promise<void> {
  const store: StreamStore = {
    streams: [streamingStream({ id: "42", sender: TEST_ADDRESS, recipient: TEST_ADDRESS })],
  };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });
  await page.goto("/");
}

async function goTo(page: Page, value: string): Promise<void> {
  await page.getByLabel("Go to stream by ID").fill(value);
  await page.getByRole("button", { name: "Go", exact: true }).click();
}

test.describe("go to stream by id", () => {
  test("opens a known stream", async ({ page }) => {
    await openDashboard(page);

    await goTo(page, "42");

    await expect(page).toHaveURL(/\/streams\/42$/);
    await expect(page.getByRole("heading", { name: /Stream #42/ })).toBeVisible();
  });

  test("shows the not found page for an invalid value", async ({ page }) => {
    await openDashboard(page);

    await goTo(page, "abc");

    await expect(page).toHaveURL(/\/streams\/invalid$/);
    await expect(page.getByRole("heading", { name: "Stream not found" })).toBeVisible();
    await expect(page.getByText(/couldn.t find a stream with id .invalid./)).toBeVisible();
  });

  test("shows the not found page for an id that does not exist", async ({ page }) => {
    await openDashboard(page);

    await goTo(page, "999");

    await expect(page).toHaveURL(/\/streams\/999$/);
    await expect(page.getByRole("heading", { name: "Stream not found" })).toBeVisible();
    await expect(page.getByText(/couldn.t find a stream with id .999./)).toBeVisible();
  });
});
