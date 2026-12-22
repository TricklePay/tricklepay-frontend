import { expect, test } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// Forces a render error on the dashboard to prove the real route boundary
// (app/error.tsx) shows the error page and that Try again recovers.
//
// The upcoming withdrawals list formats its dates while rendering, so once the
// page has loaded, Date#toLocaleString is made to throw and a filter click
// re-renders the dashboard. The failure is a test only patch in the page: no
// app code changes, and it is switched off again before Try again is clicked.

const FORCED_MESSAGE = "Forced render error for the e2e test";

type FailFlag = Window & { __failRender?: boolean };

test("a render error shows the error page and Try again recovers", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const store: StreamStore = {
    streams: [streamingStream({ id: "21", sender: TEST_ADDRESS, recipient: TEST_ADDRESS })],
  };

  await page.addInitScript(
    (message) => {
      const original = Date.prototype.toLocaleString;
      Date.prototype.toLocaleString = function (
        this: Date,
        locales?: string | string[],
        options?: Intl.DateTimeFormatOptions,
      ) {
        if ((window as FailFlag).__failRender) throw new Error(message);
        return original.call(this, locales, options);
      };
    },
    FORCED_MESSAGE,
  );
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/");
  await expect(page.locator("details", { hasText: "Upcoming withdrawals" })).toBeVisible();

  // Fail the next render of the dashboard.
  await page.evaluate(() => {
    (window as FailFlag).__failRender = true;
  });
  await page.getByRole("button", { name: "Streaming", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(page.getByText(FORCED_MESSAGE)).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to your streams" })).toBeVisible();

  // Stop failing, then recover through the boundary's own action.
  await page.evaluate(() => {
    (window as FailFlag).__failRender = false;
  });
  await page.getByRole("button", { name: "Try again" }).click();

  await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
  await expect(page.locator("details", { hasText: "Upcoming withdrawals" })).toBeVisible();

  // The forced error is expected; anything else would still fail the test.
  expect(pageErrors.filter((message) => !message.includes(FORCED_MESSAGE))).toEqual([]);
});
