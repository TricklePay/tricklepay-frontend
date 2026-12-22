import { test, expect } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// Address book labels on the stream page: add, persist across a reload, edit
// and remove. The stream detail is where the label controls are editable.

const OTHER_ADDRESS = "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H";

test("adds, persists, edits and removes an address label", async ({ page }) => {
  const store: StreamStore = {
    streams: [streamingStream({ id: "1", sender: OTHER_ADDRESS, recipient: TEST_ADDRESS })],
  };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/streams/1");
  await expect(page.getByRole("heading", { name: "Stream #1" })).toBeVisible();

  // Add. "From" comes first, "To" second, so the recipient's button is the last one.
  await page.getByRole("button", { name: "Add label" }).last().click();
  await page.getByLabel("Label for this address").fill("Alice");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Alice")).toBeVisible();

  // The full address stays available in the tooltip.
  await expect(page.locator(`span[title="${TEST_ADDRESS}"]`).first()).toBeVisible();

  // Persisted across a reload.
  await page.reload();
  await expect(page.getByText("Alice")).toBeVisible();

  // Edit.
  await page.getByRole("button", { name: "Edit label" }).click();
  await page.getByLabel("Label for this address").fill("Bob");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Bob")).toBeVisible();
  await expect(page.getByText("Alice")).toHaveCount(0);

  // Remove.
  await page.getByRole("button", { name: "Remove label" }).click();
  await expect(page.getByText("Bob")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add label" })).toHaveCount(2);
});
