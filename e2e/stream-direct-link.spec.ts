import { expect, test, type Browser } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// A shared stream link is opened in a fresh browser context: no app history and
// no session state. These specs load /streams/:id directly, check the page, and
// use the Back button, which falls back to the dashboard when there is nothing
// in-app to go back to.

async function openFreshPage(browser: Browser, store: StreamStore) {
  // A new context does not inherit the project's baseURL, so pass it in.
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const page = await context.newPage();
  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });
  return { context, page };
}

test.describe("opening a stream link directly", () => {
  test("shows the stream and goes back to the dashboard", async ({ browser }) => {
    const store: StreamStore = {
      streams: [streamingStream({ id: "42", sender: TEST_ADDRESS, recipient: TEST_ADDRESS })],
    };
    const { context, page } = await openFreshPage(browser, store);

    await page.goto("/streams/42");

    await expect(page).toHaveURL(/\/streams\/42$/);
    await expect(page.getByRole("heading", { name: /Stream #42/ })).toBeVisible();

    // Nothing in-app to go back to, so Back lands on the dashboard.
    await page.getByRole("button", { name: /Back/ }).click();
    await expect(page).toHaveURL("/");

    await context.close();
  });

  test("shows the not found state for a missing id", async ({ browser }) => {
    const store: StreamStore = { streams: [] };
    const { context, page } = await openFreshPage(browser, store);

    await page.goto("/streams/999");

    await expect(page.getByRole("heading", { name: "Stream not found" })).toBeVisible();
    await expect(page.getByText(/couldn.t find a stream with id .999./)).toBeVisible();

    await context.close();
  });
});
