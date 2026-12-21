import { test, expect } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The dashboard's "Upcoming withdrawals" list: cliffs and ends of incoming
// streams within the next 30 days, earliest first, linking to the stream page.

const DAY = 86_400;
const now = Math.floor(Date.now() / 1000);
const at = (days: number) => String(now + days * DAY);

function incoming(id: string, start: number, cliff: number, end: number) {
  return streamingStream({
    id,
    sender: TEST_ADDRESS,
    recipient: TEST_ADDRESS,
    startTime: at(start),
    cliffTime: at(cliff),
    endTime: at(end),
  });
}

test("lists in-window cliffs and ends in order and links to the stream", async ({ page }) => {
  const store: StreamStore = {
    streams: [
      // Cliff in 5 days and end in 20 days: both inside the window.
      incoming("11", -1, 5, 20),
      // No cliff, ends in 40 days: outside the window.
      incoming("12", -1, -1, 40),
      // Cliff in 10 days inside, end in 60 days outside.
      incoming("13", -1, 10, 60),
      // No cliff, ends in 2 days: inside.
      incoming("14", -1, -1, 2),
    ],
  };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/");
  const timeline = page.locator("details", { hasText: "Upcoming withdrawals" });
  await expect(timeline).toBeVisible();
  await timeline.locator("summary").click();

  await expect(timeline.locator("summary")).toContainText("(4)");
  const items = timeline.getByRole("listitem");
  await expect(items).toHaveCount(4);
  await expect(items.nth(0)).toContainText("Ends");
  await expect(items.nth(0)).toContainText("#14");
  await expect(items.nth(1)).toContainText("Cliff");
  await expect(items.nth(1)).toContainText("#11");
  await expect(items.nth(2)).toContainText("Cliff");
  await expect(items.nth(2)).toContainText("#13");
  await expect(items.nth(3)).toContainText("Ends");
  await expect(items.nth(3)).toContainText("#11");
  await expect(timeline).not.toContainText("#12");

  await items.nth(1).getByRole("link", { name: "#11" }).click();
  await expect(page).toHaveURL(/\/streams\/11$/);
});
