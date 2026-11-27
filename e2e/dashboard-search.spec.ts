import { test, expect } from "@playwright/test";

import { stubApi, stubChain, streamingStream, type StreamStore } from "./fixtures/chain";
import { installFreighterStub, TEST_ADDRESS } from "./fixtures/freighter";

const OTHER_ADDRESS = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const TOKEN_ADDRESS = "CTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT";

test("searches by id, address fragment, and symbol", async ({ page }) => {
  const store: StreamStore = {
    streams: [
      streamingStream({
        id: "stream-alpha-1",
        sender: TEST_ADDRESS,
        recipient: OTHER_ADDRESS,
        token: TOKEN_ADDRESS,
        status: "streaming",
      }),
      streamingStream({
        id: "stream-beta-2",
        sender: OTHER_ADDRESS,
        recipient: TEST_ADDRESS,
        token: TOKEN_ADDRESS,
        status: "streaming",
      }),
      streamingStream({
        id: "stream-gamma-3",
        sender: TEST_ADDRESS,
        recipient: OTHER_ADDRESS,
        token: TOKEN_ADDRESS,
        status: "streaming",
      }),
    ],
  };

  await page.addInitScript(installFreighterStub, { address: TEST_ADDRESS });
  await stubApi(page, store);
  await stubChain(page, { address: TEST_ADDRESS });

  await page.goto("/");

  const incoming = page.locator("section").first();
  const outgoing = page.locator("section").last();

  // All streams visible initially
  await expect(incoming.getByRole("link")).toHaveCount(1);
  await expect(outgoing.getByRole("link")).toHaveCount(2);

  // Search by id prefix
  await page.getByRole("searchbox", { name: /search/i }).fill("stream-alpha");
  await expect(incoming.getByRole("link")).toHaveCount(0);
  await expect(outgoing.getByRole("link")).toHaveCount(1);

  // Clear search
  await page.getByRole("searchbox", { name: /search/i }).clear();
  await expect(incoming.getByRole("link")).toHaveCount(1);
  await expect(outgoing.getByRole("link")).toHaveCount(2);

  // Search by address fragment
  await page.getByRole("searchbox", { name: /search/i }).fill("GBBBBB");
  await expect(incoming.getByRole("link")).toHaveCount(1);
  await expect(outgoing.getByRole("link")).toHaveCount(2);

  await page.getByRole("searchbox", { name: /search/i }).clear();

  // Check empty message appears when no results
  await page.getByRole("searchbox", { name: /search/i }).fill("nonexistent");
  await expect(incoming.getByText(/no streams/i)).toBeVisible();
  await expect(outgoing.getByText(/no streams/i)).toBeVisible();
});
