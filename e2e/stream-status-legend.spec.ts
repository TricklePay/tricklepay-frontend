import { expect, test } from "@playwright/test";

import type { StreamStatus } from "../types/stream";
import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// Adding a status to StreamStatus makes this object a type error until it is
// listed, which is the cue to add a stream for it below.
const STATUSES: Record<StreamStatus, true> = {
  pending: true,
  streaming: true,
  completed: true,
  cancelled: true,
};

test("the legend terms match the statuses shown on the dashboard", async ({ page }) => {
  const store: StreamStore = {
    streams: (Object.keys(STATUSES) as StreamStatus[]).map((status, index) =>
      streamingStream({
        id: String(index + 1),
        sender: TEST_ADDRESS,
        recipient: TEST_ADDRESS,
        status,
      }),
    ),
  };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/");

  const legend = page.getByLabel("Stream status legend");
  await expect(legend).toBeVisible();
  await expect(legend).toHaveAccessibleName("Stream status legend");

  // The badge text is the status itself, capitalised by CSS.
  const badges = page.locator('[data-status-badge="colored"]');
  await expect(badges.first()).toBeVisible();
  const shown = new Set(await badges.evaluateAll((els) => els.map((el) => el.getAttribute("data-status") ?? "")));
  expect([...shown].sort()).toEqual(Object.keys(STATUSES).sort());

  const terms = (await legend.locator("dt").allTextContents()).map((term) => term.trim().toLowerCase());
  expect([...terms].sort()).toEqual([...shown].sort());

  // Every term has a description that everyone can read.
  const descriptions = await legend.locator("dd").allTextContents();
  expect(descriptions).toHaveLength(terms.length);
  for (const description of descriptions) {
    expect(description.trim()).not.toBe("");
  }
  for (const description of await legend.locator("dd").all()) {
    await expect(description).not.toHaveClass(/sr-only/);
  }
});
