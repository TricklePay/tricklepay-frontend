import { test, expect } from "@playwright/test";

import { TOKEN_ID, stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The create flow on a phone sized screen: the form fits without sideways
// scrolling and a stream can still be created end to end.

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

async function hasHorizontalScroll(page: import("@playwright/test").Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

test("creates a stream at 390 by 844 without horizontal scroll", async ({ page }) => {
  const store: StreamStore = { streams: [] };
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  const chain = await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/create");
  await expect(page.getByLabel("Recipient address")).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  const start = new Date(Date.now() - 60_000);
  const end = new Date(Date.now() + 60_000);
  await page.getByLabel("Recipient address").fill(TEST_ADDRESS);
  await page.getByLabel("Token contract id").fill(TOKEN_ID);
  await page.getByLabel("Amount").fill("100");
  await page.getByLabel("Start").fill(toLocalInput(start));
  await page.getByLabel("End", { exact: true }).fill(toLocalInput(end));

  store.streams = [
    streamingStream({
      id: "1",
      sender: TEST_ADDRESS,
      recipient: TEST_ADDRESS,
      startTime: String(Math.floor(start.getTime() / 1000)),
      endTime: String(Math.floor(end.getTime() / 1000)),
      cliffTime: String(Math.floor(start.getTime() / 1000)),
    }),
  ];

  await page.getByRole("button", { name: "Review stream" }).click();
  const review = page.getByRole("region", { name: "Review stream" });
  await expect(review).toBeVisible();
  expect(await hasHorizontalScroll(page)).toBe(false);

  await review.getByRole("button", { name: "Confirm & create" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: /#1/ }).first()).toBeVisible();
  expect(chain.sendCount).toBe(1);
  expect(await hasHorizontalScroll(page)).toBe(false);
});
