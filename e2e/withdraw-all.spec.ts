import { test, expect } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

// The dashboard's "Withdraw all available" queue, end to end against the same
// faked wallet and chain as the single-withdrawal spec.

function twoWithdrawableStreams(): StreamStore {
  return {
    streams: [
      streamingStream({ id: "1", sender: TEST_ADDRESS, recipient: TEST_ADDRESS }),
      streamingStream({ id: "2", sender: TEST_ADDRESS, recipient: TEST_ADDRESS }),
    ],
  };
}

test.describe("withdraw all", () => {
  test("runs the queue to the end", async ({ page }) => {
    const store = twoWithdrawableStreams();
    await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
    await stubApi(page, store);
    const chain = await stubChain(page, { address: TEST_ADDRESS });

    await page.goto("/");
    await page.getByRole("button", { name: "Withdraw all available (2)" }).click();

    const queue = page.getByRole("region", { name: "Withdraw from several streams" });
    await queue.getByRole("button", { name: "Start" }).click();

    await expect(queue.getByRole("status")).toHaveText(["done", "done"]);
    expect(chain.sendCount).toBe(2);
  });

  test("cancelling between streams skips the rest", async ({ page }) => {
    const store = twoWithdrawableStreams();
    await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
    await stubApi(page, store);
    // Keep the first confirmation pending for a few polls so the queue is
    // still running when it is cancelled.
    const chain = await stubChain(page, {
      address: TEST_ADDRESS,
      confirmationStatuses: ["PENDING", "PENDING", "PENDING", "SUCCESS"],
    });

    await page.goto("/");
    await page.getByRole("button", { name: "Withdraw all available (2)" }).click();

    const queue = page.getByRole("region", { name: "Withdraw from several streams" });
    await queue.getByRole("button", { name: "Start" }).click();
    await queue.getByRole("button", { name: "Cancel queue" }).click();

    await expect(queue.getByRole("status")).toHaveText(["done", "skipped"]);
    expect(chain.sendCount).toBe(1);
  });
});
